const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    contactName: {
      type: String,
      default: "",
    },
    text: {
      type: String,
      default: "",
    },
    type: {
      type: String,
      enum: ["text", "template", "image", "document", "audio"],
      default: "text",
    },
    direction: {
      type: String,
      enum: ["incoming", "outgoing"],
      required: true,
    },
    status: {
      type: String,
      enum: ["sent", "delivered", "read", "failed", "pending"],
      default: "pending",
    },
    messageId: {
      type: String,
      default: "",
    },
    templateName: {
      type: String,
      default: "",
    },
    campaignId: {
      type: String,
      default: "",
    },
    errorDetails: {
      type: String,
      default: "",
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Index for fast queries
messageSchema.index({ phone: 1, timestamp: -1 });
messageSchema.index({ campaignId: 1 });
messageSchema.index({ status: 1 });

module.exports = mongoose.model("Message", messageSchema);
