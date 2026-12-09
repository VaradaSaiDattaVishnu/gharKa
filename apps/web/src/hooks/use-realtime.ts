"use client";

import { usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useSocketConnection, useSocketEvent } from "./use-socket";
import { useAuthStore } from "@/store/auth-store";
import { useUIStore } from "@/store/ui-store";
import { ORDER_STATUS_LABELS } from "@/lib/order-labels";
import type { MessageResponse } from "@gharka/shared";
import type { OrderWithDetails } from "./use-orders";

interface OrderEvent {
  order: OrderWithDetails;
  actorId: string;
}

// Keeps every screen live: new orders, status changes and chat messages pushed
// over the socket refresh the relevant queries and nudge the other party.
export function useRealtimeSync() {
  useSocketConnection();
  const queryClient = useQueryClient();
  const pathname = usePathname();
  const userId = useAuthStore((s) => s.user?.id);
  const { addToast } = useUIStore();

  const refreshOrder = (order: OrderWithDetails) => {
    queryClient.invalidateQueries({ queryKey: ["orders"] });
    queryClient.invalidateQueries({ queryKey: ["order", order.id] });
    queryClient.invalidateQueries({ queryKey: ["listings"] });
    queryClient.invalidateQueries({ queryKey: ["listing", order.listingId] });
    queryClient.invalidateQueries({ queryKey: ["my-listings"] });
  };

  useSocketEvent<OrderEvent>("order:new", ({ order, actorId }) => {
    refreshOrder(order);
    if (actorId !== userId && order.sellerId === userId) {
      addToast(
        `New order: ${order.quantity} × ${order.listing?.title ?? "your dish"} from ${order.buyer?.name ?? "a neighbour"}`,
        "success",
        6000
      );
    }
  });

  useSocketEvent<OrderEvent>("order:updated", ({ order, actorId }) => {
    refreshOrder(order);
    if (actorId !== userId) {
      const who = order.buyerId === actorId ? order.buyer?.name : order.seller?.name;
      addToast(
        `${who ?? "Your neighbour"} updated “${order.listing?.title ?? "an order"}”: ${ORDER_STATUS_LABELS[order.status]}`,
        order.status === "CANCELLED" ? "warning" : "info",
        6000
      );
    }
  });

  useSocketEvent<MessageResponse>("message:new", (message) => {
    queryClient.invalidateQueries({ queryKey: ["messages", message.orderId] });
    queryClient.invalidateQueries({ queryKey: ["conversations"] });
    const viewingThisChat = pathname === `/chat/${message.orderId}`;
    if (message.senderId !== userId && !viewingThisChat) {
      addToast(`New message: “${message.content.slice(0, 60)}”`, "info");
    }
  });
}
