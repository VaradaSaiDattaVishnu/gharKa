import type { FastifyInstance } from "fastify";
import { sendMessageSchema } from "@gharka/shared";
import { authenticate } from "../../middleware/authenticate.js";
import { z } from "zod";
import { validateBody, validateParams } from "../../middleware/validate.js";
import * as controller from "./messages.controller.js";

const orderParamSchema = z.object({ orderId: z.string().uuid() });

export default async function messagesRoutes(fastify: FastifyInstance) {
  fastify.addHook("preHandler", authenticate);

  fastify.get("/conversations", controller.getConversations);
  fastify.get("/:orderId", { preHandler: [validateParams(orderParamSchema)] }, controller.getMessages);

  fastify.post(
    "/:orderId",
    { preHandler: [validateParams(orderParamSchema), validateBody(sendMessageSchema)] },
    controller.sendMessage
  );

  fastify.patch(
    "/:orderId/read",
    { preHandler: [validateParams(orderParamSchema)] },
    controller.markAsRead
  );
}
