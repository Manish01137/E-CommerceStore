"use client";

import { motion } from "framer-motion";
import { useWishlist } from "@/components/wishlist/WishlistContext";

/**
 * Heart toggle. "overlay" sits on a product photo; "inline" sits beside the
 * Add to Cart button on the product page.
 */
export default function WishlistButton({
  productId,
  name,
  variant = "overlay",
}: {
  productId: string;
  name: string;
  variant?: "overlay" | "inline";
}) {
  const { has, toggle } = useWishlist();
  const saved = has(productId);

  const onClick = (e: React.MouseEvent) => {
    // On product cards the button sits inside the product link.
    e.preventDefault();
    e.stopPropagation();
    void toggle(productId, name);
  };

  const heart = (
    <motion.svg
      key={saved ? "on" : "off"}
      initial={{ scale: 0.7 }}
      animate={{ scale: 1 }}
      transition={{ type: "spring", stiffness: 500, damping: 18 }}
      width={variant === "overlay" ? 17 : 19}
      height={variant === "overlay" ? 17 : 19}
      viewBox="0 0 24 24"
      aria-hidden
    >
      <path
        d="M12 20.5 C 12 20.5 3.5 15.3 3.5 9.2 A 4.6 4.6 0 0 1 12 6.8 A 4.6 4.6 0 0 1 20.5 9.2 C 20.5 15.3 12 20.5 12 20.5 Z"
        fill={saved ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </motion.svg>
  );

  if (variant === "inline") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={saved}
        aria-label={saved ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`}
        title={saved ? "Saved to wishlist" : "Save to wishlist"}
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border transition-colors ${
          saved ? "border-moss bg-sage/25 text-moss-deep" : "border-sand bg-almond-light text-earth-deep hover:border-moss hover:text-moss-deep"
        }`}
      >
        {heart}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`}
      className={`absolute right-3 top-3 z-[1] flex h-9 w-9 items-center justify-center rounded-full bg-almond-light/90 shadow-sm backdrop-blur-sm transition-colors ${
        saved ? "text-moss-deep" : "text-earth-deep hover:text-moss-deep"
      }`}
    >
      {heart}
    </button>
  );
}
