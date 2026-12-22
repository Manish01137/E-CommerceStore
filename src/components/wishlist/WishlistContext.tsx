"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast";

interface WishlistState {
  /** Saved product ids, for the signed-in customer. */
  ids: Set<string>;
  has: (productId: string) => boolean;
  /** Save or unsave. Guests are sent to sign in. */
  toggle: (productId: string, name: string) => Promise<void>;
}

const WishlistContext = createContext<WishlistState | null>(null);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();
  const [ids, setIds] = useState<Set<string>>(new Set());
  // null = not loaded yet; false = guest; true = signed in.
  const signedIn = useRef<boolean | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/wishlist", { cache: "no-store" });
      signedIn.current = res.ok;
      const d = await res.json().catch(() => ({ ids: [] }));
      setIds(new Set(res.ok ? (d.ids as string[]) : []));
    } catch {
      /* offline — hearts just show unsaved */
    }
  }, []);

  // Load once, then again after navigation while still a guest (so it picks
  // up a sign-in without polling for signed-in customers). The admin panel
  // never shows hearts.
  useEffect(() => {
    if (pathname.startsWith("/admin")) return;
    if (signedIn.current === null || signedIn.current === false) void load();
  }, [pathname, load]);

  const toggle = useCallback(
    async (productId: string, name: string) => {
      const saved = ids.has(productId);
      // Optimistic: flip now, undo if the server says no.
      setIds((prev) => {
        const next = new Set(prev);
        if (saved) next.delete(productId);
        else next.add(productId);
        return next;
      });
      const res = await fetch(
        saved ? `/api/wishlist?productId=${encodeURIComponent(productId)}` : "/api/wishlist",
        saved
          ? { method: "DELETE" }
          : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId }) }
      ).catch(() => null);

      if (res?.ok) {
        toast(saved ? `Removed ${name} from your wishlist` : `Saved ${name} to your wishlist`, saved ? "info" : "success");
        return;
      }
      setIds((prev) => {
        const next = new Set(prev);
        if (saved) next.add(productId);
        else next.delete(productId);
        return next;
      });
      if (res?.status === 401) {
        signedIn.current = false;
        toast("Sign in to save favourites", "info");
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
      } else {
        const d = await res?.json().catch(() => null);
        toast(d?.error ?? "Couldn't update your wishlist — please try again", "error");
      }
    },
    [ids, pathname, router, toast]
  );

  const value = useMemo<WishlistState>(() => ({ ids, has: (id) => ids.has(id), toggle }), [ids, toggle]);
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): WishlistState {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error("useWishlist must be used within WishlistProvider");
  return ctx;
}
