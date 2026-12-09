"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type {
  ApiResponse,
  OrderResponse,
  CreateOrderInput,
  UpdateOrderStatusInput,
} from "@gharka/shared";

interface OrderParty {
  id: string;
  name: string | null;
  avatarUrl: string | null;
}

export interface OrderWithDetails extends OrderResponse {
  listing: {
    id: string;
    title: string;
    images: string[];
    price: number;
  } | null;
  buyer: OrderParty;
  seller: OrderParty;
}

export function useOrders(role: "buyer" | "seller") {
  return useQuery({
    queryKey: ["orders", role],
    queryFn: () =>
      api.get<ApiResponse<OrderWithDetails[]>>(`/api/orders`, { role }),
    staleTime: 30 * 1000,
  });
}

export function useOrder(id: string) {
  return useQuery({
    queryKey: ["order", id],
    queryFn: () =>
      api.get<ApiResponse<OrderWithDetails>>(`/api/orders/${id}`),
    enabled: !!id,
  });
}

export function useCreateOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateOrderInput) =>
      api.post<ApiResponse<OrderWithDetails>>("/api/orders", data),
    onSuccess: (_res, variables) => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["listings"] });
      queryClient.invalidateQueries({ queryKey: ["listing", variables.listingId] });
    },
  });
}

export function useUpdateOrderStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ orderId, status }: UpdateOrderStatusInput & { orderId: string }) =>
      api.patch<ApiResponse<OrderWithDetails>>(`/api/orders/${orderId}/status`, {
        status,
      }),
    onSuccess: (res) => {
      queryClient.setQueryData(["order", res.data.id], res);
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["listings"] });
    },
  });
}
