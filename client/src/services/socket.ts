import { io, type Socket } from 'socket.io-client';

const url = import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_URL || 'http://localhost:5000';
let socket: Socket | null = null;

export function connectSocket(token: string) {
  if (socket?.auth && 'token' in socket.auth && socket.auth.token === token) return socket;
  disconnectSocket();
  socket = io(url, { auth: { token }, reconnectionDelayMax: 5000 });
  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}
