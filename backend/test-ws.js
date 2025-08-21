const io = require('socket.io-client');
const socket = io('ws://localhost:5000', { transports: ['websocket'] });
socket.on('connect', () => {
  console.log('Connected as USER2');
  socket.emit('join', '68a6f618fa523292dc0e6fda'); // USER2_ID
});
socket.on('message:new', (msg) => console.log('USER2 received:', msg));