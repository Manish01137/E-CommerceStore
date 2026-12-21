"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { useToast } from "@/components/ui/Toast";
import Markdown from "@/components/blog/Markdown";
import { slugify } from "@/lib/format";
import { SITE_HOST, SITE_NAME } from "@/lib/site";
import type { BlogPostDTO, ProductDTO } from "@/lib/types";

interface Props {
  post: BlogPostDTO | null;
  /** Categories already used by other posts, offered as suggestions. */
  categorySuggestions: string[];
  onClose: () => void;
  onSaved: () => void;
}

const MAX_PRODUCTS = 8;
const IMAGE_TYPES = "image/jpeg,image/png,image/webp";

async function uploadFile(file: File): Promise<{ url?: string; error?: string }> {
  const form = new FormData();
  form.append("file", file);
  try {
    const res = await fetch("/api/upload", { method: "POST", body: form });
    const data = await res.json().catch(() => null);
    if (!res.ok) return { error: data?.error ?? `Upload failed (HTTP ${res.status})` };
    if (!data?.url) return { error: "Upload succeeded but returned no image URL" };
    return { url: data.url };
  } catch {
    return { error: "Upload failed — check your internet connection" };
  }
}

export default function BlogFormModal({ post, categorySuggestions, onClose, onSaved }: Props) {
  const { toast } = useToast();
  const isNew = post === null;
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const bodyImageInput = useRef<HTMLInputElement>(null);

  const initial = useMemo(
    () => ({
      title: post?.title ?? "",
      slug: post?.slug ?? "",
      excerpt: post?.excerpt ?? "",
      content: post?.content ?? "",
      coverImage: post?.coverImage ?? "",
      category: post?.category ?? "",
      author: post?.author ?? "Ethereal Artisan",
      metaTitle: post?.metaTitle ?? "",
      metaDescription: post?.metaDescription ?? "",
      productIds: post?.productIds ?? ([] as string[]),
      featured: post?.featured ?? false,
    }),
    [post]
  );
  const [values, setValues] = useState(initial);
  // A new post's URL follows its title until the admin edits the URL by hand.
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<"draft" | "publish" | null>(null);
  const [uploading, setUploading] = useState<"cover" | "body" | null>(null);

  const [products, setProducts] = useState<ProductDTO[] | null>(null);
  const [productSearch, setProductSearch] = useState("");
  useEffect(() => {
    fetch("/api/products?sort=newest&status=all")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setProducts(d?.products ?? []))
      .catch(() => setProducts([]));
  }, []);

  const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  const setTitle = (title: string) =>
    setValues((v) => ({ ...v, title, slug: slugTouched ? v.slug : slugify(title) }));

  const dirty = JSON.stringify(values) !== JSON.stringify(initial);
  const requestClose = () => {
    if (dirty && !window.confirm("Discard your unsaved changes to this post?")) return;
    onClose();
  };

  // ── Toolbar: wrap the selection or insert at the cursor ──────────────
  const applyToBody = (fn: (selected: string) => { text: string; select?: [number, number] }) => {
    const el = bodyRef.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e, value } = el;
    const { text, select } = fn(value.slice(s, e));
    const next = value.slice(0, s) + text + value.slice(e);
    set("content", next);
    requestAnimationFrame(() => {
      el.focus();
      const [a, b] = select ?? [text.length, text.length];
      el.setSelectionRange(s + a, s + b);
    });
  };

  const wrap = (marker: string, placeholder: string) =>
    applyToBody((sel) => {
      const inner = sel || placeholder;
      return { text: `${marker}${inner}${marker}`, select: [marker.length, marker.length + inner.length] };
    });

  /** Block-level syntax goes at the start of its own line. */
  const block = (prefix: string, placeholder: string, literal?: string) =>
    applyToBody((sel) => {
      const el = bodyRef.current!;
      const before = el.value.slice(0, el.selectionStart);
      const lead = before.length === 0 || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
      const lines = (literal ?? (sel || placeholder)).split("\n");
      const body = lines
        .map((l, i) => (prefix === "1. " ? `${i + 1}. ${l}` : `${prefix}${l}`))
        .join("\n");
      const text = `${lead}${body}\n\n`;
      return { text, select: [lead.length + prefix.length, lead.length + body.length] };
    });

  const insertLink = () => {
    const url = window.prompt("Link address (e.g. https://… or /products/…)");
    if (!url) return;
    applyToBody((sel) => {
      const label = sel || "link text";
      return { text: `[${label}](${url.trim()})`, select: [1, 1 + label.length] };
    });
  };

  const onBodyImage = async (file: File) => {
    setUploading("body");
    const { url, error } = await uploadFile(file);
    setUploading(null);
    if (error || !url) return toast(error ?? "Upload failed", "error");
    const alt = window.prompt("Short description of this image (helps Google and screen readers)", "") ?? "";
    // Inserted after the selection (never replacing it), on its own line.
    const el = bodyRef.current;
    if (el) el.setSelectionRange(el.selectionEnd, el.selectionEnd);
    block("", "", `![${alt.replace(/[[\]]/g, "")}](${url})`);
  };

  const onCover = async (file: File) => {
    setUploading("cover");
    const { url, error } = await uploadFile(file);
    setUploading(null);
    if (error || !url) return toast(error ?? "Upload failed", "error");
    set("coverImage", url);
  };

  // ── Products ─────────────────────────────────────────────────────────
  const productById = useMemo(() => new Map((products ?? []).map((p) => [p._id, p])), [products]);
  const matchingProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return [];
    return (products ?? [])
      .filter((p) => !values.productIds.includes(p._id))
      .filter((p) => `${p.name} ${p.category}`.toLowerCase().includes(q))
      .slice(0, 8);
  }, [products, productSearch, values.productIds]);

  const addProduct = (id: string) => {
    if (values.productIds.length >= MAX_PRODUCTS) {
      toast(`Up to ${MAX_PRODUCTS} products per post`, "error");
      return;
    }
    set("productIds", [...values.productIds, id]);
    setProductSearch("");
  };

  // ── Save ─────────────────────────────────────────────────────────────
  const validate = () => {
    const next: Record<string, string> = {};
    if (values.title.trim().length < 3) next.title = "Give the post a title (3+ characters)";
    if (!values.content.trim()) next.content = "Write the post body";
    if (values.excerpt.length > 300) next.excerpt = "Keep the summary under 300 characters";
    if (values.metaTitle.length > 70) next.metaTitle = "70 characters or fewer";
    if (values.metaDescription.length > 170) next.metaDescription = "170 characters or fewer";
    setErrors(next);
    if (next.content) setTab("write");
    return Object.keys(next).length === 0;
  };

  const save = async (publish: boolean) => {
    if (!validate()) return;
    setSaving(publish ? "publish" : "draft");
    try {
      const res = await fetch(isNew ? "/api/admin/blog" : `/api/admin/blog/${post!._id}`, {
        method: isNew ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, published: publish }),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok) {
        toast(d?.error ?? "Save failed", "error");
        setSaving(null);
        return;
      }
      toast(publish ? (post?.published ? "Post updated" : "Post published") : "Saved as draft");
      onSaved();
    } catch {
      toast("Network error — please try again", "error");
      setSaving(null);
    }
  };

  const seoTitle = values.metaTitle || values.title || "Post title";
  const seoDescription =
    values.metaDescription || values.excerpt || values.content.replace(/[#*>![\]()_-]/g, "").slice(0, 160);

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 z-[80] bg-earth-deep/50 backdrop-blur-sm"
        onClick={requestClose}
      />
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.98 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="fixed inset-x-0 top-[3vh] z-[85] mx-auto flex max-h-[94vh] w-[calc(100%-2rem)] max-w-4xl flex-col rounded-2xl bg-almond-light shadow-drawer"
        role="dialog"
        aria-label={isNew ? "New blog post" : "Edit blog post"}
      >
        <div className="flex items-center justify-between border-b border-sand px-7 py-5">
          <h2 className="font-serif text-2xl">{isNew ? "New blog post" : "Edit blog post"}</h2>
          <button onClick={requestClose} aria-label="Close" className="rounded-full p-2 hover:bg-sand-light">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path d="M6 6 L18 18 M18 6 L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-7 py-6">
          {/* Title + URL */}
          <div>
            <label className="mb-1.5 block text-sm font-semibold" htmlFor="b-title">Title</label>
            <input id="b-title" className={`field text-lg ${errors.title ? "field-error" : ""}`}
              placeholder="e.g. 5 benefits of goat milk soap for dry skin"
              value={values.title}
              onChange={(e) => setTitle(e.target.value)} />
            {errors.title && <p className="form-error">{errors.title}</p>}
            <div className="mt-2 flex items-center gap-1 text-xs text-earth">
              <span className="shrink-0">Page address: /blog/</span>
              <input
                aria-label="Page address"
                className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-1 py-0.5 font-semibold text-earth-deep hover:border-sand focus:border-moss focus:outline-none"
                value={values.slug}
                placeholder="made-from-the-title"
                onChange={(e) => {
                  setSlugTouched(true);
                  set("slug", e.target.value);
                }}
                onBlur={() => set("slug", slugify(values.slug))}
              />
            </div>
          </div>

          {/* Cover image */}
          <div>
            <p className="mb-1.5 text-sm font-semibold">
              Cover image <span className="font-normal text-earth/70">— shown on the blog page and in link previews</span>
            </p>
            {values.coverImage ? (
              <div className="group relative aspect-[16/9] max-w-md overflow-hidden rounded-xl border border-sand bg-sand-light">
                <Image src={values.coverImage} alt="" fill sizes="28rem" className="object-cover" />
                <div className="absolute right-2 top-2 flex gap-2">
                  <button type="button" onClick={() => coverInput.current?.click()}
                    className="rounded-lg bg-earth-deep/75 px-3 py-1.5 text-xs font-semibold text-almond-light hover:bg-earth-deep">
                    Replace
                  </button>
                  <button type="button" onClick={() => set("coverImage", "")}
                    className="rounded-lg bg-earth-deep/75 px-3 py-1.5 text-xs font-semibold text-almond-light hover:bg-earth-deep">
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => coverInput.current?.click()} disabled={uploading === "cover"}
                className="flex aspect-[16/9] w-full max-w-md flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-sand text-sm font-semibold text-earth transition-colors hover:border-moss hover:text-moss-deep disabled:opacity-50">
                {uploading === "cover" ? "Uploading…" : (
                  <>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
                      <path d="M12 5 V19 M5 12 H19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                    Upload cover image
                    <span className="text-xs font-normal">JPEG, PNG or WebP, under 4 MB — landscape works best</span>
                  </>
                )}
              </button>
            )}
            <input ref={coverInput} type="file" accept={IMAGE_TYPES} className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) onCover(f); e.target.value = ""; }} />
          </div>

          {/* Summary */}
          <div>
            <label className="mb-1.5 flex justify-between text-sm font-semibold" htmlFor="b-excerpt">
              <span>Summary <span className="font-normal text-earth/70">— one or two sentences for the blog list</span></span>
              <span className={`font-normal ${values.excerpt.length > 300 ? "text-[#8a4a2b]" : "text-earth/70"}`}>{values.excerpt.length}/300</span>
            </label>
            <textarea id="b-excerpt" rows={2} className={`field resize-y ${errors.excerpt ? "field-error" : ""}`}
              value={values.excerpt}
              onChange={(e) => set("excerpt", e.target.value)} />
            {errors.excerpt && <p className="form-error">{errors.excerpt}</p>}
          </div>

          {/* Body */}
          <div>
            <div className="mb-1.5 flex items-end justify-between gap-3">
              <p className="text-sm font-semibold">Post</p>
              <div className="flex rounded-full border border-sand p-0.5 text-xs font-semibold">
                {(["write", "preview"] as const).map((t) => (
                  <button key={t} type="button" onClick={() => setTab(t)}
                    className={`rounded-full px-3.5 py-1 capitalize transition-colors ${tab === t ? "bg-moss text-almond-light" : "text-earth hover:text-earth-deep"}`}>
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {tab === "write" ? (
              <div className={`overflow-hidden rounded-xl border bg-white/60 ${errors.content ? "border-[#b3542e]" : "border-sand"}`}>
                <div className="flex flex-wrap gap-1 border-b border-sand bg-almond px-2 py-1.5">
                  <ToolButton label="Heading" onClick={() => block("## ", "Heading")}>H2</ToolButton>
                  <ToolButton label="Subheading" onClick={() => block("### ", "Subheading")}>H3</ToolButton>
                  <ToolButton label="Bold" onClick={() => wrap("**", "bold text")}><b>B</b></ToolButton>
                  <ToolButton label="Italic" onClick={() => wrap("*", "italic text")}><i>I</i></ToolButton>
                  <ToolButton label="Bullet list" onClick={() => block("- ", "List item")}>• List</ToolButton>
                  <ToolButton label="Numbered list" onClick={() => block("1. ", "List item")}>1. List</ToolButton>
                  <ToolButton label="Quote" onClick={() => block("> ", "Quote")}>“ Quote</ToolButton>
                  <ToolButton label="Link" onClick={insertLink}>Link</ToolButton>
                  <ToolButton label="Image" onClick={() => bodyImageInput.current?.click()} disabled={uploading === "body"}>
                    {uploading === "body" ? "Uploading…" : "Image"}
                  </ToolButton>
                  <input ref={bodyImageInput} type="file" accept={IMAGE_TYPES} className="hidden"
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) onBodyImage(f); e.target.value = ""; }} />
                </div>
                <textarea
                  ref={bodyRef}
                  rows={16}
                  aria-label="Post body"
                  className="block w-full resize-y bg-transparent px-4 py-3 font-mono text-[0.9rem] leading-relaxed text-earth-deep focus:outline-none"
                  placeholder={"Start writing…\n\nUse the buttons above for headings, bold text, lists, links and images. Leave an empty line between paragraphs."}
                  value={values.content}
                  onChange={(e) => set("content", e.target.value)}
                />
              </div>
            ) : (
              <div className="min-h-[20rem] rounded-xl border border-sand bg-white/60 px-6 py-5">
                {values.content.trim() ? (
                  <Markdown source={values.content} />
                ) : (
                  <p className="text-sm text-earth">Nothing to preview yet.</p>
                )}
              </div>
            )}
            {errors.content && <p className="form-error">{errors.content}</p>}
          </div>

          {/* Category + author */}
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-semibold" htmlFor="b-category">
                Category <span className="font-normal text-earth/70">(optional)</span>
              </label>
              <input id="b-category" list="blog-category-suggestions" className="field"
                placeholder="e.g. Skincare Tips"
                value={values.category}
                onChange={(e) => set("category", e.target.value)} />
              <datalist id="blog-category-suggestions">
                {categorySuggestions.map((c) => <option key={c} value={c} />)}
              </datalist>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold" htmlFor="b-author">Author</label>
              <input id="b-author" className="field"
                value={values.author}
                onChange={(e) => set("author", e.target.value)} />
            </div>
          </div>

          {/* Products */}
          <div>
            <p className="mb-1.5 text-sm font-semibold">
              Products in this post <span className="font-normal text-earth/70">— shown as “Shop the post” cards, up to {MAX_PRODUCTS}</span>
            </p>
            {values.productIds.length > 0 && (
              <ul className="mb-3 flex flex-wrap gap-2">
                {values.productIds.map((id) => {
                  const p = productById.get(id);
                  return (
                    <li key={id} className="inline-flex items-center gap-2 rounded-full border border-sand bg-almond py-1 pl-1 pr-3 text-xs font-semibold">
                      <span className="relative h-6 w-6 overflow-hidden rounded-full bg-sand-light">
                        {p?.images[0] && <Image src={p.images[0]} alt="" fill sizes="24px" className="object-cover" />}
                      </span>
                      {p ? p.name : products === null ? "Loading…" : "Product no longer available"}
                      {p && !p.active && <span className="text-earth/70">(hidden)</span>}
                      <button type="button" aria-label="Remove product"
                        onClick={() => set("productIds", values.productIds.filter((x) => x !== id))}
                        className="ml-0.5 transition-opacity hover:opacity-70">
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden>
                          <path d="M6 6 L18 18 M18 6 L6 18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                        </svg>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="relative">
              <input className="field" placeholder={products === null ? "Loading products…" : "Search products to add…"}
                disabled={products === null}
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)} />
              {matchingProducts.length > 0 && (
                <ul className="absolute inset-x-0 top-full z-10 mt-1 max-h-64 overflow-y-auto rounded-xl border border-sand bg-almond-light shadow-card">
                  {matchingProducts.map((p) => (
                    <li key={p._id}>
                      <button type="button" onClick={() => addProduct(p._id)}
                        className="flex w-full items-center gap-3 px-4 py-2 text-left text-sm hover:bg-almond">
                        <span className="relative h-9 w-8 shrink-0 overflow-hidden rounded-md bg-sand-light">
                          {p.images[0] && <Image src={p.images[0]} alt="" fill sizes="32px" className="object-cover" />}
                        </span>
                        <span className="font-semibold">{p.name}</span>
                        <span className="text-xs text-earth">{p.category}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Home page */}
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-sand bg-almond/60 px-5 py-4">
            <input type="checkbox" checked={values.featured}
              onChange={(e) => set("featured", e.target.checked)}
              className="mt-1 h-4 w-4 accent-[#8c916c]" />
            <span>
              <span className="block text-sm font-semibold">Show on the home page</span>
              <span className="block text-xs text-earth">
                The home page shows 3 posts in &ldquo;From our blog&rdquo;: ticked posts first, then the
                newest posts fill any spare spots. If more than 3 are ticked, the newest 3 ticked are shown.
              </span>
            </span>
          </label>

          {/* SEO */}
          <details className="rounded-xl border border-sand bg-almond/60 px-5 py-4" open={Boolean(values.metaTitle || values.metaDescription)}>
            <summary className="cursor-pointer text-sm font-semibold">
              Google search settings <span className="font-normal text-earth/70">(optional — uses the title and summary when blank)</span>
            </summary>
            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 flex justify-between text-sm font-semibold" htmlFor="b-meta-title">
                  <span>SEO title</span>
                  <span className={`font-normal ${values.metaTitle.length > 60 ? "text-[#8a4a2b]" : "text-earth/70"}`}>{values.metaTitle.length}/60</span>
                </label>
                <input id="b-meta-title" className={`field ${errors.metaTitle ? "field-error" : ""}`}
                  placeholder={values.title}
                  value={values.metaTitle}
                  onChange={(e) => set("metaTitle", e.target.value)} />
                {errors.metaTitle && <p className="form-error">{errors.metaTitle}</p>}
              </div>
              <div>
                <label className="mb-1.5 flex justify-between text-sm font-semibold" htmlFor="b-meta-desc">
                  <span>SEO description</span>
                  <span className={`font-normal ${values.metaDescription.length > 160 ? "text-[#8a4a2b]" : "text-earth/70"}`}>{values.metaDescription.length}/160</span>
                </label>
                <textarea id="b-meta-desc" rows={2} className={`field resize-y ${errors.metaDescription ? "field-error" : ""}`}
                  placeholder={values.excerpt}
                  value={values.metaDescription}
                  onChange={(e) => set("metaDescription", e.target.value)} />
                {errors.metaDescription && <p className="form-error">{errors.metaDescription}</p>}
              </div>
              <div className="rounded-lg bg-white px-4 py-3">
                <p className="text-xs text-[#4d5156]">{SITE_HOST} › blog › {values.slug || "…"}</p>
                <p className="mt-0.5 truncate text-lg text-[#1a0dab]">{seoTitle.includes(SITE_NAME) ? seoTitle : `${seoTitle} · ${SITE_NAME}`}</p>
                <p className="line-clamp-2 text-sm text-[#4d5156]">{seoDescription || "Your summary will appear here."}</p>
              </div>
            </div>
          </details>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-sand px-7 py-5">
          <button onClick={() => save(true)} disabled={saving !== null || uploading !== null} className="btn btn-primary">
            {saving === "publish" ? "Saving…" : post?.published ? "Update post" : "Publish"}
          </button>
          <button onClick={() => save(false)} disabled={saving !== null || uploading !== null} className="btn btn-outline">
            {saving === "draft" ? "Saving…" : post?.published ? "Unpublish (save as draft)" : "Save draft"}
          </button>
          <button onClick={requestClose} className="ml-auto text-sm font-semibold text-earth hover:text-earth-deep">
            Cancel
          </button>
        </div>
      </motion.div>
    </>
  );
}

function ToolButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="rounded-md px-2.5 py-1 text-xs font-semibold text-earth-deep transition-colors hover:bg-sand-light disabled:opacity-50"
    >
      {children}
    </button>
  );
}
