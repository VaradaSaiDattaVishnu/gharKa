"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { SafeImage } from "@/components/ui/safe-image";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { DistanceBadge } from "./distance-badge";
import { formatPrice } from "@/lib/utils";
import { CATEGORY_DISPLAY_NAMES, type FoodCategory } from "@gharka/shared";

interface ListingCardProps {
  id: string;
  title: string;
  images: string[];
  price: number;
  category: string;
  sellerName?: string;
  sellerAvatar?: string | null;
  distance?: number;
  index?: number;
  /** Render without a link (e.g. the live preview in the listing form). */
  preview?: boolean;
}

export function ListingCard({
  id,
  title,
  images,
  price,
  category,
  sellerName,
  sellerAvatar,
  distance,
  index = 0,
  preview = false,
}: ListingCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30, scale: 0.95 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true }}
      transition={{
        delay: index * 0.08,
        duration: 0.4,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      <MaybeLink href={preview ? undefined : `/feed/${id}`}>
        <motion.article
          className="group rounded-2xl bg-white border border-mist/50 shadow-sm overflow-hidden"
          whileHover={{
            y: -4,
            boxShadow:
              "0 12px 24px -4px rgba(38, 50, 56, 0.08), 0 4px 8px -2px rgba(38, 50, 56, 0.04)",
          }}
          transition={{ type: "spring", stiffness: 300, damping: 25 }}
        >
          <div className="relative aspect-[4/3] overflow-hidden bg-cloud">
            <SafeImage
              src={images[0]}
              alt={title}
              fill
              className="object-cover transition-transform duration-300 group-hover:scale-105"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            />
            {distance !== undefined && (
              <div className="absolute top-3 right-3">
                <DistanceBadge meters={distance} />
              </div>
            )}
          </div>

          <div className="p-4 space-y-2">
            <h3 className="font-heading text-base font-bold text-charcoal line-clamp-1">
              {title}
            </h3>

            {sellerName && (
              <div className="flex items-center gap-2">
                <Avatar src={sellerAvatar} name={sellerName} size="sm" />
                <span className="text-sm font-body text-slate truncate">
                  {sellerName}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <span className="font-heading text-lg font-bold text-turmeric">
                {formatPrice(price)}
              </span>
              <Badge variant="turmeric">
                {CATEGORY_DISPLAY_NAMES[category as FoodCategory] || category}
              </Badge>
            </div>
          </div>
        </motion.article>
      </MaybeLink>
    </motion.div>
  );
}

function MaybeLink({ href, children }: { href?: string; children: React.ReactNode }) {
  return href ? <Link href={href}>{children}</Link> : <>{children}</>;
}
