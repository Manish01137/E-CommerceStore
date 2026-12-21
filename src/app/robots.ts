import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

/**
 * Account, checkout and sign-in pages are deliberately not blocked here: they
 * carry a "noindex" tag, and Google can only obey a tag on a page it may open.
 * /api/blob (product photos) and /api/products (reviews) stay open so Google
 * sees product pages the way customers do.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/api/blob/", "/api/products"],
      disallow: ["/admin", "/api/"],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
