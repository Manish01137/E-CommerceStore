import type { BlogPostDTO, ProductDTO } from "@/lib/types";
import type { ProductRating } from "@/lib/reviews";
import { absoluteUrl, SITE_DESCRIPTION, SITE_NAME, SITE_URL, snippet } from "@/lib/site";

/** schema.org objects, built only from facts already shown on the site. */

const ORG_ID = `${SITE_URL}/#organization`;

export function organizationLd() {
  return {
    "@type": "Organization",
    "@id": ORG_ID,
    name: SITE_NAME,
    url: SITE_URL,
    logo: absoluteUrl("/brand/logo.png"),
    description: SITE_DESCRIPTION,
    foundingDate: "2020",
    email: "hello@etherealartisan.in",
    telephone: "+91 98313 01409",
    address: {
      "@type": "PostalAddress",
      streetAddress: "203 Radhika Residency, Near Uma Amar Party Plot, Gorwa Bridge Road",
      addressLocality: "Vadodara",
      addressRegion: "Gujarat",
      postalCode: "390024",
      addressCountry: "IN",
    },
    sameAs: [
      "https://www.instagram.com/ethereal_artisansoap",
      "https://www.facebook.com/share/188e6GK1Nf/",
    ],
  };
}

export function websiteLd() {
  return { "@type": "WebSite", name: SITE_NAME, url: SITE_URL, publisher: { "@id": ORG_ID } };
}

export function breadcrumbLd(trail: { name: string; path: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: trail.map((step, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: step.name,
      item: absoluteUrl(step.path),
    })),
  };
}

export function productLd(product: ProductDTO, rating: ProductRating | null) {
  const url = absoluteUrl(`/products/${product.slug}`);
  return {
    "@type": "Product",
    "@id": `${url}#product`,
    name: product.name,
    description: product.description,
    category: product.category,
    sku: product._id,
    url,
    ...(product.images.length ? { image: product.images.map(absoluteUrl) } : {}),
    brand: { "@type": "Brand", name: SITE_NAME },
    offers: {
      "@type": "Offer",
      url,
      price: product.price,
      priceCurrency: "INR",
      availability: `https://schema.org/${product.stock > 0 ? "InStock" : "OutOfStock"}`,
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@type": "Organization", name: SITE_NAME },
    },
    ...(rating
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: rating.average,
            reviewCount: rating.count,
            bestRating: 5,
            worstRating: 1,
          },
          review: rating.reviews.map((r) => ({
            "@type": "Review",
            author: { "@type": "Person", name: r.authorName },
            datePublished: r.createdAt,
            ...(r.title ? { name: r.title } : {}),
            reviewBody: r.comment,
            reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5, worstRating: 1 },
          })),
        }
      : {}),
  };
}

export function blogPostingLd(post: BlogPostDTO) {
  const url = absoluteUrl(`/blog/${post.slug}`);
  const byBrand = !post.author || post.author === SITE_NAME;
  return {
    "@type": "BlogPosting",
    headline: snippet(post.title, 110),
    ...(post.excerpt ? { description: post.excerpt } : {}),
    url,
    mainEntityOfPage: url,
    ...(post.coverImage ? { image: absoluteUrl(post.coverImage) } : {}),
    datePublished: post.publishedAt ?? post.createdAt,
    dateModified: post.updatedAt,
    author: byBrand
      ? { "@type": "Organization", name: SITE_NAME, url: SITE_URL }
      : { "@type": "Person", name: post.author },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      logo: { "@type": "ImageObject", url: absoluteUrl("/brand/logo.png") },
    },
  };
}
