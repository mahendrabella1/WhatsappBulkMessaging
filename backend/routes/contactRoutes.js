const express = require("express");
const router = express.Router();
const multer = require("multer");
const { parseCSV } = require("../utils/csvParser");
const Contact = require("../models/Contact");

const upload = multer({ storage: multer.memoryStorage() });

// Upload CSV and save contacts
router.post("/contacts/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const contacts = await parseCSV(req.file.buffer);

    if (contacts.length === 0) {
      return res.status(400).json({ error: "No valid contacts found in CSV" });
    }

    let added = 0;
    let skipped = 0;

    for (const contact of contacts) {
      try {
        await Contact.findOneAndUpdate(
          { phone: contact.phone },
          { name: contact.name, phone: contact.phone },
          { upsert: true, new: true }
        );
        added++;
      } catch (err) {
        skipped++;
      }
    }

    res.json({
      message: `Upload complete`,
      added,
      skipped,
      total: contacts.length,
    });
  } catch (err) {
    console.error("Upload error:", err);
    res.status(500).json({ error: "Failed to process CSV" });
  }
});

// Get all contacts
router.get("/contacts", async (req, res) => {
  try {
    const { search, label, page = 1, limit = 50 } = req.query;
    const query = {};

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { phone: { $regex: search, $options: "i" } },
      ];
    }

    if (label && label !== "all") {
      query.label = label;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const total = await Contact.countDocuments(query);
    const contacts = await Contact.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    res.json({ contacts, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch contacts" });
  }
});

// Update contact label
router.patch("/contacts/:id/label", async (req, res) => {
  try {
    const { label } = req.body;
    const contact = await Contact.findByIdAndUpdate(
      req.params.id,
      { label },
      { new: true }
    );
    res.json(contact);
  } catch (err) {
    res.status(500).json({ error: "Failed to update label" });
  }
});

// Delete contact
router.delete("/contacts/:id", async (req, res) => {
  try {
    await Contact.findByIdAndDelete(req.params.id);
    res.json({ message: "Contact deleted" });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete contact" });
  }
});

// Export contacts as JSON (frontend handles CSV conversion)
router.get("/contacts/export", async (req, res) => {
  try {
    const contacts = await Contact.find({}).lean();
    res.json(contacts);
  } catch (err) {
    res.status(500).json({ error: "Failed to export contacts" });
  }
});

// Toggle contact important status by phone number
router.patch("/contacts/important/:phone", async (req, res) => {
  try {
    const { phone } = req.params;
    const { isImportant } = req.body;

    let contact = await Contact.findOne({ phone });
    if (!contact) {
      contact = await Contact.create({
        phone,
        name: phone,
        isImportant,
      });
    } else {
      contact.isImportant = isImportant;
      await contact.save();
    }

    res.json(contact);
  } catch (err) {
    console.error("Failed to toggle important:", err);
    res.status(500).json({ error: "Failed to update contact status" });
  }
});

module.exports = router;
