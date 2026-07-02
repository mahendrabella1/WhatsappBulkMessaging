const Message = require("../models/Message");
const Contact = require("../models/Contact");
const Campaign = require("../models/Campaign");
const Setting = require("../models/Setting");
const whatsappService = require("../services/whatsappService");

// Helper to normalize phone numbers (strip "whatsapp:", leading "+", and formatting characters)
const normalizePhone = (phoneStr) => {
  if (!phoneStr) return "";
  return phoneStr
    .trim()
    .replace(/^whatsapp:/i, "")
    .replace(/^\+/, "")
    .replace(/[\s\-\(\)]/g, "");
};

// Handle incoming message from customer via Twilio
const handleTwilioIncomingMessage = async (req, res) => {
  const io = req.app.get("io");

  try {
    const payload = req.body;
    console.log("Twilio Incoming Message Payload:", payload);

    const fromTwilio = payload.From; // e.g. "whatsapp:+919876543210"
    const messageId = payload.MessageSid; // e.g. "SM..."
    const text = payload.Body || "";
    const profileName = payload.ProfileName || "";

    if (!fromTwilio || !messageId) {
      return res.status(400).send("Missing required Twilio parameters");
    }

    const phone = normalizePhone(fromTwilio);

    // Parse message type
    let type = "text";
    let messageText = text;

    // Twilio sends NumMedia if there are attachments
    const numMedia = parseInt(payload.NumMedia || "0", 10);
    if (numMedia > 0) {
      const mediaType = payload.MediaType0 || "";
      if (mediaType.startsWith("image/")) {
        type = "image";
        messageText = "[Image received]";
      } else if (mediaType.startsWith("audio/")) {
        type = "audio";
        messageText = "[Audio received]";
      } else if (mediaType.startsWith("application/pdf") || mediaType.startsWith("text/") || mediaType.includes("document")) {
        type = "document";
        messageText = "[Document received]";
      } else {
        type = "document";
        messageText = `[Attachment: ${mediaType || "media"} received]`;
      }
    }

    // Find contact by normalized phone
    let contact = await Contact.findOne({ phone });

    if (!contact) {
      contact = await Contact.create({
        phone: phone,
        name: profileName || phone,
        label: "none",
      });
    }

    // Save message to DB
    const savedMsg = await Message.create({
      phone,
      contactName: contact.name,
      text: messageText,
      type,
      direction: "incoming",
      status: "delivered", // incoming messages are delivered
      messageId,
      timestamp: new Date(),
    });

    // Mark as read in Twilio
    try {
      await whatsappService.markAsRead(messageId);
    } catch (e) {
      console.error("Mark as read failed:", e.message);
    }

    // Emit to frontend
    io.emit("new_message", savedMsg);
    io.emit("incoming_message", {
      phone,
      contactName: contact.name,
      text: messageText,
      timestamp: savedMsg.timestamp,
      messageId: savedMsg._id,
    });

    // Auto-reply logic
    try {
      const autoReplyEnabledSetting = await Setting.findOne({ key: "autoReplyEnabled" });
      const autoReplyEnabled = autoReplyEnabledSetting ? autoReplyEnabledSetting.value === true : false;

      if (autoReplyEnabled) {
        const autoReplyMsgSetting = await Setting.findOne({ key: "autoReplyMessage" });
        const autoReplyMessage = autoReplyMsgSetting ? autoReplyMsgSetting.value : "Thank you for reaching out! We have received your message and will get back to you shortly.";

        setTimeout(async () => {
          try {
            console.log(`Sending auto-reply to ${phone}: "${autoReplyMessage}"`);
            const replyResult = await whatsappService.sendTextMessage(phone, autoReplyMessage);
            const replyMessageId = replyResult?.messages?.[0]?.id || "";

            const savedReply = await Message.create({
              phone,
              contactName: contact.name,
              text: autoReplyMessage,
              type: "text",
              direction: "outgoing",
              status: "sent",
              messageId: replyMessageId,
              timestamp: new Date(),
            });

            // Emit to frontend
            io.emit("new_message", savedReply);
          } catch (replyErr) {
            console.error("Auto-reply send failed:", replyErr);
          }
        }, 1000);
      }
    } catch (settingErr) {
      console.error("Auto-reply check settings failed:", settingErr);
    }

    // Twilio webhooks expect an XML response
    res.type("text/xml").send("<Response></Response>");
  } catch (err) {
    console.error("Twilio Incoming Webhook Error:", err);
    res.status(500).send("Webhook handler failed");
  }
};

// Handle message status callback from Twilio (outgoing messages)
const handleTwilioStatusUpdate = async (req, res) => {
  const io = req.app.get("io");

  try {
    const payload = req.body;
    console.log("Twilio Status Update Payload:", payload);

    const messageId = payload.MessageSid;
    const twilioStatus = payload.MessageStatus; // queued, failed, sent, delivered, read, undelivered
    const toTwilio = payload.To; // e.g. "whatsapp:+919876543210"

    if (!messageId || !twilioStatus) {
      return res.status(400).send("Missing status update parameters");
    }

    const phone = normalizePhone(toTwilio);

    // Map Twilio message status to DB statuses
    const statusMap = {
      queued: "sent",
      sent: "sent",
      delivered: "delivered",
      read: "read",
      failed: "failed",
      undelivered: "failed",
    };

    const mappedStatus = statusMap[twilioStatus] || twilioStatus;

    // Prepare message update object
    const updateData = { status: mappedStatus };
    if (twilioStatus === "failed" || twilioStatus === "undelivered") {
      const errorCode = payload.ErrorCode || "";
      const errorMessage = payload.ErrorMessage || "";
      updateData.errorDetails = `Twilio Error ${errorCode}: ${errorMessage}`.trim();
    }

    // Update message status in DB
    const updated = await Message.findOneAndUpdate(
      { messageId },
      updateData,
      { new: true }
    );

    if (updated) {
      io.emit("status_update", {
        messageId,
        phone,
        status: mappedStatus,
        errorDetails: updated.errorDetails,
      });

      // Recalculate campaign statistics dynamically if this message belongs to a campaign
      if (updated.campaignId) {
        try {
          const counts = await Message.aggregate([
            { $match: { campaignId: updated.campaignId } },
            {
              $group: {
                _id: "$status",
                count: { $sum: 1 },
              },
            },
          ]);

          const campaignUpdate = {
            sentCount: 0,
            deliveredCount: 0,
            readCount: 0,
            failedCount: 0,
          };

          counts.forEach((c) => {
            if (c._id === "sent") campaignUpdate.sentCount = c.count;
            else if (c._id === "delivered") campaignUpdate.deliveredCount = c.count;
            else if (c._id === "read") campaignUpdate.readCount = c.count;
            else if (c._id === "failed") campaignUpdate.failedCount = c.count;
          });

          // Include 'delivered' and 'read' in the 'sent' count since they were sent successfully
          campaignUpdate.sentCount += campaignUpdate.deliveredCount + campaignUpdate.readCount;

          await Campaign.findByIdAndUpdate(updated.campaignId, campaignUpdate);

          // Emit campaign stats update to client
          io.emit("campaign_update", {
            campaignId: updated.campaignId,
            ...campaignUpdate,
          });
        } catch (campaignErr) {
          console.error("Failed to update campaign counts:", campaignErr);
        }
      }
    }

    res.type("text/xml").send("<Response></Response>");
  } catch (err) {
    console.error("Twilio Status Update Webhook Error:", err);
    res.status(500).send("Status callback handler failed");
  }
};

module.exports = {
  handleTwilioIncomingMessage,
  handleTwilioStatusUpdate,
};
