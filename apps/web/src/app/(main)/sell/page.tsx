"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Plus, Eye, EyeOff, Package, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { SafeImage } from "@/components/ui/safe-image";
import { ListingCardSkeleton } from "@/components/ui/skeleton";
import { BecomeCook } from "@/components/shared/become-cook";
import { useMyListings } from "@/hooks/use-listings";
import { useDeleteListing, useToggleListing } from "@/hooks/use-listing";
import { useAuthStore } from "@/store/auth-store";
import { useUIStore } from "@/store/ui-store";
import { formatPrice } from "@/lib/utils";
import { CATEGORY_DISPLAY_NAMES, type FoodCategory, type ListingResponse } from "@gharka/shared";

export default function SellPage() {
  const router = useRouter();
  const role = useAuthStore((s) => s.user?.role);
  const isCook = role === "SELLER" || role === "ADMIN";
  const { data, isLoading } = useMyListings();
  const deleteListing = useDeleteListing();
  const { addToast } = useUIStore();
  const [deleteTarget, setDeleteTarget] = useState<ListingResponse | null>(null);
  const listings = data?.data || [];

  if (!isCook) {
    return (
      <div className="px-4 py-10">
        <BecomeCook />
      </div>
    );
  }

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await deleteListing.mutateAsync(deleteTarget.id);
      addToast(
        res.data.deactivated
          ? "Dish hidden from the feed. It has orders, so its history is kept."
          : "Dish removed",
        "success"
      );
      setDeleteTarget(null);
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Couldn't remove dish", "error");
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-6">
      <div className="flex items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="font-heading text-2xl font-bold text-charcoal">
            My Kitchen
          </h1>
          <p className="text-sm font-body text-slate mt-1">
            Manage your dishes. Incoming requests are under{" "}
            <Link href="/orders?tab=seller" className="text-turmeric font-medium hover:underline">
              Orders
            </Link>
            .
          </p>
        </div>
        <Link href="/sell/new" className="shrink-0">
          <Button variant="primary" size="md">
            <Plus className="h-5 w-5 mr-1" />
            Add Dish
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <ListingCardSkeleton key={i} />
          ))}
        </div>
      ) : listings.length === 0 ? (
        <EmptyState
          icon={<Package className="h-16 w-16" />}
          title="No dishes yet"
          description="Start sharing your homemade food with the community!"
          actionLabel="Add Your First Dish"
          onAction={() => router.push("/sell/new")}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {listings.map((listing, index) => (
            <SellerListingCard
              key={listing.id}
              listing={listing}
              index={index}
              onDelete={() => setDeleteTarget(listing)}
            />
          ))}
        </div>
      )}

      <Dialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Remove dish"
      >
        <div className="space-y-4">
          <p className="text-sm font-body text-slate">
            Remove <span className="font-semibold text-charcoal">{deleteTarget?.title}</span> from
            your kitchen? If anyone has ordered it, it will be hidden instead so their order
            history stays intact.
          </p>
          <div className="flex gap-3">
            <Button variant="ghost" className="flex-1" onClick={() => setDeleteTarget(null)}>
              Keep it
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              onClick={handleDelete}
              isLoading={deleteListing.isPending}
            >
              Remove
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

function SellerListingCard({
  listing,
  index,
  onDelete,
}: {
  listing: ListingResponse;
  index: number;
  onDelete: () => void;
}) {
  const toggle = useToggleListing();
  const { addToast } = useUIStore();
  const soldOut = listing.availableQuantity === 0;

  const toggleActive = async () => {
    try {
      const res = await toggle.mutateAsync(listing.id);
      addToast(
        res.data.isActive ? "Dish is live in the feed" : "Dish hidden from the feed",
        "success"
      );
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Couldn't update dish", "error");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.08 }}
      className="rounded-2xl bg-white border border-mist/50 shadow-sm overflow-hidden"
    >
      <Link href={`/feed/${listing.id}`} className="block relative aspect-[3/2] bg-cloud">
        <SafeImage
          src={listing.images[0]}
          alt={listing.title}
          fill
          className="object-cover"
          sizes="(max-width: 640px) 100vw, 50vw"
        />
        {(!listing.isActive || soldOut) && (
          <div className="absolute inset-0 bg-white/60 flex items-center justify-center">
            <Badge variant={soldOut && listing.isActive ? "error" : "ash"}>
              {listing.isActive ? "Sold out" : "Hidden"}
            </Badge>
          </div>
        )}
      </Link>
      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-heading text-base font-bold text-charcoal truncate">
              {listing.title}
            </h3>
            <Badge variant="turmeric" className="mt-1">
              {CATEGORY_DISPLAY_NAMES[listing.category as FoodCategory] ||
                listing.category}
            </Badge>
          </div>
          <span className="font-heading font-bold text-turmeric shrink-0">
            {formatPrice(listing.price)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-body text-slate">
            {listing.availableQuantity} of {listing.quantity} portions left
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={toggleActive}
              disabled={toggle.isPending}
              className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-body font-medium text-slate hover:text-charcoal hover:bg-mist/50 transition-colors disabled:opacity-50"
              aria-label={listing.isActive ? "Hide listing" : "Show listing"}
            >
              {listing.isActive ? (
                <>
                  <Eye className="h-4 w-4" /> Live
                </>
              ) : (
                <>
                  <EyeOff className="h-4 w-4" /> Hidden
                </>
              )}
            </button>
            <Link
              href={`/sell/${listing.id}/edit`}
              className="rounded-lg p-1.5 text-slate hover:text-charcoal hover:bg-mist/50 transition-colors"
              aria-label={`Edit ${listing.title}`}
            >
              <Pencil className="h-4 w-4" />
            </Link>
            <button
              onClick={onDelete}
              className="rounded-lg p-1.5 text-slate hover:text-error hover:bg-red-50 transition-colors"
              aria-label={`Remove ${listing.title}`}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
