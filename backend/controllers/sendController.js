const whatsappService = require("../services/whatsappService");
const Message = require("../models/Message");
const Campaign = require("../models/Campaign");
const Contact = require("../models/Contact");

// Send bulk messages
const sendBulk = async (req, res) => {
  const io = req.app.get("io");
  const { phones, templateName, message, campaignName, type = "template", params = [] } = req.body;

  if (!phones || phones.length === 0) {
    return res.status(400).json({ error: "No phone numbers provided" });
  }

  if (type === "template" && !templateName) {
    return res.status(400).json({ error: "Template name required" });
  }

  if (type === "text" && !message) {
    return res.status(400).json({ error: "Message text required" });
  }

  // Create campaign record
  const campaign = await Campaign.create({
    name: campaignName || `Campaign ${new Date().toLocaleDateString()}`,
    message: message || "",
    templateName: templateName || "",
    type,
    totalContacts: phones.length,
    status: "running",
  });

  // Respond immediately, process in background
  res.json({ message: "Campaign started", campaignId: campaign._id, total: phones.length });

  // Background processing
  let sentCount = 0;
  let failedCount = 0;

  for (const phone of phones) {
    try {
      let result;
      if (type === "template") {
        result = params.length > 0
          ? await whatsappService.sendTemplateWithParams(phone, templateName, params)
          : await whatsappService.sendTemplateMessage(phone, templateName);
      } else {
        result = await whatsappService.sendTextMessage(phone, message);
      }

      const messageId = result?.messages?.[0]?.id || "";

      // Find contact name
      const contact = await Contact.findOne({ phone });

      const savedMsg = await Message.create({
        phone,
        contactName: contact?.name || "",
        text: message || `[Template: ${templateName}]`,
        type: type === "template" ? "template" : "text",
        direction: "outgoing",
        status: "sent",
        messageId,
        templateName: templateName || "",
        campaignId: campaign._id.toString(),
      });

      sentCount++;

      // Emit progress
      io.emit("campaign_progress", {
        campaignId: campaign._id,
        phone,
        status: "sent",
        progress: Math.round((sentCount + failedCount) / phones.length * 100),
      });

      // Small delay to respect rate limits
      await new Promise((r) => setTimeout(r, 200));
    } catch (err) {
      console.error("Bulk send single item error for phone:", phone, err.message || err);
      failedCount++;

      await Message.create({
        phone,
        text: message || `[Template: ${templateName}]`,
        type: type === "template" ? "template" : "text",
        direction: "outgoing",
        status: "failed",
        campaignId: campaign._id.toString(),
        errorDetails: err.message || String(err),
      });

      io.emit("campaign_progress", {
        campaignId: campaign._id,
        phone,
        status: "failed",
        progress: Math.round((sentCount + failedCount) / phones.length * 100),
      });
    }
  }

  // Update campaign final status
  await Campaign.findByIdAndUpdate(campaign._id, {
    sentCount,
    failedCount,
    status: "completed",
  });

  io.emit("campaign_complete", {
    campaignId: campaign._id,
    sentCount,
    failedCount,
    total: phones.length,
  });
};

// Send single message
const sendSingle = async (req, res) => {
  const io = req.app.get("io");
  const { phone, message, type = "text", templateName, params = [] } = req.body;

  if (!phone || !message && !templateName) {
    return res.status(400).json({ error: "Phone and message/template required" });
  }

  try {
    let result;
    if (type === "template") {
      result = await whatsappService.sendTemplateWithParams(phone, templateName, params);
    } else {
      result = await whatsappService.sendTextMessage(phone, message);
    }

    const messageId = result?.messages?.[0]?.id || "";
    const contact = await Contact.findOne({ phone });

    const savedMsg = await Message.create({
      phone,
      contactName: contact?.name || "",
      text: message || `[Template: ${templateName}]`,
      type,
      direction: "outgoing",
      status: "sent",
      messageId,
      templateName: templateName || "",
    });

    io.emit("new_message", savedMsg);

    res.json({ message: "Message sent", data: savedMsg });
  } catch (err) {
    console.error("Send error:", err?.response?.data || err.message);
    const errorMsg = err?.response?.data?.error?.message || err.message || String(err);

    try {
      const contact = await Contact.findOne({ phone });
      const savedMsg = await Message.create({
        phone,
        contactName: contact?.name || "",
        text: message || `[Template: ${templateName}]`,
        type,
        direction: "outgoing",
        status: "failed",
        templateName: templateName || "",
        errorDetails: errorMsg,
      });
      io.emit("new_message", savedMsg);
    } catch (saveErr) {
      console.error("Failed to save failed message to DB:", saveErr);
    }

    res.status(500).json({ error: errorMsg });
  }
};

// Get campaign message logs
const getCampaignMessages = async (req, res) => {
  try {
    const messages = await Message.find({ campaignId: req.params.id }).sort({ createdAt: 1 });
    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch campaign logs" });
  }
};

// Get campaigns
const getCampaigns = async (req, res) => {
  try {
    const campaigns = await Campaign.find().sort({ createdAt: -1 }).limit(50);
    res.json(campaigns);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch campaigns" });
  }
};

// Get templates from Meta
const getTemplates = async (req, res) => {
  try {
    const data = await whatsappService.getTemplates();
    res.json(data);
  } catch (err) {
    console.error("Templates error:", err?.response?.data || err.message);
    res.status(500).json({ error: "Failed to fetch templates" });
  }
};

module.exports = { sendBulk, sendSingle, getCampaigns, getTemplates, getCampaignMessages };
