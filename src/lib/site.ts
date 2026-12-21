import type { Metadata } from "next";

/**
 * The site's one canonical address. Everything Google or a link preview needs
 * as a full URL is built from here. Override with NEXT_PUBLIC_SITE_URL if the
 * domain ever changes.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://etherealartisan.co.in"
).replace(/\/+$/, "");

export const SITE_HOST = SITE_URL.replace(/^https?:\/\//, "");
export const SITE_NAME = "Ethereal Artisan";
export const SITE_DESCRIPTION =
  "Small-batch organic bath & body care — hand-poured artisan soaps, amino-acid face washes, bath salts, face packs and travel kits.";

export function absoluteUrl(path: string): string {
  return /^https?:\/\//i.test(path) ? path : `${SITE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}

/** The address of a category's filtered product list. */
export function categoryPath(category: string): string {
  return `/products?category=${encodeURIComponent(category)}`;
}

/**
 * Link-preview version of a photo, via Netlify's image service. Admin uploads
 * can be multi-megabyte PNGs, which WhatsApp silently refuses to preview.
 * SVG placeholders can't be converted, so they get the brand image instead.
 */
export function previewImage(src: string | undefined, crop = false): string {
  if (!src || /\.svg$/i.test(src)) return absoluteUrl("/brand/og-default.jpg");
  if (/^https?:\/\//i.test(src)) return src;
  const size = crop ? "w=1200&h=630&fit=cover" : "w=1000";
  return absoluteUrl(`/.netlify/images?url=${encodeURIComponent(src)}&${size}&fm=jpg&q=75`);
}

/** Cut at a word boundary so search snippets never end mid-word. */
export function snippet(text: string, max = 155): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).replace(/\s+\S*$/, "").replace(/[\s,;:—-]+$/, "")}…`;
}

interface PageSeo {
  title: string;
  description: string;
  path: string;
  /** Full preview-image URL; defaults to the brand image. */
  image?: string;
  imageAlt?: string;
  /** Use `title` as is, without the " · Ethereal Artisan" suffix. */
  absoluteTitle?: boolean;
  article?: { publishedTime?: string; modifiedTime?: string; authors?: string[] };
}

/**
 * Full metadata for a public page. Next replaces nested objects such as
 * openGraph wholesale rather than merging them with the layout's, so every
 * page has to supply the complete set — this keeps them consistent.
 */
export function pageMetadata(p: PageSeo): Metadata {
  const image = {
    url: p.image ?? absoluteUrl("/brand/og-default.jpg"),
    alt: p.imageAlt ?? p.title,
  };
  const shared = { title: p.title, description: p.description };
  return {
    title: p.absoluteTitle ? { absolute: p.title } : p.title,
    description: p.description,
    alternates: { canonical: p.path },
    openGraph: {
      ...shared,
      url: p.path,
      siteName: SITE_NAME,
      locale: "en_IN",
      images: [image],
      ...(p.article ? { type: "article" as const, ...p.article } : { type: "website" as const }),
    },
    twitter: { card: "summary_large_image", ...shared, images: [image] },
  };
}
