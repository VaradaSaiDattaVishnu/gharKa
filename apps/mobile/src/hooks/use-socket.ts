import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import * as SecureStore from 'expo-secure-store';
import { useQueryClient } from '@tanstack/react-query';
import { API_BASE_URL } from '../lib/api-client';

export function useSocket() {
  const socketRef = useRef<Socket | null>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    let mounted = true;

    async function connect() {
      const token = await SecureStore.getItemAsync('accessToken');
      if (!token || !mounted) return;

      const socket = io(API_BASE_URL, {
        // Must match the API's Socket.io path.
        path: '/ws',
        auth: { token },
        transports: ['websocket'],
        reconnectionAttempts: 5,
        reconnectionDelay: 2000,
      });

      socket.on('connect', () => {
        // Socket connected
      });

      socket.on('message:new', () => {
        queryClient.invalidateQueries({ queryKey: ['conversations'] });
        queryClient.invalidateQueries({ queryKey: ['messages'] });
      });

      const refreshOrders = () => {
        queryClient.invalidateQueries({ queryKey: ['orders'] });
        queryClient.invalidateQueries({ queryKey: ['order'] });
        queryClient.invalidateQueries({ queryKey: ['listings'] });
      };
      socket.on('order:new', refreshOrders);
      socket.on('order:updated', refreshOrders);

      socket.on('disconnect', () => {
        // Socket disconnected
      });

      socketRef.current = socket;
    }

    connect();

    return () => {
      mounted = false;
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, [queryClient]);

  return socketRef;
}
