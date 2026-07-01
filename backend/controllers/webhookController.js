const Message = require("../models/Message");
const Contact = require("../models/Contact");
const whatsappService = require("../services/whatsappService");

// Webhook verification (GET)
const verifyWebhook = (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === process.env.WEBHOOK_VERIFY_TOKEN) {
    console.log("Webhook verified");
    res.status(200).send(challenge);
  } else {
    res.status(403).json({ error: "Verification failed" });
  }
};

// Webhook event handler (POST)
const handleWebhook = async (req, res) => {
  const io = req.app.get("io");

  try {
    const body = req.body;

    if (body.object !== "whatsapp_business_account") {
      return res.sendStatus(404);
    }

    const entries = body.entry || [];

    for (const entry of entries) {
      const changes = entry.changes || [];

      for (const change of changes) {
        const value = change.value;

        // Handle incoming messages
        if (value.messages) {
          for (const msg of value.messages) {
            await handleIncomingMessage(msg, value.contacts, io);
          }
        }

        // Handle status updates
        if (value.statuses) {
          for (const status of value.statuses) {
            await handleStatusUpdate(status, io);
          }
        }
      }
    }

    res.sendStatus(200);
  } catch (err) {
    console.error("Webhook error:", err);
    res.sendStatus(200); // Always return 200 to Meta
  }
};

// Handle incoming message from customer
const handleIncomingMessage = async (msg, contacts, io) => {
  const phone = msg.from;
  const messageId = msg.id;
  const timestamp = new Date(parseInt(msg.timestamp) * 1000);

  let text = "";
  let type = "text";

  if (msg.type === "text") {
    text = msg.text?.body || "";
  } else if (msg.type === "image") {
    text = "[Image received]";
    type = "image";
  } else if (msg.type === "audio") {
    text = "[Audio received]";
    type = "audio";
  } else if (msg.type === "document") {
    text = "[Document received]";
    type = "document";
  } else {
    text = `[${msg.type} received]`;
  }

  // Get contact name from webhook payload
  const contactInfo = contacts?.find((c) => c.wa_id === phone);
  const contactName = contactInfo?.profile?.name || "";

  // Upsert contact
  await Contact.findOneAndUpdate(
    { phone },
    { phone, name: contactName || phone },
    { upsert: true, new: true }
  );

  // Save message
  const savedMsg = await Message.create({
    phone,
    contactName,
    text,
    type,
    direction: "incoming",
    status: "delivered",
    messageId,
    timestamp,
  });

  // Mark as read
  try {
    await whatsappService.markAsRead(messageId);
  } catch (e) {
    console.error("Mark as read failed:", e.message);
  }

  // Emit to frontend
  io.emit("new_message", savedMsg);
  io.emit("incoming_message", {
    phone,
    contactName,
    text,
    timestamp,
    messageId: savedMsg._id,
  });
};

// Handle delivery/read status updates
const handleStatusUpdate = async (status, io) => {
  const { id: messageId, status: newStatus, recipient_id: phone } = status;

  const statusMap = {
    sent: "sent",
    delivered: "delivered",
    read: "read",
    failed: "failed",
  };

  const mappedStatus = statusMap[newStatus] || newStatus;

  // Update message status in DB
  const updated = await Message.findOneAndUpdate(
    { messageId },
    { status: mappedStatus },
    { new: true }
  );

  if (updated) {
    io.emit("status_update", {
      messageId,
      phone,
      status: mappedStatus,
    });
  }
};

module.exports = { verifyWebhook, handleWebhook };
