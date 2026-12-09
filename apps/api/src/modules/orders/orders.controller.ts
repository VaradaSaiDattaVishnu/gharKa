import type { FastifyRequest, FastifyReply } from "fastify";
import type { CreateOrderInput, UpdateOrderStatusInput } from "@gharka/shared";
import * as ordersService from "./orders.service.js";

// Let the other party's open tabs refresh immediately instead of polling.
function notifyParties(request: FastifyRequest, event: string, order: ordersService.OrderDetails) {
  request.server.io
    .to([`user:${order.buyerId}`, `user:${order.sellerId}`])
    .emit(event, { order, actorId: request.userId });
}

export async function create(request: FastifyRequest, reply: FastifyReply) {
  const body = request.body as CreateOrderInput;
  const order = await ordersService.create(request.userId, body);
  notifyParties(request, "order:new", order);
  return reply.code(201).send({ success: true, data: order });
}

export async function list(request: FastifyRequest, reply: FastifyReply) {
  const { role } = request.query as { role?: "buyer" | "seller" };
  const rows = await ordersService.listForUser(request.userId, role ?? "all");
  return reply.send({ success: true, data: rows });
}

export async function getById(request: FastifyRequest, reply: FastifyReply) {
  const params = request.params as { id: string };
  const order = await ordersService.getById(params.id, request.userId, request.userRole);
  return reply.send({ success: true, data: order });
}

export async function updateStatus(request: FastifyRequest, reply: FastifyReply) {
  const params = request.params as { id: string };
  const body = request.body as UpdateOrderStatusInput;
  const order = await ordersService.updateStatus(
    params.id,
    request.userId,
    request.userRole,
    body.status
  );
  notifyParties(request, "order:updated", order);
  return reply.send({ success: true, data: order });
}
