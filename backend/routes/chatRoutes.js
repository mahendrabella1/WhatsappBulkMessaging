const express = require("express");
const router = express.Router();
const Message = require("../models/Message");
const Contact = require("../models/Contact");
const Setting = require("../models/Setting");

// Get all conversations (latest message per phone)
router.get("/conversations", async (req, res) => {
  try {
    const { search } = req.query;

    const pipeline = [
      { $sort: { timestamp: -1 } },
      {
        $group: {
          _id: "$phone",
          lastMessage: { $first: "$text" },
          lastDirection: { $first: "$direction" },
          lastStatus: { $first: "$status" },
          lastTimestamp: { $first: "$timestamp" },
          contactName: { $first: "$contactName" },
          unreadCount: {
            $sum: {
              $cond: [{ $eq: ["$direction", "incoming"] }, 1, 0],
            },
          },
        },
      },
      { $sort: { lastTimestamp: -1 } },
    ];

    const conversations = await Message.aggregate(pipeline);

    // Enrich with contact data
    const enriched = await Promise.all(
      conversations.map(async (conv) => {
        const contact = await Contact.findOne({ phone: conv._id });
        return {
          phone: conv._id,
          name: contact?.name || conv.contactName || conv._id,
          label: contact?.label || "none",
          isImportant: contact?.isImportant || false,
          lastMessage: conv.lastMessage,
          lastDirection: conv.lastDirection,
          lastStatus: conv.lastStatus,
          lastTimestamp: conv.lastTimestamp,
          unreadCount: conv.unreadCount,
        };
      })
    );

    // Filter by search
    let result = enriched;
    if (search) {
      result = enriched.filter(
        (c) =>
          c.name?.toLowerCase().includes(search.toLowerCase()) ||
          c.phone?.includes(search)
      );
    }

    res.json(result);
  } catch (err) {
    console.error("Conversations error:", err);
    res.status(500).json({ error: "Failed to fetch conversations" });
  }
});

// Get messages for a specific phone number
router.get("/messages/:phone", async (req, res) => {
  try {
    const { phone } = req.params;
    const { page = 1, limit = 50 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const messages = await Message.find({ phone })
      .sort({ timestamp: 1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Message.countDocuments({ phone });

    res.json({ messages, total });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch messages" });
  }
});

// Dashboard stats
router.get("/stats", async (req, res) => {
  try {
    const totalContacts = await Contact.countDocuments();
    const totalMessages = await Message.countDocuments();
    const sentMessages = await Message.countDocuments({ status: "sent", direction: "outgoing" });
    const deliveredMessages = await Message.countDocuments({ status: "delivered" });
    const readMessages = await Message.countDocuments({ status: "read" });
    const failedMessages = await Message.countDocuments({ status: "failed" });
    const incomingMessages = await Message.countDocuments({ direction: "incoming" });

    res.json({
      totalContacts,
      totalMessages,
      sentMessages,
      deliveredMessages,
      readMessages,
      failedMessages,
      incomingMessages,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch stats" });
  }
});

// Get all settings
router.get("/settings", async (req, res) => {
  try {
    const settings = await Setting.find({});
    const settingsObj = {};
    settings.forEach((s) => {
      settingsObj[s.key] = s.value;
    });
    // Defaults if not defined
    if (settingsObj.autoReplyEnabled === undefined) settingsObj.autoReplyEnabled = false;
    if (settingsObj.autoReplyMessage === undefined) {
      settingsObj.autoReplyMessage = "Thank you for reaching out! We have received your message and will get back to you shortly.";
    }
    res.json(settingsObj);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch settings" });
  }
});

// Update settings
router.post("/settings", async (req, res) => {
  try {
    const { autoReplyEnabled, autoReplyMessage } = req.body;

    if (autoReplyEnabled !== undefined) {
      await Setting.findOneAndUpdate(
        { key: "autoReplyEnabled" },
        { value: autoReplyEnabled },
        { upsert: true }
      );
    }

    if (autoReplyMessage !== undefined) {
      await Setting.findOneAndUpdate(
        { key: "autoReplyMessage" },
        { value: autoReplyMessage },
        { upsert: true }
      );
    }

    res.json({ message: "Settings updated successfully" });
  } catch (err) {
    res.status(500).json({ error: "Failed to update settings" });
  }
});

module.exports = router;
