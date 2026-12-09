import type { Server, Socket } from "socket.io";
import { eq } from "drizzle-orm";
import { getDb } from "../../db/index.js";
import { orders } from "../../db/schema.js";
import { logger } from "../../utils/logger.js";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function isParticipant(orderId: unknown, userId: string) {
  if (typeof orderId !== "string" || !UUID_RE.test(orderId)) return false;
  const [order] = await getDb()
    .select({ buyerId: orders.buyerId, sellerId: orders.sellerId })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);
  return !!order && (order.buyerId === userId || order.sellerId === userId);
}

export function registerMessageHandlers(io: Server) {
  io.on("connection", (socket: Socket) => {
    const userId = socket.data.userId as string;

    // Only the buyer and cook of an order may join its room (typing events).
    const joinOrder = async (orderId: unknown) => {
      if (typeof orderId === "string" && socket.rooms.has(`order:${orderId}`)) return true;
      try {
        if (await isParticipant(orderId, userId)) {
          socket.join(`order:${orderId}`);
          logger.debug({ userId, orderId }, "Joined order room");
          return true;
        }
      } catch (err) {
        logger.warn({ err, userId }, "order:join failed");
      }
      return false;
    };

    socket.on("order:join", joinOrder);

    socket.on("order:leave", (orderId: unknown) => {
      if (typeof orderId === "string") socket.leave(`order:${orderId}`);
    });

    // Typing can arrive before the (async) join finishes; join on demand.
    socket.on("typing:start", async (orderId: unknown) => {
      if (await joinOrder(orderId)) {
        socket.to(`order:${orderId}`).emit("typing:start", { userId, orderId });
      }
    });

    socket.on("typing:stop", async (orderId: unknown) => {
      if (await joinOrder(orderId)) {
        socket.to(`order:${orderId}`).emit("typing:stop", { userId, orderId });
      }
    });
  });
}
