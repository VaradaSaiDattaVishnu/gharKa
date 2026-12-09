import type { FastifyRequest, FastifyReply } from "fastify";
import * as adminService from "./admin.service.js";

export async function listUsers(request: FastifyRequest, reply: FastifyReply) {
  const query = request.query as { search?: string };
  const users = await adminService.listUsers(query.search);
  return reply.send({ success: true, data: users });
}

export async function toggleUserStatus(request: FastifyRequest, reply: FastifyReply) {
  const params = request.params as { id: string };
  const user = await adminService.toggleUserStatus(params.id, request.userId);
  if (!user.isActive) {
    // Drop any live socket connections of the suspended user.
    request.server.io.in(`user:${user.id}`).disconnectSockets(true);
  }
  return reply.send({ success: true, data: user });
}

export async function listListings(request: FastifyRequest, reply: FastifyReply) {
  const listings = await adminService.listAllListings();
  return reply.send({ success: true, data: listings });
}

export async function deleteListing(request: FastifyRequest, reply: FastifyReply) {
  const params = request.params as { id: string };
  const result = await adminService.deleteListing(params.id);
  return reply.send({ success: true, data: result });
}

export async function getStats(request: FastifyRequest, reply: FastifyReply) {
  const stats = await adminService.getStats();
  return reply.send({ success: true, data: stats });
}
