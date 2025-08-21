const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const socketIo = require('socket.io');
const dotenv = require('dotenv');
const authRoutes = require('./routes/auth');
const { router: userRoutes } = require('./routes/users'); // Destructure router
const messageRoutes = require('./routes/messages');
const Message = require('./models/Message');

dotenv.config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: '*', // Adjust for production
  },
});

app.use(cors());
app.use(express.json());

// Routes
app.use('/auth', authRoutes);
app.use('/users', userRoutes);
app.use('/conversations', messageRoutes);

// MongoDB Connection
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB connected'))
  .catch(err => console.log(err));

// Socket.IO Logic
let onlineUsers = new Map(); // userId -> socketId

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // User joins with their ID (sent from client after login)
  socket.on('join', (userId) => {
    onlineUsers.set(userId, socket.id);
    io.emit('onlineStatus', { userId, online: true });
    console.log(onlineUsers)
  });

  // Send message
  socket.on('message:send', async (data) => {
    const { senderId, receiverId, text } = data;
    // Save to DB
    const message = new Message({ sender: senderId, receiver: receiverId, text });
    await message.save();
    // Emit to receiver if online
    const receiverSocket = onlineUsers.get(receiverId);
    if (receiverSocket) {
      io.to(receiverSocket).emit('message:new', message);
      // Delivery receipt
      message.delivered = true;
      await message.save();
      io.to(socket.id).emit('message:delivered', { messageId: message._id });
    }
    // Also send back to sender
    socket.emit('message:new', message);
  });

  // Typing
  socket.on('typing:start', ({ senderId, receiverId }) => {
    const receiverSocket = onlineUsers.get(receiverId);
    if (receiverSocket) {
      io.to(receiverSocket).emit('typing:start', { userId: senderId });
    }
  });

  socket.on('typing:stop', ({ senderId, receiverId }) => {
    const receiverSocket = onlineUsers.get(receiverId);
    if (receiverSocket) {
      io.to(receiverSocket).emit('typing:stop', { userId: senderId });
    }
  });

  // Read receipt
  socket.on('message:read', async ({ messageId, readerId }) => {
    const message = await Message.findById(messageId);
    if (message && message.receiver.toString() === readerId) {
      message.read = true;
      await message.save();
      const senderSocket = onlineUsers.get(message.sender.toString());
      if (senderSocket) {
        io.to(senderSocket).emit('message:read', { messageId });
      }
    }
  });

  // Disconnect
  socket.on('disconnect', () => {
    for (let [userId, sockId] of onlineUsers.entries()) {
      if (sockId === socket.id) {
        onlineUsers.delete(userId);
        io.emit('onlineStatus', { userId, online: false });
        break;
      }
    }
    console.log('User disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));