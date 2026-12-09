"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";

// Non-admins who open an /admin URL go back to the feed instead of seeing a
// half-rendered page full of 403 errors.
export default function AdminLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const isAdmin = useAuthStore((s) => s.user?.role === "ADMIN");

  useEffect(() => {
    if (!isAdmin) router.replace("/feed");
  }, [isAdmin, router]);

  return isAdmin ? <>{children}</> : null;
}
