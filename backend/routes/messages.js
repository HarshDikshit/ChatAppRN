const express = require('express');
const Message = require('../models/Message');
const { authenticate } = require('./users'); // Ensure correct destructuring

const router = express.Router();

// Get messages for a conversation (between current user and :id)
router.get('/:id/messages', authenticate, async (req, res) => {
  const { id } = req.params;
  try {
    const messages = await Message.find({
      $or: [
        { sender: req.userId, receiver: id },
        { sender: id, receiver: req.userId },
      ],
    }).sort({ timestamp: 1 });
    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;