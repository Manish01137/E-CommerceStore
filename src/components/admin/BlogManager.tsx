"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { formatDate } from "@/lib/format";
import { useToast } from "@/components/ui/Toast";
import BlogFormModal from "./BlogFormModal";
import type { BlogPostDTO } from "@/lib/types";

export default function BlogManager() {
  const { toast } = useToast();
  const [posts, setPosts] = useState<BlogPostDTO[] | null>(null);
  const [editing, setEditing] = useState<BlogPostDTO | "new" | null>(null);
  const [deleting, setDeleting] = useState<BlogPostDTO | null>(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">("all");

  const load = () => {
    fetch("/api/admin/blog")
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!r.ok) throw new Error(d?.error ?? "Could not load posts");
        setPosts(d.posts);
      })
      .catch((e: Error) => {
        setPosts([]);
        toast(e.message, "error");
      });
  };

  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps

  const categories = useMemo(
    () => [...new Set((posts ?? []).map((p) => p.category).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [posts]
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (posts ?? []).filter((p) => {
      if (q && !`${p.title} ${p.category} ${p.slug}`.toLowerCase().includes(q)) return false;
      if (statusFilter === "published" && !p.published) return false;
      if (statusFilter === "draft" && p.published) return false;
      return true;
    });
  }, [posts, search, statusFilter]);

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    const res = await fetch(`/api/admin/blog/${deleting._id}`, { method: "DELETE" });
    setBusy(false);
    if (res.ok) {
      toast(`"${deleting.title}" deleted`, "info");
      setDeleting(null);
      load();
    } else {
      toast("Delete failed", "error");
    }
  };

  const publishedCount = (posts ?? []).filter((p) => p.published).length;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl">Blog</h1>
          <p className="mt-1 text-sm text-earth">
            {posts
              ? `${publishedCount} published · ${posts.length - publishedCount} draft${posts.length - publishedCount === 1 ? "" : "s"}`
              : "Loading…"}
          </p>
        </div>
        <div className="flex gap-3">
          <a href="/blog" target="_blank" rel="noopener noreferrer" className="btn btn-outline">
            View blog
          </a>
          <button onClick={() => setEditing("new")} className="btn btn-primary">
            + New Post
          </button>
        </div>
      </div>

      {posts !== null && posts.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-3">
          <input
            className="field max-w-xs"
            placeholder="Search title, category…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="field w-auto cursor-pointer"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          >
            <option value="all">All posts</option>
            <option value="published">Published</option>
            <option value="draft">Drafts</option>
          </select>
        </div>
      )}

      {posts === null ? (
        <div className="mt-8 space-y-3">
          {[0, 1, 2].map((i) => <div key={i} className="skeleton h-20" />)}
        </div>
      ) : posts.length === 0 ? (
        <div className="mt-8 flex flex-col items-start gap-4 rounded-2xl border border-sand bg-almond-light p-10">
          <p className="font-serif text-xl">No blog posts yet</p>
          <p className="text-sm text-earth">
            Write your first post — skincare tips, ingredient stories or behind-the-scenes from the workshop.
          </p>
          <button onClick={() => setEditing("new")} className="btn btn-primary">+ New Post</button>
        </div>
      ) : visible.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-sand bg-almond-light p-10 text-earth">
          No posts match these filters.
        </p>
      ) : (
        <div className="mt-8 overflow-x-auto rounded-2xl border border-sand bg-almond-light">
          <table className="w-full min-w-[44rem] text-sm">
            <thead>
              <tr className="border-b border-sand text-left text-xs uppercase tracking-wider text-earth">
                <th className="px-5 py-3.5 font-semibold">Post</th>
                <th className="px-5 py-3.5 font-semibold">Category</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5 font-semibold">Date</th>
                <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand/60">
              {visible.map((p) => (
                <tr key={p._id} className="transition-colors hover:bg-almond">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <div className="relative h-11 w-16 shrink-0 overflow-hidden rounded-lg border border-sand bg-sand-light">
                        {p.coverImage && (
                          <Image src={p.coverImage} alt="" fill sizes="64px" className="object-cover" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 font-semibold">
                          <span className="truncate">{p.title}</span>
                          {p.featured && (
                            <span className="shrink-0 rounded-full bg-sage/50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-moss-deep">
                              Home
                            </span>
                          )}
                        </p>
                        <p className="truncate text-xs text-earth">/blog/{p.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3 text-earth">{p.category || "—"}</td>
                  <td className="px-5 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      p.published ? "bg-moss/25 text-moss-deep" : "bg-sand/70 text-earth-deep"
                    }`}>
                      {p.published ? "Published" : "Draft"}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-earth">
                    {p.published && p.publishedAt ? formatDate(p.publishedAt) : `Edited ${formatDate(p.updatedAt)}`}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-2">
                      {p.published && (
                        <a
                          href={`/blog/${p.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg border border-sand px-3 py-1.5 text-xs font-semibold transition-colors hover:border-moss hover:bg-sage/20"
                        >
                          View
                        </a>
                      )}
                      <button
                        onClick={() => setEditing(p)}
                        className="rounded-lg border border-sand px-3 py-1.5 text-xs font-semibold transition-colors hover:border-moss hover:bg-sage/20"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => setDeleting(p)}
                        className="rounded-lg border border-sand px-3 py-1.5 text-xs font-semibold text-[#8a4a2b] transition-colors hover:border-[#b3542e] hover:bg-[#b3542e]/10"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AnimatePresence>
        {editing && (
          <BlogFormModal
            post={editing === "new" ? null : editing}
            categorySuggestions={categories}
            onClose={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              load();
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {deleting && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-[80] bg-earth-deep/50 backdrop-blur-sm"
              onClick={() => setDeleting(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="fixed left-1/2 top-1/2 z-[85] w-[calc(100%-2.5rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-almond-light p-7 shadow-drawer"
              role="dialog"
            >
              <h3 className="font-serif text-xl">Delete “{deleting.title}”?</h3>
              <p className="mt-2 text-sm text-earth">
                This permanently removes the post. To hide it without deleting,
                edit it and choose “Unpublish” instead.
              </p>
              <div className="mt-6 flex gap-3">
                <button onClick={confirmDelete} disabled={busy}
                  className="btn flex-1 bg-[#8a4a2b] text-almond-light hover:bg-[#743e24]">
                  {busy ? "Deleting…" : "Delete"}
                </button>
                <button onClick={() => setDeleting(null)} className="btn btn-outline flex-1">
                  Cancel
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
