"use client";

import { useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { MapPin, RefreshCw } from "lucide-react";
import { CategoryFilter, type FilterValue } from "@/components/listings/category-filter";
import { ListingGrid } from "@/components/listings/listing-grid";
import { LocationPrompt } from "@/components/shared/location-prompt";
import { Button } from "@/components/ui/button";
import { useListings } from "@/hooks/use-listings";
import { useLocationStore } from "@/store/location-store";
import { useAuthStore } from "@/store/auth-store";
import type { FoodCategory } from "@gharka/shared";

export default function FeedPage() {
  const router = useRouter();
  const [selectedCategory, setSelectedCategory] = useState<FilterValue>("ALL");
  const { hasPermission, address, clearLocation } = useLocationStore();
  const role = useAuthStore((s) => s.user?.role);
  const canSell = role === "SELLER" || role === "ADMIN";

  const categoryParam =
    selectedCategory === "ALL" ? undefined : (selectedCategory as FoodCategory);
  const {
    data,
    isLoading,
    isError,
    error,
    isRefetching,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useListings(categoryParam);

  const listings = useMemo(() => {
    if (!data?.pages) return [];
    return data.pages.flatMap((page) =>
      page.data.map((listing) => ({
        id: listing.id,
        title: listing.title,
        images: listing.images,
        price: listing.price,
        category: listing.category,
        distance: listing.distance,
        seller: listing.seller,
      }))
    );
  }, [data]);

  const handleRefresh = useCallback(() => {
    refetch();
  }, [refetch]);

  if (!hasPermission) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <LocationPrompt />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-4">
      {/* Location indicator */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between mb-4"
      >
        <div className="flex items-center gap-2 text-sm font-body text-slate min-w-0">
          <MapPin className="h-4 w-4 shrink-0 text-coriander" />
          <span className="truncate">
            Showing food within 5 km
            {address && (
              <>
                {" "}of{" "}
                <span className="font-medium text-charcoal" title={address}>
                  {address.split(",").slice(0, 2).join(",")}
                </span>
              </>
            )}
          </span>
          <button
            onClick={clearLocation}
            className="shrink-0 text-turmeric font-medium hover:underline"
          >
            Change
          </button>
        </div>
        <button
          onClick={handleRefresh}
          className="p-2 rounded-full hover:bg-mist/50 transition-colors shrink-0"
          aria-label="Refresh listings"
        >
          <RefreshCw className={isRefetching ? "h-4 w-4 text-slate animate-spin" : "h-4 w-4 text-slate"} />
        </button>
      </motion.div>

      {/* Category Filter */}
      <div className="sticky top-[72px] z-20 bg-cloud/80 backdrop-blur-sm -mx-4 px-4 sm:-mx-6 sm:px-6 py-2 mb-4">
        <CategoryFilter
          selected={selectedCategory}
          onSelect={setSelectedCategory}
        />
      </div>

      {/* Listings Grid */}
      {isError ? (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <p className="font-heading text-lg font-bold text-charcoal">Couldn&apos;t load dishes</p>
          <p className="text-sm font-body text-slate max-w-sm">
            {error instanceof Error ? error.message : "Something went wrong."}
          </p>
          <Button variant="outline" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <ListingGrid
          listings={listings}
          isLoading={isLoading}
          emptyMessage={selectedCategory === "ALL" ? "No food nearby yet" : "Nothing in this category nearby"}
          emptyDescription={
            canSell
              ? "Be the first cook in your area — list a dish in a minute."
              : "Check back soon, or start cooking for your neighbours yourself."
          }
          emptyActionLabel={canSell ? "Add a dish" : "Become a cook"}
          onEmptyAction={() => router.push(canSell ? "/sell/new" : "/sell")}
        />
      )}

      {/* Load More */}
      {hasNextPage && (
        <div className="flex justify-center mt-8">
          <Button
            variant="outline"
            onClick={() => fetchNextPage()}
            isLoading={isFetchingNextPage}
          >
            Load more
          </Button>
        </div>
      )}
    </div>
  );
}
