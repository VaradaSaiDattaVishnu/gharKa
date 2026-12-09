import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { createOrderSchema, updateOrderStatusSchema } from "@gharka/shared";
import { authenticate } from "../../middleware/authenticate.js";
import { validateBody, validateParams, validateQuery } from "../../middleware/validate.js";
import * as controller from "./orders.controller.js";

const idParamSchema = z.object({ id: z.string().uuid() });
const listQuerySchema = z.object({ role: z.enum(["buyer", "seller"]).optional() });

export default async function ordersRoutes(fastify: FastifyInstance) {
  fastify.addHook("preHandler", authenticate);

  fastify.post(
    "/",
    { preHandler: [validateBody(createOrderSchema)] },
    controller.create
  );

  fastify.get("/", { preHandler: [validateQuery(listQuerySchema)] }, controller.list);

  fastify.get("/:id", { preHandler: [validateParams(idParamSchema)] }, controller.getById);

  fastify.patch(
    "/:id/status",
    { preHandler: [validateParams(idParamSchema), validateBody(updateOrderStatusSchema)] },
    controller.updateStatus
  );
}
