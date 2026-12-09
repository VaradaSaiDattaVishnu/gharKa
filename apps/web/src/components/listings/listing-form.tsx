"use client";

import { useState, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion } from "framer-motion";
import { Upload, X, ImagePlus, Loader2, MapPin } from "lucide-react";
import { createListingSchema, type CreateListingInput } from "@gharka/shared";
import { CATEGORY_DISPLAY_NAMES } from "@gharka/shared";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { LocationPrompt } from "@/components/shared/location-prompt";
import { ListingCard } from "./listing-card";
import { useLocationStore } from "@/store/location-store";
import { useUIStore } from "@/store/ui-store";
import { uploadImage } from "@/lib/upload";
import { cn } from "@/lib/utils";

interface ListingFormProps {
  onSubmit: (data: CreateListingInput) => void;
  isLoading?: boolean;
  initialData?: Partial<CreateListingInput>;
  submitLabel?: string;
}

const MAX_IMAGES = 5;

export function ListingForm({
  onSubmit,
  isLoading,
  initialData,
  submitLabel,
}: ListingFormProps) {
  const { latitude, longitude, address } = useLocationStore();
  const { addToast } = useUIStore();
  const [uploadedImages, setUploadedImages] = useState<string[]>(
    initialData?.images || []
  );
  const [uploadingCount, setUploadingCount] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const isEditing = !!initialData;
  const hasLocation = latitude !== null && longitude !== null;

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CreateListingInput>({
    resolver: zodResolver(createListingSchema),
    defaultValues: {
      title: initialData?.title || "",
      description: initialData?.description || "",
      price: initialData?.price,
      quantity: initialData?.quantity || 1,
      category: initialData?.category || "OTHER",
      images: initialData?.images || [],
      location: initialData?.location || {
        latitude: latitude ?? 0,
        longitude: longitude ?? 0,
      },
    },
  });

  const watchedTitle = watch("title");
  const watchedPrice = watch("price");
  const watchedCategory = watch("category");

  const handleImageUpload = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const room = MAX_IMAGES - uploadedImages.length - uploadingCount;
      const selected = Array.from(files).slice(0, Math.max(0, room));
      if (selected.length < files.length) {
        addToast(`You can add up to ${MAX_IMAGES} photos`, "warning");
      }
      setUploadingCount((n) => n + selected.length);
      await Promise.all(
        selected.map(async (file) => {
          try {
            const url = await uploadImage(file, "listings");
            setUploadedImages((prev) => {
              const next = [...prev, url].slice(0, MAX_IMAGES);
              setValue("images", next, { shouldValidate: true });
              return next;
            });
          } catch (err) {
            addToast(
              `${err instanceof Error ? err.message : "Photo upload failed"} You can still list the dish without a photo.`,
              "error"
            );
          } finally {
            setUploadingCount((n) => n - 1);
          }
        })
      );
    },
    [uploadedImages.length, uploadingCount, setValue, addToast]
  );

  const removeImage = (index: number) => {
    const updated = uploadedImages.filter((_, i) => i !== index);
    setUploadedImages(updated);
    setValue("images", updated, { shouldValidate: true });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    handleImageUpload(e.dataTransfer.files);
  };

  const submitHandler = (data: CreateListingInput) => {
    onSubmit({
      ...data,
      images: uploadedImages,
      location: isEditing && data.location
        ? data.location
        : { latitude: latitude!, longitude: longitude! },
    });
  };

  // A new dish is pinned to the cook's location; without one it would land at
  // 0°,0° and never show up in anyone's feed.
  if (!isEditing && !hasLocation) {
    return (
      <div className="py-6">
        <p className="text-center text-sm font-body text-slate mb-4">
          Set your kitchen&apos;s location first so neighbours nearby can find your dish.
        </p>
        <LocationPrompt />
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <form onSubmit={handleSubmit(submitHandler)} className="space-y-6">
        {/* Image Upload */}
        <div className="space-y-2">
          <label className="block text-sm font-medium font-body text-charcoal">
            Photos <span className="font-normal text-slate">(optional, up to {MAX_IMAGES})</span>
          </label>
          {uploadedImages.length + uploadingCount < MAX_IMAGES && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              className={cn(
                "relative rounded-xl border-2 border-dashed transition-colors p-6",
                dragOver
                  ? "border-turmeric bg-turmeric-light/30"
                  : "border-mist hover:border-ash"
              )}
            >
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => {
                  handleImageUpload(e.target.files);
                  e.target.value = "";
                }}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                aria-label="Upload food photos"
              />
              <div className="flex flex-col items-center gap-2 text-center">
                <Upload className="h-8 w-8 text-ash" />
                <p className="text-sm font-body text-slate">
                  Drag photos here or{" "}
                  <span className="text-turmeric font-medium">browse</span>
                </p>
              </div>
            </div>
          )}

          {(uploadedImages.length > 0 || uploadingCount > 0) && (
            <div className="flex gap-2 flex-wrap mt-3">
              {uploadedImages.map((url, i) => (
                <div key={url} className="relative h-20 w-20 rounded-xl overflow-hidden group">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={url}
                    alt={`Photo ${i + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeImage(i)}
                    className="absolute top-1 right-1 h-5 w-5 rounded-full bg-charcoal/60 flex items-center justify-center"
                    aria-label={`Remove photo ${i + 1}`}
                  >
                    <X className="h-3 w-3 text-white" />
                  </button>
                </div>
              ))}
              {Array.from({ length: uploadingCount }).map((_, i) => (
                <div
                  key={`uploading-${i}`}
                  className="h-20 w-20 rounded-xl bg-cloud flex items-center justify-center"
                  aria-label="Uploading photo"
                >
                  <Loader2 className="h-5 w-5 animate-spin text-turmeric" />
                </div>
              ))}
              {uploadedImages.length + uploadingCount < MAX_IMAGES && uploadedImages.length > 0 && (
                <label className="relative h-20 w-20 rounded-xl border-2 border-dashed border-mist flex items-center justify-center cursor-pointer hover:border-ash transition-colors">
                  <ImagePlus className="h-6 w-6 text-ash" />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      handleImageUpload(e.target.files);
                      e.target.value = "";
                    }}
                    className="sr-only"
                    aria-label="Add another photo"
                  />
                </label>
              )}
            </div>
          )}
          {errors.images && (
            <p className="text-sm text-error">{errors.images.message}</p>
          )}
        </div>

        <Input
          label="Dish Name"
          placeholder="e.g., Homemade Biryani"
          error={errors.title?.message}
          {...register("title")}
        />

        <div className="space-y-1.5">
          <label htmlFor="description" className="block text-sm font-medium font-body text-charcoal">
            Description
          </label>
          <textarea
            id="description"
            placeholder="Tell buyers about your dish - ingredients, taste, serving size..."
            rows={3}
            className={cn(
              "flex w-full rounded-xl border border-mist bg-white px-4 py-3 font-body text-base text-charcoal placeholder:text-ash",
              "transition-all duration-200 resize-none",
              "focus:outline-none focus:ring-2 focus:ring-turmeric/40 focus:border-turmeric",
              errors.description && "border-error"
            )}
            {...register("description")}
          />
          {errors.description && (
            <p className="text-sm text-error">{errors.description.message}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Price per serving (₹)"
            type="number"
            min={1}
            step="any"
            placeholder="e.g., 150"
            error={errors.price ? "Enter a price above ₹0" : undefined}
            {...register("price", { valueAsNumber: true })}
          />
          <Input
            label={isEditing ? "Total portions" : "Portions available"}
            type="number"
            min={1}
            step={1}
            placeholder="e.g., 10"
            error={errors.quantity ? "Enter at least 1 portion" : undefined}
            {...register("quantity", { valueAsNumber: true })}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="category" className="block text-sm font-medium font-body text-charcoal">
            Category
          </label>
          <select
            id="category"
            className="flex h-11 w-full rounded-xl border border-mist bg-white px-4 py-2 font-body text-base text-charcoal focus:outline-none focus:ring-2 focus:ring-turmeric/40 focus:border-turmeric"
            {...register("category")}
          >
            {Object.entries(CATEGORY_DISPLAY_NAMES).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          {errors.category && (
            <p className="text-sm text-error">{errors.category.message}</p>
          )}
        </div>

        {!isEditing && (
          <p className="flex items-start gap-2 text-xs font-body text-slate">
            <MapPin className="h-4 w-4 shrink-0 text-coriander" />
            <span className="line-clamp-2">
              Pickup location: {address || `${latitude?.toFixed(4)}, ${longitude?.toFixed(4)}`}
            </span>
          </p>
        )}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full"
          isLoading={isLoading}
          disabled={uploadingCount > 0}
        >
          {uploadingCount > 0
            ? "Uploading photos…"
            : submitLabel ?? (isEditing ? "Save changes" : "Create Listing")}
        </Button>
      </form>

      {/* Live Preview */}
      <div className="hidden lg:block">
        <p className="text-sm font-body text-slate mb-3">Live Preview</p>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="max-w-xs"
        >
          <Card>
            <CardContent className="p-0">
              <ListingCard
                id="preview"
                preview
                title={watchedTitle || "Your dish name"}
                images={uploadedImages}
                price={Number.isFinite(watchedPrice) ? watchedPrice : 0}
                category={watchedCategory || "OTHER"}
                sellerName="You"
              />
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
