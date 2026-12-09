"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api-client";
import { disconnectSocket } from "@/lib/socket-client";
import { useAuthStore } from "@/store/auth-store";
import { useUIStore } from "@/store/ui-store";

export function Providers({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            // Don't hammer the API retrying requests that can't succeed.
            retry: (failureCount, error) =>
              !(error instanceof ApiError && error.status < 500) && failureCount < 2,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  useEffect(() => {
    api.setSessionEndedHandler((reason) => {
      disconnectSocket();
      useAuthStore.getState().logout();
      queryClient.clear();
      useUIStore
        .getState()
        .addToast(
          reason === "suspended"
            ? "Your account has been suspended. Contact support if you think this is a mistake."
            : "Your session has expired. Please log in again.",
          reason === "suspended" ? "error" : "info",
          6000
        );
      router.push("/login");
    });
  }, [queryClient, router]);

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
