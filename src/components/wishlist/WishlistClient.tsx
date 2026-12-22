"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import ProductCard from "@/components/product/ProductCard";
import { useWishlist } from "@/components/wishlist/WishlistContext";
import type { ProductDTO } from "@/lib/types";

export default function WishlistClient() {
  const { ids } = useWishlist();
  const [products, setProducts] = useState<ProductDTO[] | null>(null);

  useEffect(() => {
    fetch("/api/wishlist?full=1", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setProducts(d.products ?? []))
      .catch(() => setProducts([]));
  }, []);

  // Un-hearting a product here takes it off the page straight away.
  const visible = products?.filter((p) => ids.has(p._id)) ?? null;

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 lg:px-8 lg:py-16">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <Link href="/account" className="text-sm font-semibold text-moss-deep hover:underline">← My Account</Link>
        <h1 className="mt-3 text-display">My wishlist</h1>
      </motion.div>

      {visible === null ? (
        <div className="mt-10 grid grid-cols-2 gap-5 md:grid-cols-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton aspect-[4/5]" />)}
        </div>
      ) : visible.length === 0 ? (
        <div className="mt-10 flex flex-col items-start gap-3 rounded-2xl border border-sand bg-almond-light p-8">
          <p className="text-earth">Nothing saved yet. Tap the heart on any product to keep it here.</p>
          <Link href="/products" className="btn btn-primary">Browse Products</Link>
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-2 gap-5 md:grid-cols-3 lg:grid-cols-4">
          {visible.map((p) => <ProductCard key={p._id} product={p} />)}
        </div>
      )}
    </div>
  );
}
