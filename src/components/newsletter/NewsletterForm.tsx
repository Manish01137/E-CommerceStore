"use client";

import { useState } from "react";

export default function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState(""); // spam trap, hidden from people
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address");
      return;
    }
    setState("busy");
    setError("");
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), company }),
      });
      if (res.ok) {
        setState("done");
        return;
      }
      const d = await res.json().catch(() => null);
      setError(d?.error ?? "Something went wrong. Please try again.");
    } catch {
      setError("Something went wrong. Please try again.");
    }
    setState("idle");
  };

  if (state === "done") {
    return (
      <p className="rounded-full border border-almond-light/25 px-5 py-3 text-sm text-almond-light/90" role="status">
        Thank you, you&apos;re on the list.
      </p>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="w-full max-w-md">
      <div className="flex gap-2">
        <label htmlFor="newsletter-email" className="sr-only">Email address</label>
        <input
          id="newsletter-email"
          type="email"
          value={email}
          onChange={(e) => { setEmail(e.target.value); setError(""); }}
          placeholder="Your email address"
          autoComplete="email"
          className="min-w-0 flex-1 rounded-full border border-almond-light/25 bg-transparent px-5 py-2.5 text-sm text-almond-light placeholder:text-almond-light/55 focus:border-almond-light/60 focus:outline-none"
        />
        <input
          type="text"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          className="absolute -left-[9999px] h-0 w-0 opacity-0"
        />
        <button
          type="submit"
          disabled={state === "busy"}
          className="shrink-0 rounded-full bg-almond-light px-5 py-2.5 text-sm font-semibold text-earth-deep transition-colors hover:bg-sand-light disabled:opacity-60"
        >
          {state === "busy" ? "…" : "Subscribe"}
        </button>
      </div>
      {error && <p className="mt-2 pl-5 text-xs text-sand-light" role="alert">{error}</p>}
    </form>
  );
}
