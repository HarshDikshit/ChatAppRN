import io from 'socket.io-client';

const socket = io('https://chat-app-rn.vercel.app/'); // Same as above

export default socket;