"use client";

import { motion } from "framer-motion";
import { usePathname } from "next/navigation";
import type React from "react";

const pageTransition = {
  duration: 0.3,
  ease: [0.22, 1, 0.36, 1],
};

// Enter-only on purpose. With <AnimatePresence mode="wait"> the exiting
// wrapper already renders the *new* route (App Router children follow the
// current URL), so each page mounted twice and anything typed or uploaded
// during the exit animation was wiped when the second copy mounted.
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <motion.div
      key={pathname}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={pageTransition}
    >
      {children}
    </motion.div>
  );
}
