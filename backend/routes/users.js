const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Message = require('../models/Message');

const router = express.Router();

const authenticate = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token' });
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// Get all users (exclude self, include last message preview)
router.get('/', authenticate, async (req, res) => {
  try {
    const users = await User.find({ _id: { $ne: req.userId } }).select('username _id');
    const usersWithLastMsg = await Promise.all(users.map(async (user) => {
      const lastMsg = await Message.findOne({
        $or: [
          { sender: req.userId, receiver: user._id },
          { sender: user._id, receiver: req.userId },
        ],
      }).sort({ timestamp: -1 }).select('text timestamp');
      return { ...user.toObject(), lastMessage: lastMsg ? lastMsg.text : null, lastTimestamp: lastMsg ? lastMsg.timestamp : null };
    }));
    res.json(usersWithLastMsg);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = { router, authenticate }; // Export both