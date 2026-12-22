"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { formatDate } from "@/lib/format";

interface Subscriber {
  _id: string;
  email: string;
  source: string;
  createdAt: string;
}

export default function NewsletterManager() {
  const { toast } = useToast();
  const [subs, setSubs] = useState<Subscriber[] | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    fetch("/api/admin/newsletter")
      .then((r) => r.json())
      .then((d) => setSubs(d.subscribers ?? []))
      .catch(() => toast("Could not load subscribers", "error"));
  }, [toast]);

  const remove = async (s: Subscriber) => {
    if (!window.confirm(`Remove ${s.email} from the newsletter list?`)) return;
    const res = await fetch(`/api/admin/newsletter?id=${s._id}`, { method: "DELETE" });
    if (res.ok) {
      setSubs((prev) => prev!.filter((x) => x._id !== s._id));
      toast(`${s.email} removed`, "info");
    } else toast("Remove failed", "error");
  };

  const visible = subs?.filter((s) => s.email.includes(query.trim().toLowerCase())) ?? [];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl">Newsletter</h1>
          <p className="mt-1 max-w-xl text-sm text-earth">
            {subs ? `${subs.length} subscriber${subs.length === 1 ? "" : "s"}. ` : ""}
            People who signed up in the website footer. Download the list to send them emails from Mailchimp,
            Brevo or Gmail.
          </p>
        </div>
        <a href="/api/admin/newsletter?format=csv" className="btn btn-primary" download>Download list (CSV)</a>
      </div>

      {subs === null ? (
        <div className="mt-8 space-y-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-12" />)}</div>
      ) : subs.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-sand bg-almond-light p-10 text-earth">No subscribers yet.</p>
      ) : (
        <>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search emails"
            aria-label="Search subscribers"
            className="field mt-8 max-w-sm"
          />
          <div className="mt-4 overflow-x-auto rounded-2xl border border-sand bg-almond-light">
            <table className="w-full min-w-[32rem] text-sm">
              <thead>
                <tr className="border-b border-sand text-left text-xs uppercase tracking-wider text-earth">
                  <th className="px-5 py-3.5 font-semibold">Email</th>
                  <th className="px-5 py-3.5 font-semibold">Signed up</th>
                  <th className="px-5 py-3.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-sand/60">
                {visible.map((s) => (
                  <tr key={s._id} className="hover:bg-almond">
                    <td className="px-5 py-3">{s.email}</td>
                    <td className="px-5 py-3 text-earth">{formatDate(s.createdAt)}</td>
                    <td className="px-5 py-3 text-right">
                      <button onClick={() => remove(s)} className="text-xs font-semibold text-[#a3542a] hover:underline">
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
