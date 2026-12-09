"use client";

import { useEffect, useState } from "react";
import Image, { type ImageProps } from "next/image";
import { UtensilsCrossed } from "lucide-react";
import { cn } from "@/lib/utils";

const OPTIMIZED_HOSTS = ["res.cloudinary.com", "lh3.googleusercontent.com"];

function isOptimizable(src: string) {
  try {
    return OPTIMIZED_HOSTS.includes(new URL(src).hostname);
  } catch {
    return false;
  }
}

interface SafeImageProps extends Omit<ImageProps, "src"> {
  src: string | null | undefined;
  fallbackClassName?: string;
}

// next/image throws (taking the whole page down) for hosts missing from
// next.config's remotePatterns, and older listings hold dead blob: URLs.
// Optimise known hosts, pass everything else through, and fall back to a
// placeholder when an image can't load.
export function SafeImage({ src, alt, className, fallbackClassName, ...props }: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);

  if (!src || failed || src.startsWith("blob:")) {
    return (
      <div
        className={cn(
          "absolute inset-0 flex items-center justify-center bg-gradient-to-br from-turmeric-light to-coriander-light/60 text-turmeric/50",
          fallbackClassName
        )}
        aria-label={alt}
        role="img"
      >
        <UtensilsCrossed className="h-1/4 w-1/4 max-h-12 max-w-12" />
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      className={className}
      unoptimized={!isOptimizable(src)}
      onError={() => setFailed(true)}
      {...props}
    />
  );
}
