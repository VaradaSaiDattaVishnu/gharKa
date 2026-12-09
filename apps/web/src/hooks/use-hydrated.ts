"use client";

import { useEffect, useState } from "react";
import { useAuthStore } from "@/store/auth-store";

// zustand's persisted stores report their *initial* (logged-out) state during
// React hydration so the client matches the server HTML. Any redirect decided
// in that first pass sends logged-in users to /login on every refresh. Gate
// auth-dependent routing on this flag instead.
export function useAuthHydrated() {
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const unsubscribe = useAuthStore.persist.onFinishHydration(() => setHydrated(true));
    setHydrated(useAuthStore.persist.hasHydrated());
    return unsubscribe;
  }, []);

  return hydrated;
}
