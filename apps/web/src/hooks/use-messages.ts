"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type {
  ApiResponse,
  MessageResponse,
  SendMessageInput,
} from "@gharka/shared";
import type { Conversation } from "@gharka/shared";

export function useConversations() {
  return useQuery({
    queryKey: ["conversations"],
    queryFn: () =>
      api.get<ApiResponse<Conversation[]>>("/api/messages/conversations"),
    staleTime: 15 * 1000,
    // Socket events refresh this live; polling is only a fallback.
    refetchInterval: 60 * 1000,
  });
}

export function useMessages(orderId: string) {
  return useQuery({
    queryKey: ["messages", orderId],
    queryFn: () =>
      api.get<ApiResponse<MessageResponse[]>>(`/api/messages/${orderId}`),
    enabled: !!orderId,
    refetchInterval: 20 * 1000,
  });
}

export function useSendMessage(orderId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: SendMessageInput) =>
      api.post<ApiResponse<MessageResponse>>(
        `/api/messages/${orderId}`,
        data
      ),
    onSuccess: (res) => {
      // Show the sent message immediately rather than waiting for a refetch.
      queryClient.setQueryData<ApiResponse<MessageResponse[]>>(["messages", orderId], (old) =>
        old && !old.data.some((m) => m.id === res.data.id)
          ? { ...old, data: [...old.data, res.data] }
          : old
      );
      queryClient.invalidateQueries({ queryKey: ["messages", orderId] });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
  });
}

export function useMarkAsRead(orderId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => api.patch<ApiResponse<null>>(`/api/messages/${orderId}/read`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      queryClient.invalidateQueries({ queryKey: ["messages", orderId] });
    },
  });
}
