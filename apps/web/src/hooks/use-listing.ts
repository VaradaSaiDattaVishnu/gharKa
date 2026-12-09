"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type {
  ApiResponse,
  ListingResponse,
  CreateListingInput,
  UpdateListingInput,
} from "@gharka/shared";

export function useListing(id: string) {
  return useQuery({
    queryKey: ["listing", id],
    queryFn: () => api.get<ApiResponse<ListingResponse>>(`/api/listings/${id}`),
    enabled: !!id,
    staleTime: 30 * 1000,
  });
}

export function useCreateListing() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateListingInput) =>
      api.post<ApiResponse<ListingResponse>>("/api/listings", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["listings"] });
      queryClient.invalidateQueries({ queryKey: ["my-listings"] });
    },
  });
}

export function useUpdateListing(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UpdateListingInput) =>
      api.patch<ApiResponse<ListingResponse>>(`/api/listings/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["listing", id] });
      queryClient.invalidateQueries({ queryKey: ["listings"] });
      queryClient.invalidateQueries({ queryKey: ["my-listings"] });
    },
  });
}

export interface RemoveListingResult {
  deleted: boolean;
  deactivated: boolean;
}

function useRemoveListing(basePath: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      api.delete<ApiResponse<RemoveListingResult>>(`${basePath}/${id}`),
    onSuccess: (_res, id) => {
      queryClient.invalidateQueries({ queryKey: ["listings"] });
      queryClient.invalidateQueries({ queryKey: ["listing", id] });
      queryClient.invalidateQueries({ queryKey: ["my-listings"] });
      queryClient.invalidateQueries({ queryKey: ["admin-listings"] });
    },
  });
}

// Sellers remove their own dishes; admins moderate any listing.
export function useDeleteListing() {
  return useRemoveListing("/api/listings");
}

export function useAdminDeleteListing() {
  return useRemoveListing("/api/admin/listings");
}

export function useToggleListing() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      api.patch<ApiResponse<ListingResponse>>(`/api/listings/${id}/toggle`),
    onSuccess: (_res, id) => {
      queryClient.invalidateQueries({ queryKey: ["listings"] });
      queryClient.invalidateQueries({ queryKey: ["listing", id] });
      queryClient.invalidateQueries({ queryKey: ["my-listings"] });
    },
  });
}
