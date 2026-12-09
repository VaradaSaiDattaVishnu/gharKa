import type { OrderStatus } from "@gharka/shared";

export const ORDER_STATUS_LABELS: Record<OrderStatus | string, string> = {
  PLACED: "Placed",
  CONFIRMED: "Confirmed",
  READY: "Ready for pickup",
  PICKED_UP: "Picked up",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

// Button text for moving an order into a status, per side of the order.
export const ORDER_ACTION_LABELS: Record<"BUYER" | "SELLER", Partial<Record<OrderStatus, string>>> = {
  SELLER: {
    CONFIRMED: "Accept order",
    READY: "Mark ready",
    PICKED_UP: "Mark picked up",
    COMPLETED: "Complete",
    CANCELLED: "Decline",
  },
  BUYER: {
    PICKED_UP: "I've picked it up",
    COMPLETED: "Complete",
    CANCELLED: "Cancel order",
  },
};

export const ORDER_ACTION_TOASTS: Partial<Record<OrderStatus, string>> = {
  CONFIRMED: "Order accepted — the buyer has been notified",
  READY: "Marked ready for pickup",
  PICKED_UP: "Pickup confirmed",
  COMPLETED: "Order completed. Enjoy!",
  CANCELLED: "Order cancelled",
};
