"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";
import { useAuthHydrated } from "./use-hydrated";

// Login/verify pages: a signed-in, onboarded user has nothing to do here.
export function useRedirectIfSignedIn() {
  const router = useRouter();
  const hydrated = useAuthHydrated();
  const { isAuthenticated, isOnboarded } = useAuthStore();

  useEffect(() => {
    if (hydrated && isAuthenticated) {
      router.replace(isOnboarded ? "/feed" : "/onboard");
    }
  }, [hydrated, isAuthenticated, isOnboarded, router]);
}
