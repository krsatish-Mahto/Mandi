import { useEffect, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { connectSocket, disconnectSocket } from '../services/socket';
import { getToken } from '../utils/helpers';
import { useAuth } from './useAuth';

export function useSocket() {
  const userId = useAuth().user?.id;
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    const token = getToken();
    if (!userId || !token) return;
    const connection = connectSocket(token);
    const onConnect = () => {
      setSocket(connection);
      setConnected(true);
    };
    const onDisconnect = () => setConnected(false);
    connection.on('connect', onConnect);
    connection.on('disconnect', onDisconnect);
    return () => {
      connection.off('connect', onConnect);
      connection.off('disconnect', onDisconnect);
      disconnectSocket();
    };
  }, [userId]);
  return { socket, connected };
}
