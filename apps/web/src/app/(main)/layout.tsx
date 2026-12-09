"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/layout/navbar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { PageTransition } from "@/components/layout/page-transition";
import { LoadingPot } from "@/components/shared/loading-pot";
import { useAuthStore } from "@/store/auth-store";
import { useAuthHydrated } from "@/hooks/use-hydrated";
import { useRealtimeSync } from "@/hooks/use-realtime";

function RealtimeSync() {
  useRealtimeSync();
  return null;
}

export default function MainLayout({
  children,
}: {
  children: ReactNode;
}) {
  const router = useRouter();
  const hydrated = useAuthHydrated();
  const { isAuthenticated, isOnboarded, signedOutByUser } = useAuthStore();

  useEffect(() => {
    if (!hydrated) return;
    if (!isAuthenticated) {
      // A deliberate logout heads home; anything else needs a fresh sign-in.
      router.replace(signedOutByUser ? "/" : "/login");
    } else if (!isOnboarded) {
      // Authenticated but profile/role never set — finish onboarding before
      // landing on a page that reads user.name / user.role.
      router.replace("/onboard");
    }
  }, [hydrated, isAuthenticated, isOnboarded, signedOutByUser, router]);

  if (!hydrated || !isAuthenticated || !isOnboarded) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingPot size="md" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <RealtimeSync />
      <Navbar />
      <main className="flex-1 pt-[72px] pb-20 md:pb-6">
        <PageTransition>{children}</PageTransition>
      </main>
      <MobileNav />
    </div>
  );
}
