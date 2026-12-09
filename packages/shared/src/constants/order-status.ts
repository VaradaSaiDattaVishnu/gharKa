import { OrderStatus } from "../types/order.types.js";

export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.PLACED]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  [OrderStatus.CONFIRMED]: [OrderStatus.READY, OrderStatus.CANCELLED],
  [OrderStatus.READY]: [OrderStatus.PICKED_UP],
  [OrderStatus.PICKED_UP]: [OrderStatus.COMPLETED],
  [OrderStatus.COMPLETED]: [],
  [OrderStatus.CANCELLED]: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_STATUS_TRANSITIONS[from].includes(to);
}

export type OrderActor = "BUYER" | "SELLER";

// Who may move an order INTO each status. The cook drives preparation; the
// buyer can back out before the food is ready and confirm the handover.
export const ORDER_STATUS_ACTORS: Record<OrderStatus, OrderActor[]> = {
  [OrderStatus.PLACED]: [],
  [OrderStatus.CONFIRMED]: ["SELLER"],
  [OrderStatus.READY]: ["SELLER"],
  [OrderStatus.PICKED_UP]: ["SELLER", "BUYER"],
  [OrderStatus.COMPLETED]: ["SELLER", "BUYER"],
  [OrderStatus.CANCELLED]: ["SELLER", "BUYER"],
};

export function canActorTransition(
  from: OrderStatus,
  to: OrderStatus,
  actor: OrderActor
): boolean {
  return canTransition(from, to) && ORDER_STATUS_ACTORS[to].includes(actor);
}

export function nextStatusesFor(from: OrderStatus, actor: OrderActor): OrderStatus[] {
  return ORDER_STATUS_TRANSITIONS[from].filter((to) =>
    ORDER_STATUS_ACTORS[to].includes(actor)
  );
}
