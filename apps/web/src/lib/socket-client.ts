import { io, Socket } from "socket.io-client";
import { API_BASE_URL } from "./api-client";

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io(API_BASE_URL, {
      // Must match the server's Socket.io `path` (apps/api socket.plugin.ts).
      path: "/ws",
      autoConnect: false,
      // Read the token on every (re)connect so a refreshed token is used.
      auth: (cb) => cb({ token: localStorage.getItem("gharka_token") }),
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });
  }
  return socket;
}

export function connectSocket() {
  const s = getSocket();
  if (!s.connected && !s.active) {
    s.connect();
  }
}

// Keeps the instance so listeners registered by mounted screens survive a
// reconnect (e.g. after re-login); the auth callback picks up the new token.
export function disconnectSocket() {
  socket?.disconnect();
}
