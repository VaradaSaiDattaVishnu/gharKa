"use client";

import { useParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { ListingForm } from "@/components/listings/listing-form";
import { LoadingPot } from "@/components/shared/loading-pot";
import { useListing, useUpdateListing } from "@/hooks/use-listing";
import { useAuthStore } from "@/store/auth-store";
import { useUIStore } from "@/store/ui-store";
import type { CreateListingInput } from "@gharka/shared";

export default function EditListingPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const userId = useAuthStore((s) => s.user?.id);
  const { data, isLoading } = useListing(id);
  const updateListing = useUpdateListing(id);
  const { addToast } = useUIStore();
  const listing = data?.data;

  const handleSubmit = async (values: CreateListingInput) => {
    try {
      await updateListing.mutateAsync({
        title: values.title,
        description: values.description || null,
        images: values.images,
        price: values.price,
        quantity: values.quantity,
        category: values.category,
      });
      addToast("Dish updated", "success");
      router.push("/sell");
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Couldn't save changes", "error");
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <LoadingPot size="lg" />
      </div>
    );
  }

  if (!listing || listing.sellerId !== userId) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <p className="font-heading text-lg font-bold text-charcoal">Dish not found</p>
        <button onClick={() => router.push("/sell")} className="text-turmeric font-medium hover:underline">
          Back to My Kitchen
        </button>
      </div>
    );
  }

  const ordered = listing.quantity - listing.availableQuantity;

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-6">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <button
          onClick={() => router.push("/sell")}
          className="flex items-center gap-1.5 text-sm font-body text-slate hover:text-charcoal transition-colors mb-6"
        >
          <ArrowLeft className="h-4 w-4" />
          My Kitchen
        </button>

        <div className="mb-8">
          <h1 className="font-heading text-2xl font-bold text-charcoal">Edit dish</h1>
          <p className="text-sm font-body text-slate mt-1">
            {ordered > 0
              ? `${ordered} portion(s) already ordered — total portions can't go below that.`
              : "Update the details, price or portions."}
          </p>
        </div>

        <ListingForm
          onSubmit={handleSubmit}
          isLoading={updateListing.isPending}
          initialData={{
            title: listing.title,
            description: listing.description ?? "",
            images: listing.images,
            price: listing.price,
            quantity: listing.quantity,
            category: listing.category,
            location: { latitude: listing.latitude, longitude: listing.longitude },
          }}
        />
      </motion.div>
    </div>
  );
}
