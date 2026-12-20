/**
 * Adds the launch blog posts. INSERT-ONLY and blog-only:
 *   - touches nothing but the blog_posts table (products are only *read*, to
 *     turn product slugs into ids for the "Shop the post" cards);
 *   - skips any post whose slug already exists, so it never overwrites an
 *     edit made in the admin panel, and is safe to run twice.
 *
 *   node scripts/seed-blog.mjs
 *
 * Uses DATABASE_URL from .env.local (or the environment).
 * Every image is the brand's own photography from public/products.
 */
import { config } from "dotenv";
import pg from "pg";
import crypto from "node:crypto";

config({ path: ".env.local", quiet: true });
config({ path: ".env", quiet: true });

const url = (process.env.DATABASE_URL || "").replace(/\s+/g, "");
if (!url) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

const POSTS = [
  {
    slug: "why-goat-milk-soap-is-so-gentle",
    title: "Why goat milk soap is the gentlest bar in your bathroom",
    category: "Skincare Tips",
    featured: false,
    coverImage: "/products/goat-milk-honey-soap-new.jpg",
    excerpt:
      "Creamy, mild and kind to dry skin — here's what fresh goat milk brings to a bar of soap, and how to choose the one that suits you.",
    metaTitle: "Goat Milk Soap Benefits for Dry Skin | Ethereal Artisan",
    metaDescription:
      "Why handmade goat milk soap feels so gentle on skin, and how to pick between honey, saffron, cherry blossom and more.",
    productSlugs: [
      "goat-milk-honey-soap",
      "goat-milk-saffron-soap",
      "goat-milk-cherry-blossom-soap",
      "goat-milk-orange-zest-soap",
    ],
    content: `If your skin feels tight after a shower, the soap is often the first thing worth changing. Goat milk soap is one of the oldest answers to that problem — and still one of the best.

## What fresh goat milk adds

Goat milk is naturally rich in fats and proteins, which is what gives our goat milk bars their unusually **creamy, soft lather**. Instead of leaving skin squeaky and stripped, a good goat milk bar *conditions as it cleans* — which is why so many of our customers with dry or sensitive skin end up switching to it for the whole family.

It also carries lactic acid, a mild, naturally occurring fruit-style acid. In soap, that means a gentle everyday cleanse rather than a harsh scrub.

> Gentle enough for every day, special enough to give as a gift.

## Small batches make a difference

Every bar is poured by hand in small batches, with **no SLS, no SLES, no parabens and no silicones**. Because we make so few at a time, the goat milk goes in fresh and every batch is checked by the family that made it.

![Goat milk saffron soap with real saffron strands](/products/goat-milk-saffron-soap.jpg)

## Which bar is right for you?

- **Honey** — honey draws moisture into the skin, so even winter skin feels fed rather than tight. Our most-loved everyday bar.
- **Saffron** — real saffron strands folded through creamy goat milk. Our most precious bar, and the one we make for gifting.
- **Cherry Blossom** — lightly scented, and the one customers say smells like spring.
- **Orange Zest** — cold-pressed sweet orange and sun-dried peel. A bright, waking-up bar for mornings.

## Make your bar last longer

1. Keep it on a draining soap dish, away from the running water.
2. Let it dry fully between uses — handmade soap lasts much longer when it isn't sitting in a puddle.
3. Cut a large bar in half and keep one piece wrapped until you need it.

Ready to try one? Browse all of our [goat milk soaps](/products?category=Soap) and find your favourite.`,
  },
  {
    slug: "a-bath-salt-ritual-for-slow-evenings",
    title: "A 20-minute bath salt ritual for the end of a long week",
    category: "Rituals",
    featured: false,
    coverImage: "/products/bath-salt-lavender-new.jpg",
    excerpt:
      "Warm water, a handful of mineral salts and twenty unhurried minutes. Our simple, step-by-step evening soak.",
    metaTitle: "How to Use Bath Salts: A Relaxing Evening Ritual",
    metaDescription:
      "A simple 20-minute bath salt ritual with lavender and Himalayan pink salt — how much to use, water temperature and aftercare.",
    productSlugs: ["lavender-bath-salt", "himalayan-pink-bath-salt", "goat-milk-lavender-soap"],
    content: `Some evenings call for more than a quick shower. A bath salt soak is one of the simplest ways to slow down — no special equipment, just warm water and twenty minutes that belong to you.

## Choose your salt

- **Lavender Bath Salt** — Epsom and mineral salts steeped with pure lavender oil. Calming, softly floral, and suitable for both men and women.
- **Himalayan Pink Bath Salt** — mineral-rich Himalayan pink salt blended with Epsom. The one to keep for the evening after a long week, when muscles feel it.

![Himalayan pink bath salt jars](/products/bath-salt-himalayan-pink-new.jpg)

## The ritual

1. **Set the mood.** Dim the lights, put your phone in another room and have a glass of water nearby.
2. **Run the bath warm, not hot.** Comfortably warm water is kinder to skin and easier to relax into.
3. **Add the salts under the running tap** so they dissolve evenly — a generous handful for a full tub.
4. **Soak for around twenty minutes.** Breathe slowly and let the scent do its work.
5. **Rinse with a gentle bar.** A creamy goat milk soap keeps skin soft after soaking.
6. **Pat dry and moisturise** while your skin is still slightly damp.

> Twenty minutes in a warm tub and the day dissolves.

## No bathtub? Try a foot soak

Dissolve a spoonful of salts in a basin of warm water and soak your feet for ten to fifteen minutes. It's a lovely end to a long day on your feet.

*A gentle note:* if you are pregnant or have a medical condition, check with your doctor before taking hot baths, and always patch test if your skin is sensitive.

Find both salts in our [bath salt collection](/products?category=Bath%20Salt).`,
  },
  {
    slug: "a-simple-three-step-natural-face-routine",
    title: "A simple three-step face routine, the natural way",
    category: "Skincare Tips",
    featured: false,
    coverImage: "/products/face-pack-ubtan.jpg",
    excerpt:
      "Cleanse, treat, nourish. A calm, honest routine built on amino-acid face washes, grandmother's ubtan and light everyday creams.",
    metaTitle: "Simple Natural Face Routine in 3 Steps | Ethereal Artisan",
    metaDescription:
      "Build an easy natural skincare routine: a gentle amino-acid face wash, a weekly ubtan face pack and a light face cream.",
    productSlugs: [
      "neem-tulsi-face-wash",
      "rose-face-wash",
      "ubtan-face-pack",
      "lavender-face-cream-100g",
    ],
    content: `Good skincare doesn't need ten steps. Most skin is happiest with a gentle cleanse, a little weekly care and a light moisturiser it actually enjoys wearing.

## Step 1 — Cleanse gently, morning and night

Our face washes are made on an **amino-acid base**, which cleans without that squeaky, stripped feeling. All are SLS-, SLES-, paraben- and silicone-free.

- **Neem Tulsi** — the two most-trusted plants in the Indian medicine cabinet. A good pick for skin that's prone to breakouts.
- **Rose** — damask rose in a soft, everyday cleanse for normal-to-dry skin.
- **Ubtan** — turmeric, gram flour and sandalwood for a brightening, gently exfoliating wash.

![Neem Tulsi face wash with fresh neem and tulsi leaves](/products/face-wash-neem-tulsi.jpg)

## Step 2 — Once or twice a week, an ubtan face pack

Our **Ubtan Face Pack** is grandmother's recipe, milled and jarred — gram flour, wild turmeric, sandalwood and rose petal, in powder form so it keeps without preservatives.

1. Mix a spoonful with rose water or milk into a smooth paste.
2. Apply evenly, avoiding the eyes.
3. Leave on for about fifteen minutes, then rinse with lukewarm water.

## Step 3 — Nourish with a light cream

Finish with a cream that suits your day. Our **Lavender Face Cream** is light and breathable — it sits well under makeup and doesn't leave a film. For normal-to-dry skin, **Jasmine** is nourishing and restorative.

![Applying lavender face cream as part of an evening routine](/products/face-cream-lavender.jpg)

> Consistency matters more than complexity — a simple routine you enjoy is one you'll keep.

## A few honest tips

- **Patch test anything new** on the inside of your wrist or behind your ear first.
- Use **lukewarm water**, never hot, on your face.
- Give any new routine **three to four weeks** before judging it.

Explore our [face washes](/products?category=Face%20Wash), [face packs](/products?category=Face%20Pack) and [face creams](/products?category=Face%20Cream).`,
  },
  {
    slug: "whats-inside-our-travel-essentials-kit",
    title: "What's inside our Travel Essentials Kit",
    category: "Travel",
    featured: false,
    coverImage: "/products/travel-kit-essentials.jpg",
    excerpt:
      "Five minis, one clear zip pouch, and everything you actually use on a trip. Here's what's inside — and how to pack it.",
    metaTitle: "Natural Travel Skincare Kit | Ethereal Artisan Travel Essentials",
    metaDescription:
      "A look inside the Ethereal Artisan Travel Essentials Kit: body lotion, body wash, face wash, shower gel and a soap bar in cabin-friendly sizes.",
    productSlugs: ["travel-essentials-kit", "lavender-face-cream-50g", "jasmine-face-cream-50g"],
    content: `Hotel toiletries rarely agree with skin that's used to gentle, natural care. So we made the kit we wanted to pack ourselves.

## What's in the pouch

Everything comes in **cabin-friendly sizes**, in a clear zip pouch that's easy to pull out at security:

- **Body lotion**
- **Body wash**
- **Face wash**
- **Shower gel**
- **A soap bar**

![Travel Essentials Kit laid out with all five minis](/products/travel-kit-1.jpg)

## Why minis make sense

1. **Try before you commit.** The kit is a simple way to discover which scents and textures you love before buying full sizes.
2. **No more decanting.** Everything is already the right size and sealed.
3. **It makes a thoughtful gift.** It's the kit we sell most of in December — and the one people quietly keep for themselves.

## Packing tips

- Keep the pouch at the top of your cabin bag so it's quick to take out at security.
- Pop the soap bar into a small tin or zip bag once it's been used.
- Add a 50 g face cream — **Lavender** or **Jasmine** — and your whole routine travels with you.

> Everything you actually use, nothing you don't.

Pick up the [Travel Essentials Kit](/products/travel-essentials-kit) for your next trip.`,
  },
];

const client = new pg.Client({
  connectionString: url,
  ssl: url.includes("supabase") ? { rejectUnauthorized: false } : undefined,
});
await client.connect();

try {
  const slugs = [...new Set(POSTS.flatMap((p) => p.productSlugs))];
  const { rows: products } = await client.query(
    "SELECT id, slug FROM products WHERE slug = ANY($1) AND active = true",
    [slugs]
  );
  const idBySlug = new Map(products.map((p) => [p.slug, p.id]));

  // Newest first on the blog: the first post in the list gets the latest time.
  const now = Date.now();
  let added = 0;
  for (const [i, post] of POSTS.entries()) {
    const exists = await client.query("SELECT 1 FROM blog_posts WHERE slug = $1", [post.slug]);
    if (exists.rowCount) {
      console.log(`skip  ${post.slug} (already exists)`);
      continue;
    }
    const productIds = post.productSlugs.map((s) => idBySlug.get(s)).filter(Boolean);
    const missing = post.productSlugs.filter((s) => !idBySlug.has(s));
    // Columns are "timestamp without time zone" holding UTC (as Prisma writes
    // them), so pass a UTC wall-clock string rather than a Date, which pg
    // would convert to this machine's local time.
    const at = new Date(now - i * 60_000).toISOString().replace("T", " ").replace("Z", "");
    await client.query(
      `INSERT INTO blog_posts
        (id, title, slug, excerpt, content, cover_image, category, author,
         meta_title, meta_description, product_ids, published, published_at, featured,
         created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,true,$12,$13,$12,$12)`,
      [
        crypto.randomUUID(),
        post.title,
        post.slug,
        post.excerpt,
        post.content,
        post.coverImage,
        post.category,
        "Ethereal Artisan",
        post.metaTitle,
        post.metaDescription,
        productIds,
        at,
        post.featured,
      ]
    );
    added++;
    console.log(`added ${post.slug} (${productIds.length} products${missing.length ? `; not found: ${missing.join(", ")}` : ""})`);
  }
  console.log(`\n${added} post(s) added. Visitors will see them within 5 minutes (or right away after the next admin save).`);
} finally {
  await client.end();
}
