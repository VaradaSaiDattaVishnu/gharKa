"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { disconnectSocket } from "@/lib/socket-client";
import { sendOtp as firebaseSendOtp, verifyOtp as firebaseVerifyOtp } from "@/lib/firebase";
import { useAuthStore } from "@/store/auth-store";
import type {
  ApiResponse,
  UserResponse,
  OnboardInput,
} from "@gharka/shared";

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  user: UserResponse;
  isNew: boolean;
}

export const DEV_LOGIN_ENABLED = process.env.NEXT_PUBLIC_ENABLE_DEV_LOGIN === "true";

// Shared by OTP and demo login: start every session with an empty cache so the
// previous account's orders/chats never flash on screen.
function useCompleteLogin() {
  const queryClient = useQueryClient();
  const { login, setOnboarded } = useAuthStore();

  return useCallback(
    (data: AuthTokens) => {
      queryClient.clear();
      disconnectSocket();
      api.setAuthTokens(data.accessToken, data.refreshToken);
      login(data.accessToken, data.refreshToken, data.user);
      setOnboarded(!data.isNew && !!data.user.name);
    },
    [queryClient, login, setOnboarded]
  );
}

export function useSendOtp() {
  return useMutation({
    mutationFn: (data: { phone: string }) => firebaseSendOtp(data.phone),
  });
}

export function useVerifyOtp() {
  const completeLogin = useCompleteLogin();

  return useMutation({
    mutationFn: async (data: { code: string }) => {
      const firebaseToken = await firebaseVerifyOtp(data.code);
      return api.post<ApiResponse<AuthTokens>>("/api/auth/verify-firebase", {
        firebaseToken,
      });
    },
    onSuccess: (response) => completeLogin(response.data),
  });
}

export function useDevLogin() {
  const completeLogin = useCompleteLogin();

  return useMutation({
    mutationFn: (phone: string) =>
      api.post<ApiResponse<AuthTokens>>("/api/auth/dev-login", { phone }),
    onSuccess: (response) => completeLogin(response.data),
  });
}

export function useLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const logout = useAuthStore((s) => s.logout);

  return useCallback(async () => {
    const refreshToken = api.getRefreshToken();
    if (refreshToken) {
      // Best effort: revoke the refresh token server-side.
      api.post("/api/auth/logout", { refreshToken }).catch(() => {});
    }
    disconnectSocket();
    logout({ byUser: true });
    api.logout();
    queryClient.clear();
    router.push("/");
  }, [logout, queryClient, router]);
}

export function useOnboard() {
  const { setUser, setOnboarded } = useAuthStore();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: OnboardInput) =>
      api.post<ApiResponse<{ user: UserResponse; accessToken: string }>>(
        "/api/auth/onboard",
        data
      ),
    onSuccess: (response) => {
      const { user, accessToken } = response.data;
      api.setAuthTokens(accessToken);
      setUser(user);
      setOnboarded(true);
      queryClient.setQueryData(["me"], { success: true, data: user });
    },
  });
}

export function useMe() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return useQuery({
    queryKey: ["me"],
    queryFn: () => api.get<ApiResponse<UserResponse>>("/api/users/me"),
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
  });
}

function useUserMutation<TVars>(request: (vars: TVars) => Promise<ApiResponse<UserResponse>>) {
  const { setUser } = useAuthStore();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: request,
    onSuccess: (response) => {
      setUser(response.data);
      queryClient.setQueryData(["me"], response);
    },
  });
}

export function useUpdateProfile() {
  return useUserMutation((data: { name?: string; avatarUrl?: string }) =>
    api.patch<ApiResponse<UserResponse>>("/api/users/me", data)
  );
}

export function useSwitchRole() {
  const queryClient = useQueryClient();
  const mutation = useUserMutation((role: "BUYER" | "SELLER") =>
    api.patch<ApiResponse<UserResponse>>("/api/users/me/role", { role })
  );
  return {
    ...mutation,
    mutateAsync: async (role: "BUYER" | "SELLER") => {
      const res = await mutation.mutateAsync(role);
      queryClient.invalidateQueries({ queryKey: ["my-listings"] });
      return res;
    },
  };
}

export function useUpdateLocation() {
  return useUserMutation((data: { latitude: number; longitude: number; location?: string }) =>
    api.patch<ApiResponse<UserResponse>>("/api/users/me/location", data)
  );
}
