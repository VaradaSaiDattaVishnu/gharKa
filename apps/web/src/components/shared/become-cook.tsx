"use client";

import { ChefHat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useSwitchRole } from "@/hooks/use-auth";
import { useUIStore } from "@/store/ui-store";

// Shown wherever a buyer reaches a cook-only screen.
export function BecomeCook({ onDone }: { onDone?: () => void }) {
  const switchRole = useSwitchRole();
  const { addToast } = useUIStore();

  const handleClick = async () => {
    try {
      await switchRole.mutateAsync("SELLER");
      addToast("You're now a cook on GharKa! Add your first dish.", "success");
      onDone?.();
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Couldn't switch to cook", "error");
    }
  };

  return (
    <Card className="mx-auto max-w-md">
      <CardContent className="flex flex-col items-center text-center gap-4 py-10">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-coriander-light">
          <ChefHat className="h-8 w-8 text-coriander" />
        </div>
        <h2 className="font-heading text-xl font-bold text-charcoal">Cook for your neighbours</h2>
        <p className="text-sm font-body text-slate">
          List what you&apos;re cooking today, set how many portions you can spare, and
          neighbours nearby can request it. You can still order food too.
        </p>
        <Button variant="secondary" size="lg" className="w-full" onClick={handleClick} isLoading={switchRole.isPending}>
          Become a cook
        </Button>
      </CardContent>
    </Card>
  );
}
