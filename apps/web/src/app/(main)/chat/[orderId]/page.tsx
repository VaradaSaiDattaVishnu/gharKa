"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useParams } from "next/navigation";
import { ArrowLeft, Info } from "lucide-react";
import { ChatBubble } from "@/components/chat/chat-bubble";
import { ChatInput } from "@/components/chat/chat-input";
import { LoadingPot } from "@/components/shared/loading-pot";
import { Avatar } from "@/components/ui/avatar";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { useMessages, useSendMessage, useMarkAsRead } from "@/hooks/use-messages";
import { useOrder } from "@/hooks/use-orders";
import { useOrderRoom, useSocketEvent } from "@/hooks/use-socket";
import { getSocket } from "@/lib/socket-client";
import { useAuthStore } from "@/store/auth-store";

export default function ChatRoomPage() {
  const router = useRouter();
  const params = useParams();
  const orderId = params.orderId as string;
  const { user } = useAuthStore();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [otherTyping, setOtherTyping] = useState(false);

  const { data: orderData, error: orderError } = useOrder(orderId);
  const { data: messagesData, isLoading } = useMessages(orderId);
  const sendMessage = useSendMessage(orderId);
  const markAsRead = useMarkAsRead(orderId);
  useOrderRoom(orderId);

  const messages = messagesData?.data || [];
  const order = orderData?.data;
  const isBuyer = order?.buyerId === user?.id;
  const otherUser = order ? (isBuyer ? order.seller : order.buyer) : undefined;

  const unreadForMe = messages.filter((m) => m.receiverId === user?.id && !m.readAt).length;
  useEffect(() => {
    if (unreadForMe > 0) markAsRead.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unreadForMe]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, otherTyping]);

  useSocketEvent<{ userId: string; orderId: string }>("typing:start", (e) => {
    if (e.orderId === orderId && e.userId !== user?.id) setOtherTyping(true);
  });
  useSocketEvent<{ userId: string; orderId: string }>("typing:stop", (e) => {
    if (e.orderId === orderId) setOtherTyping(false);
  });

  const handleSend = (content: string) => {
    sendMessage.mutate({ content });
    getSocket().emit("typing:stop", orderId);
  };

  if (orderError) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3 px-4 text-center">
        <p className="font-heading text-lg font-bold text-charcoal">Chat unavailable</p>
        <p className="text-sm font-body text-slate">
          This conversation doesn&apos;t exist or you&apos;re not part of this order.
        </p>
        <Link href="/chat" className="text-turmeric font-body font-medium hover:underline">
          Back to messages
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl flex flex-col h-[calc(100dvh-72px-80px)] md:h-[calc(100dvh-72px-24px)] md:border-x md:border-mist/50">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 bg-white border-b border-mist/50 shrink-0">
        <button
          onClick={() => router.push("/chat")}
          className="p-1.5 rounded-full hover:bg-mist/50 transition-colors"
          aria-label="Back to messages"
        >
          <ArrowLeft className="h-5 w-5 text-charcoal" />
        </button>
        <Avatar
          src={otherUser?.avatarUrl}
          name={otherUser?.name}
          size="md"
        />
        <div className="flex-1 min-w-0">
          <h2 className="font-heading font-bold text-charcoal text-sm truncate">
            {otherUser?.name || (order ? "Neighbour" : "Loading…")}
          </h2>
          {order && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-body text-slate truncate">
                {order.quantity} × {order.listing?.title}
              </span>
              <OrderStatusBadge status={order.status} />
            </div>
          )}
        </div>
        {order && (
          <Link
            href={`/orders?open=${order.id}`}
            className="text-xs font-body font-semibold text-turmeric hover:underline shrink-0"
          >
            View order
          </Link>
        )}
      </div>

      {/* Payment Banner */}
      <div className="flex items-center gap-2 px-4 py-2 bg-turmeric-light/50 border-b border-turmeric-light text-xs font-body text-turmeric-dark shrink-0">
        <Info className="h-4 w-4 shrink-0" />
        <span>Arrange pickup time and payment directly with the {isBuyer ? "cook" : "buyer"}</span>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-cloud/30">
        {isLoading ? (
          <div className="flex items-center justify-center h-full">
            <LoadingPot size="sm" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-sm font-body text-ash text-center">
              Say hi and agree on a pickup time 👋
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <ChatBubble
              key={msg.id}
              content={msg.content}
              createdAt={msg.createdAt}
              isSent={msg.senderId === user?.id}
            />
          ))
        )}
        {otherTyping && (
          <p className="text-xs font-body text-ash italic">{otherUser?.name ?? "They"} is typing…</p>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="shrink-0">
        <ChatInput
          onSend={handleSend}
          onTyping={(typing) => getSocket().emit(typing ? "typing:start" : "typing:stop", orderId)}
          disabled={sendMessage.isPending || !order}
        />
      </div>
    </div>
  );
}
