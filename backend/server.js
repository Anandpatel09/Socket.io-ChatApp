const http = require('http');
const { Server } = require('socket.io');

// Create HTTP server
const server = http.createServer();

// Create Socket.IO server
const io = new Server(server, {
  cors: {
    origin: '*',
  },
});

// When a client connects
io.on('connection', socket => {
  console.log('Client Connected!');
  console.log('Socket ID:', socket.id);

  // Listen for messages from clients
  socket.on('send_message', messageData => {
    console.log('Message received:', messageData);

    // Broadcast message to all connected clients
    io.to(messageData.roomId).emit('receive_message', messageData);
  });

  // Join a chat room
  socket.on('join_room', roomName => {
    socket.join(roomName);

    console.log(`${socket.id} joined room: ${roomName}`);
  });

  // Leave a chat room
  socket.on('leave_room', roomName => {
    socket.leave(roomName);

    console.log(`${socket.id} left room: ${roomName}`);
  });

  // When a client disconnects
  socket.on('disconnect', () => {
    console.log('Client Disconnected!');
    console.log('Socket ID:', socket.id);
  });
});

// Start server
const PORT = 3000;

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Socket.IO Server running on port ${PORT}`);
});
