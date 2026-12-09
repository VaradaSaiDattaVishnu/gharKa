import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { validateParams, validateQuery } from "../../middleware/validate.js";
import * as controller from "./admin.controller.js";

const idParamSchema = z.object({ id: z.string().uuid() });
const usersQuerySchema = z.object({
  search: z.string().max(100).optional(),
  limit: z.coerce.number().int().optional(),
});

export default async function adminRoutes(fastify: FastifyInstance) {
  fastify.addHook("preHandler", authenticate);
  fastify.addHook("preHandler", authorize(["ADMIN"]));

  fastify.get("/users", { preHandler: [validateQuery(usersQuerySchema)] }, controller.listUsers);
  fastify.patch(
    "/users/:id/status",
    { preHandler: [validateParams(idParamSchema)] },
    controller.toggleUserStatus
  );
  fastify.get("/listings", controller.listListings);
  fastify.delete(
    "/listings/:id",
    { preHandler: [validateParams(idParamSchema)] },
    controller.deleteListing
  );
  fastify.get("/stats", controller.getStats);
}
