import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { UserResponse } from "@gharka/shared";

interface AuthState {
  user: UserResponse | null;
  token: string | null;
  isAuthenticated: boolean;
  isOnboarded: boolean;
  /** True after the user chose to log out (vs. an expired/suspended session). */
  signedOutByUser: boolean;
  setUser: (user: UserResponse) => void;
  login: (token: string, refreshToken: string, user: UserResponse) => void;
  logout: (opts?: { byUser?: boolean }) => void;
  updateProfile: (updates: Partial<UserResponse>) => void;
  setOnboarded: (value: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      isOnboarded: false,
      signedOutByUser: false,

      setUser: (user) => set({ user }),

      login: (token, refreshToken, user) => {
        if (typeof window !== "undefined") {
          localStorage.setItem("gharka_token", token);
          localStorage.setItem("gharka_refresh", refreshToken);
        }
        set({ user, token, isAuthenticated: true, signedOutByUser: false });
      },

      logout: (opts) => {
        if (typeof window !== "undefined") {
          localStorage.removeItem("gharka_token");
          localStorage.removeItem("gharka_refresh");
        }
        set({
          user: null,
          token: null,
          isAuthenticated: false,
          isOnboarded: false,
          signedOutByUser: !!opts?.byUser,
        });
      },

      updateProfile: (updates) => {
        const currentUser = get().user;
        if (currentUser) {
          set({ user: { ...currentUser, ...updates } });
        }
      },

      setOnboarded: (value) => set({ isOnboarded: value }),
    }),
    {
      name: "gharka-auth",
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        isAuthenticated: state.isAuthenticated,
        isOnboarded: state.isOnboarded,
      }),
    }
  )
);
