"use client";

import { useEffect, useRef } from "react";
import { getSocket, connectSocket, disconnectSocket } from "@/lib/socket-client";
import { useAuthStore } from "@/store/auth-store";

// Owns the single app-wide connection. Mount once (in the main layout); pages
// subscribe with useSocketEvent / useOrderRoom instead of connecting themselves.
export function useSocketConnection() {
  const userId = useAuthStore((s) => s.user?.id);

  useEffect(() => {
    if (!userId) return;
    connectSocket();
    return () => disconnectSocket();
  }, [userId]);
}

export function useSocketEvent<T = unknown>(event: string, handler: (payload: T) => void) {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    const socket = getSocket();
    const listener = (payload: T) => handlerRef.current(payload);
    socket.on(event, listener);
    return () => {
      socket.off(event, listener);
    };
  }, [event]);
}

// Joins the order's room (typing indicators) and re-joins after reconnects.
export function useOrderRoom(orderId: string | undefined) {
  useEffect(() => {
    if (!orderId) return;
    const socket = getSocket();
    const join = () => socket.emit("order:join", orderId);
    if (socket.connected) join();
    socket.on("connect", join);
    return () => {
      socket.off("connect", join);
      if (socket.connected) socket.emit("order:leave", orderId);
    };
  }, [orderId]);
}
