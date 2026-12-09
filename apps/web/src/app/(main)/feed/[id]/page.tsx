"use client";

import { useRouter, useParams } from "next/navigation";
import { haversineDistance } from "@gharka/shared";
import { ListingDetail } from "@/components/listings/listing-detail";
import { LoadingPot } from "@/components/shared/loading-pot";
import { useListing } from "@/hooks/use-listing";
import { useCreateOrder } from "@/hooks/use-orders";
import { useAuthStore } from "@/store/auth-store";
import { useLocationStore } from "@/store/location-store";
import { useUIStore } from "@/store/ui-store";

export default function ListingDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const { data, isLoading, error } = useListing(id);
  const createOrder = useCreateOrder();
  const { addToast } = useUIStore();
  const userId = useAuthStore((s) => s.user?.id);
  const { latitude, longitude } = useLocationStore();

  const goBack = () => {
    // Deep links have no in-app history to return to.
    if (window.history.length > 1) router.back();
    else router.push("/feed");
  };

  const handleRequest = async (quantity: number) => {
    try {
      const res = await createOrder.mutateAsync({ listingId: id, quantity });
      addToast("Request sent! The cook will confirm shortly.", "success");
      router.push(`/orders?open=${res.data.id}`);
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : "Failed to send request",
        "error"
      );
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <LoadingPot size="lg" />
      </div>
    );
  }

  if (error || !data?.data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] px-4">
        <p className="font-heading text-lg font-bold text-charcoal mb-2">
          Listing not found
        </p>
        <p className="text-sm font-body text-slate mb-4">
          This dish may have been removed or is no longer available.
        </p>
        <button
          onClick={() => router.push("/feed")}
          className="text-turmeric font-body font-medium hover:underline"
        >
          Back to the feed
        </button>
      </div>
    );
  }

  const listing = data.data;
  const distance =
    latitude !== null && longitude !== null
      ? haversineDistance(latitude, longitude, listing.latitude, listing.longitude)
      : undefined;

  return (
    <ListingDetail
      id={listing.id}
      title={listing.title}
      description={listing.description}
      images={listing.images}
      price={listing.price}
      quantity={listing.quantity}
      availableQuantity={listing.availableQuantity}
      category={listing.category}
      distance={distance}
      createdAt={listing.createdAt}
      seller={listing.seller}
      isActive={listing.isActive}
      isOwnListing={listing.sellerId === userId}
      onBack={goBack}
      onRequest={handleRequest}
      isRequesting={createOrder.isPending}
    />
  );
}
