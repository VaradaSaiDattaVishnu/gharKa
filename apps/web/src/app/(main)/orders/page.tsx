"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { ShoppingBag, ChefHat, MessageCircle, Info } from "lucide-react";
import { OrderCard } from "@/components/orders/order-card";
import { OrderTimeline } from "@/components/orders/order-timeline";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { OrderCardSkeleton } from "@/components/ui/skeleton";
import { useOrders, useOrder, useUpdateOrderStatus } from "@/hooks/use-orders";
import { useAuthStore } from "@/store/auth-store";
import { useUIStore } from "@/store/ui-store";
import { cn, formatPrice } from "@/lib/utils";
import { ORDER_ACTION_LABELS, ORDER_ACTION_TOASTS } from "@/lib/order-labels";
import { nextStatusesFor, OrderStatus } from "@gharka/shared";

type Tab = "buyer" | "seller";

export default function OrdersPage() {
  return (
    <Suspense fallback={null}>
      <OrdersView />
    </Suspense>
  );
}

function OrdersView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const isCook = user?.role === "SELLER" || user?.role === "ADMIN";
  const [activeTab, setActiveTab] = useState<Tab>(() => {
    const tab = searchParams.get("tab");
    if (tab === "buyer" || tab === "seller") return tab;
    return isCook ? "seller" : "buyer";
  });
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get("open"));
  const { addToast } = useUIStore();

  const { data, isLoading, isError, refetch } = useOrders(activeTab);
  const orders = data?.data || [];

  // Fetch the open order on its own so the sheet stays live while statuses
  // change (and works when deep-linked from another tab).
  const { data: selectedData } = useOrder(selectedId ?? "");
  const selectedOrder = selectedId ? selectedData?.data ?? orders.find((o) => o.id === selectedId) : undefined;
  const updateStatus = useUpdateOrderStatus();

  useEffect(() => {
    // An order opened via ?open= belongs to whichever side the user is on.
    if (selectedOrder && user) {
      const side: Tab = selectedOrder.sellerId === user.id ? "seller" : "buyer";
      if (side !== activeTab && searchParams.get("open") === selectedOrder.id) {
        setActiveTab(side);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedOrder?.id]);

  const closeSheet = () => {
    setSelectedId(null);
    if (searchParams.get("open")) router.replace("/orders");
  };

  const actor = selectedOrder && user && selectedOrder.sellerId === user.id ? "SELLER" : "BUYER";
  const nextStatuses = selectedOrder
    ? nextStatusesFor(selectedOrder.status as OrderStatus, actor)
    : [];

  const handleStatusUpdate = async (newStatus: OrderStatus) => {
    if (!selectedOrder) return;
    try {
      await updateStatus.mutateAsync({ orderId: selectedOrder.id, status: newStatus });
      addToast(ORDER_ACTION_TOASTS[newStatus] ?? "Order updated", "success");
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Failed to update", "error");
    }
  };

  const otherParty = selectedOrder
    ? actor === "SELLER"
      ? selectedOrder.buyer
      : selectedOrder.seller
    : null;

  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 py-6">
      <h1 className="font-heading text-2xl font-bold text-charcoal mb-6">
        Orders
      </h1>

      {/* Tab Switch */}
      <div className="flex rounded-xl bg-cloud p-1 mb-6" role="tablist">
        {[
          { key: "buyer" as Tab, label: "My orders", icon: ShoppingBag },
          { key: "seller" as Tab, label: "Orders for my kitchen", icon: ChefHat },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              "relative flex-1 flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-body font-medium transition-colors",
              activeTab === tab.key ? "text-charcoal" : "text-ash"
            )}
            role="tab"
            aria-selected={activeTab === tab.key}
          >
            {activeTab === tab.key && (
              <motion.div
                layoutId="order-tab"
                className="absolute inset-0 rounded-lg bg-white shadow-sm"
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
              />
            )}
            <tab.icon className="relative z-10 h-4 w-4" />
            <span className="relative z-10">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Order List */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <OrderCardSkeleton key={i} />
          ))}
        </div>
      ) : isError ? (
        <EmptyState
          title="Couldn't load orders"
          description="Please check your connection and try again."
          actionLabel="Try again"
          onAction={() => refetch()}
        />
      ) : orders.length === 0 ? (
        <EmptyState
          icon={
            activeTab === "buyer" ? (
              <ShoppingBag className="h-16 w-16" />
            ) : (
              <ChefHat className="h-16 w-16" />
            )
          }
          title={activeTab === "buyer" ? "No orders yet" : "No orders received yet"}
          description={
            activeTab === "buyer"
              ? "Browse food near you and place your first order!"
              : isCook
                ? "Once neighbours request your dishes, they'll appear here."
                : "Start cooking for your neighbours and their orders will show up here."
          }
          actionLabel={activeTab === "buyer" ? "Browse Food" : isCook ? "Go to My Kitchen" : "Become a cook"}
          onAction={() => router.push(activeTab === "buyer" ? "/feed" : "/sell")}
        />
      ) : (
        <div className="space-y-3">
          {orders.map((order, index) => (
            <OrderCard
              key={order.id}
              id={order.id}
              status={order.status}
              quantity={order.quantity}
              createdAt={order.createdAt}
              listing={order.listing ?? undefined}
              otherUser={activeTab === "buyer" ? order.seller : order.buyer}
              otherUserRole={activeTab === "buyer" ? "cook" : "buyer"}
              onClick={() => setSelectedId(order.id)}
              index={index}
            />
          ))}
        </div>
      )}

      {/* Order Detail Sheet */}
      <BottomSheet
        open={!!selectedOrder}
        onClose={closeSheet}
        title="Order details"
      >
        {selectedOrder && (
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-heading font-bold text-charcoal">
                  {selectedOrder.listing?.title || "Dish"}
                </h3>
                <p className="text-sm font-body text-slate">
                  {selectedOrder.quantity} × {formatPrice(selectedOrder.listing?.price ?? 0)}
                  {" = "}
                  <span className="font-semibold text-turmeric">
                    {formatPrice((selectedOrder.listing?.price ?? 0) * selectedOrder.quantity)}
                  </span>
                </p>
              </div>
              <OrderStatusBadge status={selectedOrder.status} />
            </div>

            {otherParty && (
              <div className="flex items-center gap-3 rounded-xl bg-cloud/60 p-3">
                <Avatar src={otherParty.avatarUrl} name={otherParty.name} size="md" />
                <div>
                  <p className="text-xs font-body text-slate">{actor === "SELLER" ? "Buyer" : "Cook"}</p>
                  <p className="font-heading font-bold text-sm text-charcoal">{otherParty.name || "Neighbour"}</p>
                </div>
              </div>
            )}

            <OrderTimeline currentStatus={selectedOrder.status} />

            {nextStatuses.length > 0 && (
              <div className="flex gap-2">
                {nextStatuses.map((status) => (
                  <Button
                    key={status}
                    variant={status === OrderStatus.CANCELLED ? "ghost" : "primary"}
                    size="sm"
                    onClick={() => handleStatusUpdate(status)}
                    isLoading={updateStatus.isPending && updateStatus.variables?.status === status}
                    disabled={updateStatus.isPending}
                    className={cn("flex-1", status === OrderStatus.CANCELLED && "text-error hover:bg-red-50")}
                  >
                    {ORDER_ACTION_LABELS[actor][status] ?? status}
                  </Button>
                ))}
              </div>
            )}

            {actor === "BUYER" && selectedOrder.status === OrderStatus.PLACED && (
              <p className="flex items-center gap-2 text-xs font-body text-slate">
                <Info className="h-4 w-4 shrink-0" />
                Waiting for the cook to accept your request.
              </p>
            )}

            <Button
              variant="outline"
              size="md"
              className="w-full"
              onClick={() => router.push(`/chat/${selectedOrder.id}`)}
            >
              <MessageCircle className="h-4 w-4 mr-2" />
              Chat with {actor === "SELLER" ? "buyer" : "cook"}
            </Button>
            <p className="text-center text-xs font-body text-ash">
              Payment is arranged directly between you — GharKa never handles money.
            </p>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
