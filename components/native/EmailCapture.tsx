"use client";

import { useState } from "react";

/**
 * Email capture under the tool (the result area): practice tips and
 * new-feature notes. Posts to /api/subscribe, which stores the address in
 * the site's own D1 database — no third-party list service, and the form
 * says so. A failed save is reported as a failure, never as success.
 */
export default function EmailCapture() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (state === "sending" || state === "done") return;
    setState("sending");
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), source: "home" }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setState("done");
    } catch {
      setState("error");
    }
  }

  return (
    <section className="email-capture" aria-label="Practice tips by email">
      <h2 className="email-capture__title">Practice tips, by email</h2>
      <p className="email-capture__text">
        One short email when a new practice feature ships, plus the occasional
        tempo drill. No spam, and your address is stored only on this site —
        see the <a href="/privacy/">privacy policy</a>. Unsubscribe any time by
        replying.
      </p>
      {state === "done" ? (
        <p className="email-capture__status" role="status">
          You are on the list. Welcome aboard.
        </p>
      ) : (
        <form className="email-capture__form" onSubmit={submit}>
          <label className="email-capture__label" htmlFor="capture-email">
            Email address
          </label>
          <input
            id="capture-email"
            className="email-capture__input"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <button
            className="btn btn--primary email-capture__button"
            type="submit"
            disabled={state === "sending"}
          >
            {state === "sending" ? "Saving…" : "Send me practice tips"}
          </button>
        </form>
      )}
      {state === "error" ? (
        <p className="email-capture__status email-capture__status--error" role="status">
          That did not save. Check the address and try again, or write to{" "}
          <a href="mailto:hello@metronomeonline.biz">hello@metronomeonline.biz</a>.
        </p>
      ) : null}
    </section>
  );
}
