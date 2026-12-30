
import { io, Socket } from 'socket.io-client';

const SERVER_URL = 'http://192.168.1.6:3000';

let socket: Socket | null = null;
export type ChatMessage = {
  id: string;
  text: string;
  sender: 'me' | 'other';
  senderId: string;
  createdAt: number;
    roomId: string;
};

// Connect to the Socket.IO server
export const connectSocket = () => {
  if (socket?.connected) {
    console.log('Socket is already connected');
    return socket;
  }
  if (!socket) {
    socket = io(SERVER_URL, {
      transports: ['websocket'],
      autoConnect: true,
    });
    socket.on('connect', () => {
      console.log('Connected to server:', socket?.id);
    });
    socket.on('disconnect', reason => {
      console.log('Disconnected from server:', reason);
    });
    socket.on('connect_error', error => {
      console.log('Connection error:', error.message);
    });
  } else {
    socket.connect();
  }
  return socket;
};


// Send message to the server
export const sendMessage = (message: ChatMessage) => {
  if (!socket || !socket.connected) {
    console.log('Cannot send message: Socket not connected');
    return;
  }
  console.log('Sending message:', message);
  socket.emit('send_message', message);
};



// Listen for messages from the server
export const subscribeMessages = (
  listener: (message: ChatMessage) => void,
) => {
  if (!socket) {
    console.log('Socket is not initialized');
    return () => {};
  }
  socket.on('receive_message', listener);
  console.log('Message listener registered');

  // Remove listener when component unmounts
  return () => {
    socket?.off('receive_message', listener);
    console.log('Message listener removed');
  };
};


// Join a chat room
export const joinRoom = (roomName: string) => {
  if (!socket || !socket.connected) {
    console.log('Cannot join room: Socket not connected');
    return;
  }
  socket.emit('join_room', roomName);
  console.log('Joining room:', roomName);
};

// Leave a chat room
export const leaveRoom = (roomName: string) => {
  if (!socket || !socket.connected) {
    console.log('Cannot leave room: Socket not connected');
    return;
  }

  socket.emit('leave_room', roomName);

  console.log('Leaving room:', roomName);
};


// Return the current socket instance
export const getSocket = () => socket;
// Disconnect from the server
export const disconnectSocket = () => {
  socket?.disconnect();
  socket = null;
};
