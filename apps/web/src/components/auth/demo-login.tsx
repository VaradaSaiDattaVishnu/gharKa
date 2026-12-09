"use client";

import { useRouter } from "next/navigation";
import { FlaskConical } from "lucide-react";
import { DEV_LOGIN_ENABLED, useDevLogin } from "@/hooks/use-auth";
import { useUIStore } from "@/store/ui-store";

// Accounts created by the local seed script (apps/api/scripts/seed-demo.ts).
const DEMO_ACCOUNTS = [
  { phone: "+919000000004", name: "Rahul", role: "Buyer" },
  { phone: "+919000000002", name: "Priya", role: "Home cook" },
  { phone: "+919000000003", name: "Lakshmi", role: "Home cook" },
  { phone: "+919000000001", name: "Anita", role: "Admin" },
];

// Local demos only — rendered when NEXT_PUBLIC_ENABLE_DEV_LOGIN=true and the
// API has ENABLE_DEV_LOGIN=true (which it refuses in production).
export function DemoLogin() {
  const router = useRouter();
  const devLogin = useDevLogin();
  const { addToast } = useUIStore();

  if (!DEV_LOGIN_ENABLED) return null;

  const signIn = async (phone: string) => {
    try {
      const res = await devLogin.mutateAsync(phone);
      const { isNew, user } = res.data;
      router.push(!isNew && user.name ? "/feed" : "/onboard");
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Demo login failed", "error");
    }
  };

  return (
    <div className="rounded-2xl border border-dashed border-turmeric/50 bg-turmeric-light/30 p-4 space-y-3">
      <p className="flex items-center gap-2 text-xs font-body font-semibold text-turmeric-dark">
        <FlaskConical className="h-4 w-4" />
        Demo mode — sign in without OTP
      </p>
      <div className="grid grid-cols-2 gap-2">
        {DEMO_ACCOUNTS.map((a) => (
          <button
            key={a.phone}
            onClick={() => signIn(a.phone)}
            disabled={devLogin.isPending}
            className="rounded-xl bg-white border border-mist px-3 py-2 text-left hover:border-turmeric transition-colors disabled:opacity-50"
          >
            <span className="block text-sm font-heading font-bold text-charcoal">{a.name}</span>
            <span className="block text-xs font-body text-slate">{a.role}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
