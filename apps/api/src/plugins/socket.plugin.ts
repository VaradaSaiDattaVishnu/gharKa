import fp from "fastify-plugin";
import type { FastifyInstance } from "fastify";
import { Server } from "socket.io";
import { verifyAccessToken } from "../utils/jwt.js";
import { logger } from "../utils/logger.js";
import { getEnv } from "../config/env.js";
import { getUserStatus } from "../middleware/authenticate.js";

declare module "fastify" {
  interface FastifyInstance {
    io: Server;
  }
}

export default fp(async function socketPlugin(fastify: FastifyInstance) {
  const env = getEnv();
  const io = new Server(fastify.server, {
    cors: {
      origin: env.CORS_ORIGINS.split(",")
        .map((o) => o.trim().replace(/\/+$/, ""))
        .filter(Boolean),
      credentials: true,
    },
    path: "/ws",
  });

  io.use(async (socket, next) => {
    const token = socket.handshake.auth.token as string | undefined;
    if (!token) {
      return next(new Error("Authentication required"));
    }
    let userId: string;
    try {
      userId = verifyAccessToken(token).userId;
    } catch {
      return next(new Error("Invalid token"));
    }
    try {
      const status = await getUserStatus(userId);
      if (!status || !status.isActive) {
        return next(new Error("Account unavailable"));
      }
      socket.data.userId = userId;
      socket.data.userRole = status.role;
      next();
    } catch {
      next(new Error("Authentication failed"));
    }
  });

  io.on("connection", (socket) => {
    const userId = socket.data.userId as string;
    socket.join(`user:${userId}`);
    logger.info({ userId }, "Socket connected");

    socket.on("disconnect", () => {
      logger.info({ userId }, "Socket disconnected");
    });
  });

  fastify.decorate("io", io);

  fastify.addHook("onClose", () => {
    io.close();
  });
});
