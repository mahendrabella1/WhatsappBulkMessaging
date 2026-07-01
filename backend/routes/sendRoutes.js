const express = require("express");
const router = express.Router();
const { sendBulk, sendSingle, getCampaigns, getTemplates } = require("../controllers/sendController");

router.post("/send-bulk", sendBulk);
router.post("/send-message", sendSingle);
router.get("/campaigns", getCampaigns);
router.get("/templates", getTemplates);

module.exports = router;
