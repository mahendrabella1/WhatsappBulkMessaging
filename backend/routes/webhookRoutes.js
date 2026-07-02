const express = require("express");
const router = express.Router();
const {
  handleTwilioIncomingMessage,
  handleTwilioStatusUpdate,
} = require("../controllers/webhookController");

// Twilio webhook endpoints
router.post("/webhook/twilio/message", handleTwilioIncomingMessage);
router.post("/webhook/twilio/status", handleTwilioStatusUpdate);

module.exports = router;
