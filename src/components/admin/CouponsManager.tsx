"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { formatINR } from "@/lib/format";
import type { CouponDTO } from "@/lib/coupons";

/** Dates are picked as whole days in India time. */
const toDay = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) : "";
const dayLabel = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

interface FormState {
  code: string;
  description: string;
  type: "percent" | "flat";
  value: string;
  minOrder: string;
  maxDiscount: string;
  startsOn: string;
  endsOn: string;
  usageLimit: string;
  oncePerCustomer: boolean;
  active: boolean;
}

const EMPTY: FormState = {
  code: "",
  description: "",
  type: "percent",
  value: "",
  minOrder: "",
  maxDiscount: "",
  startsOn: "",
  endsOn: "",
  usageLimit: "",
  oncePerCustomer: true,
  active: true,
};

function fromCoupon(c: CouponDTO): FormState {
  return {
    code: c.code,
    description: c.description,
    type: c.type,
    value: String(c.value),
    minOrder: c.minOrder ? String(c.minOrder) : "",
    maxDiscount: c.maxDiscount != null ? String(c.maxDiscount) : "",
    startsOn: toDay(c.startsAt),
    endsOn: toDay(c.expiresAt),
    usageLimit: c.usageLimit != null ? String(c.usageLimit) : "",
    oncePerCustomer: c.oncePerCustomer,
    active: c.active,
  };
}

function status(c: CouponDTO): { label: string; tone: string } {
  const now = Date.now();
  if (!c.active) return { label: "Off", tone: "bg-sand-light text-earth" };
  if (c.expiresAt && new Date(c.expiresAt).getTime() < now) return { label: "Expired", tone: "bg-sand-light text-earth" };
  if (c.usageLimit != null && c.used >= c.usageLimit) return { label: "Used up", tone: "bg-sand-light text-earth" };
  if (c.startsAt && new Date(c.startsAt).getTime() > now) return { label: "Scheduled", tone: "bg-sand text-earth-deep" };
  return { label: "Live", tone: "bg-sage/40 text-moss-deep" };
}

function summary(c: CouponDTO): string {
  const off = c.type === "percent" ? `${c.value}% off` : `${formatINR(c.value)} off`;
  const parts = [off];
  if (c.type === "percent" && c.maxDiscount != null) parts.push(`up to ${formatINR(c.maxDiscount)}`);
  if (c.minOrder) parts.push(`on orders of ${formatINR(c.minOrder)}+`);
  return parts.join(" ");
}

export default function CouponsManager() {
  const { toast } = useToast();
  const [coupons, setCoupons] = useState<CouponDTO[] | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [editing, setEditing] = useState<CouponDTO | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = () =>
    fetch("/api/admin/coupons")
      .then((r) => r.json())
      .then((d) => setCoupons(d.coupons ?? []))
      .catch(() => toast("Could not load coupons", "error"));

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  const openNew = () => {
    setEditing(null);
    setForm(EMPTY);
    setShowForm(true);
  };
  const openEdit = (c: CouponDTO) => {
    setEditing(c);
    setForm(fromCoupon(c));
    setShowForm(true);
  };

  const num = (s: string) => (s.trim() === "" ? null : Number(s));

  const save = async () => {
    const body = {
      code: form.code,
      description: form.description,
      type: form.type,
      value: Number(form.value),
      minOrder: num(form.minOrder) ?? 0,
      maxDiscount: form.type === "percent" ? num(form.maxDiscount) : null,
      startsAt: form.startsOn ? `${form.startsOn}T00:00:00+05:30` : null,
      expiresAt: form.endsOn ? `${form.endsOn}T23:59:59+05:30` : null,
      usageLimit: num(form.usageLimit),
      oncePerCustomer: form.oncePerCustomer,
      active: form.active,
    };
    if (!Number.isInteger(body.value) || body.value <= 0) {
      toast("Enter the discount amount", "error");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(editing ? `/api/admin/coupons/${editing._id}` : "/api/admin/coupons", {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok) {
        toast(d?.error ?? `Save failed (HTTP ${res.status})`, "error");
      } else {
        toast(editing ? `Coupon ${d.coupon.code} updated` : `Coupon ${d.coupon.code} created`);
        setShowForm(false);
        void load();
      }
    } catch {
      toast("Save failed. Check your internet connection.", "error");
    }
    setSaving(false);
  };

  const toggleActive = async (c: CouponDTO) => {
    const res = await fetch(`/api/admin/coupons/${c._id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...c, active: !c.active }),
    });
    const d = await res.json().catch(() => null);
    if (res.ok) {
      toast(c.active ? `${c.code} switched off` : `${c.code} switched on`, "info");
      void load();
    } else toast(d?.error ?? "Update failed", "error");
  };

  const remove = async (c: CouponDTO) => {
    if (!window.confirm(`Delete coupon ${c.code}?`)) return;
    const res = await fetch(`/api/admin/coupons/${c._id}`, { method: "DELETE" });
    const d = await res.json().catch(() => null);
    if (res.ok) {
      toast(`${c.code} deleted`, "info");
      void load();
    } else toast(d?.error ?? "Delete failed", "error");
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl">Coupons</h1>
          <p className="mt-1 text-sm text-earth">Discount codes customers can enter at checkout.</p>
        </div>
        {!showForm && <button onClick={openNew} className="btn btn-primary">+ New coupon</button>}
      </div>

      {showForm && (
        <div className="card mt-8 max-w-2xl p-6">
          <h2 className="font-serif text-xl">{editing ? `Edit ${editing.code}` : "New coupon"}</h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="c-code" className="mb-1.5 block text-sm font-semibold">Code</label>
              <input id="c-code" className="field uppercase" value={form.code} maxLength={30}
                onChange={(e) => set("code", e.target.value.toUpperCase().replace(/\s+/g, ""))} placeholder="WELCOME10"
                disabled={!!editing && editing.used > 0} />
              {editing && editing.used > 0 && <p className="mt-1 text-xs text-earth/75">Used on orders, so the code is locked.</p>}
            </div>
            <div>
              <label htmlFor="c-desc" className="mb-1.5 block text-sm font-semibold">Note (optional)</label>
              <input id="c-desc" className="field" value={form.description} maxLength={200}
                onChange={(e) => set("description", e.target.value)} placeholder="Diwali offer" />
            </div>
            <div>
              <label htmlFor="c-type" className="mb-1.5 block text-sm font-semibold">Discount type</label>
              <select id="c-type" className="field cursor-pointer" value={form.type}
                onChange={(e) => set("type", e.target.value as FormState["type"])}>
                <option value="percent">Percentage off (%)</option>
                <option value="flat">Fixed amount off (₹)</option>
              </select>
            </div>
            <div>
              <label htmlFor="c-value" className="mb-1.5 block text-sm font-semibold">
                {form.type === "percent" ? "Percent off" : "Rupees off"}
              </label>
              <input id="c-value" type="number" min={1} max={form.type === "percent" ? 90 : undefined} inputMode="numeric"
                className="field" value={form.value} onChange={(e) => set("value", e.target.value)}
                placeholder={form.type === "percent" ? "10" : "100"} />
            </div>
            <div>
              <label htmlFor="c-min" className="mb-1.5 block text-sm font-semibold">Minimum order (₹, optional)</label>
              <input id="c-min" type="number" min={0} inputMode="numeric" className="field" value={form.minOrder}
                onChange={(e) => set("minOrder", e.target.value)} placeholder="Any amount" />
            </div>
            {form.type === "percent" && (
              <div>
                <label htmlFor="c-max" className="mb-1.5 block text-sm font-semibold">Maximum discount (₹, optional)</label>
                <input id="c-max" type="number" min={1} inputMode="numeric" className="field" value={form.maxDiscount}
                  onChange={(e) => set("maxDiscount", e.target.value)} placeholder="No limit" />
              </div>
            )}
            <div>
              <label htmlFor="c-start" className="mb-1.5 block text-sm font-semibold">Starts (optional)</label>
              <input id="c-start" type="date" className="field" value={form.startsOn} onChange={(e) => set("startsOn", e.target.value)} />
            </div>
            <div>
              <label htmlFor="c-end" className="mb-1.5 block text-sm font-semibold">Ends (optional)</label>
              <input id="c-end" type="date" className="field" value={form.endsOn} onChange={(e) => set("endsOn", e.target.value)} />
            </div>
            <div>
              <label htmlFor="c-limit" className="mb-1.5 block text-sm font-semibold">Total uses (optional)</label>
              <input id="c-limit" type="number" min={1} inputMode="numeric" className="field" value={form.usageLimit}
                onChange={(e) => set("usageLimit", e.target.value)} placeholder="Unlimited" />
            </div>
          </div>
          <div className="mt-5 space-y-2.5 border-t border-sand pt-5 text-sm">
            <label className="flex cursor-pointer items-center gap-2.5">
              <input type="checkbox" checked={form.oncePerCustomer} onChange={(e) => set("oncePerCustomer", e.target.checked)}
                className="h-4 w-4 accent-moss" />
              Each customer can use it only once
            </label>
            <label className="flex cursor-pointer items-center gap-2.5">
              <input type="checkbox" checked={form.active} onChange={(e) => set("active", e.target.checked)}
                className="h-4 w-4 accent-moss" />
              Switched on
            </label>
          </div>
          <div className="mt-6 flex gap-3">
            <button onClick={save} disabled={saving} className="btn btn-primary disabled:opacity-60">
              {saving ? "Saving…" : editing ? "Save changes" : "Create coupon"}
            </button>
            <button onClick={() => setShowForm(false)} className="btn btn-outline">Cancel</button>
          </div>
        </div>
      )}

      {coupons === null ? (
        <div className="mt-8 space-y-3">{[0, 1].map((i) => <div key={i} className="skeleton h-16" />)}</div>
      ) : coupons.length === 0 ? (
        !showForm && (
          <p className="mt-8 rounded-2xl border border-sand bg-almond-light p-10 text-earth">
            No coupons yet. Create one to offer a discount at checkout.
          </p>
        )
      ) : (
        <div className="mt-8 overflow-x-auto rounded-2xl border border-sand bg-almond-light">
          <table className="w-full min-w-[46rem] text-sm">
            <thead>
              <tr className="border-b border-sand text-left text-xs uppercase tracking-wider text-earth">
                <th className="px-5 py-3.5 font-semibold">Code</th>
                <th className="px-5 py-3.5 font-semibold">Discount</th>
                <th className="px-5 py-3.5 font-semibold">Dates</th>
                <th className="px-5 py-3.5 font-semibold">Used</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-sand/60">
              {coupons.map((c) => {
                const st = status(c);
                return (
                  <tr key={c._id} className="hover:bg-almond">
                    <td className="px-5 py-3.5">
                      <span className="font-bold tracking-wide">{c.code}</span>
                      {c.description && <span className="block text-xs text-earth">{c.description}</span>}
                    </td>
                    <td className="px-5 py-3.5">
                      {summary(c)}
                      {c.oncePerCustomer && <span className="block text-xs text-earth">once per customer</span>}
                    </td>
                    <td className="px-5 py-3.5 text-earth">
                      {c.startsAt || c.expiresAt
                        ? `${c.startsAt ? dayLabel(c.startsAt) : "Now"} – ${c.expiresAt ? dayLabel(c.expiresAt) : "no end"}`
                        : "Always"}
                    </td>
                    <td className="px-5 py-3.5">{c.used}{c.usageLimit != null && ` / ${c.usageLimit}`}</td>
                    <td className="px-5 py-3.5">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${st.tone}`}>{st.label}</span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right text-xs font-semibold">
                      <button onClick={() => openEdit(c)} className="text-moss-deep hover:underline">Edit</button>
                      <button onClick={() => toggleActive(c)} className="ml-4 text-moss-deep hover:underline">
                        {c.active ? "Switch off" : "Switch on"}
                      </button>
                      {c.used === 0 && (
                        <button onClick={() => remove(c)} className="ml-4 text-[#a3542a] hover:underline">Delete</button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
