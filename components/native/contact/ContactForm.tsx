"use client";

import { useState } from "react";

export default function ContactForm({ label }: { label: string }) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setStatus("Sending your message…");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: String(data.get("email") ?? ""),
          message: String(data.get("message") ?? ""),
        }),
      });
      if (response.ok) {
        form.reset();
        setStatus("Your message is stored. We read every note and answer in the order they arrive.");
      } else {
        setStatus("That did not go through. Please write to the address on this page instead.");
      }
    } catch {
      setStatus("That did not go through. Please write to the address on this page instead.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="form" data-shipsite-contact onSubmit={onSubmit}>
      <div className="field">
        <label className="field__label" htmlFor="contact-email">
          Your email
        </label>
        <input
          id="contact-email"
          className="numfield"
          type="email"
          name="email"
          required
          placeholder="you@example.com"
        />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="contact-message">
          {label}
        </label>
        <textarea id="contact-message" className="numfield" name="message" rows={6} required />
      </div>
      <button type="submit" className="btn btn--primary" aria-disabled={busy}>
        {busy ? "Sending…" : "Send the message"}
      </button>
      <p className="form__status" data-shipsite-status role="status" aria-live="polite">
        {status}
      </p>
    </form>
  );
}
