"use client";

import { useEffect, useState } from "react";

// A light, non-blocking prompt shown once the free tool has produced a
// result. It never interrupts the tool and never locks a feature: the
// metronome keeps working exactly as before. It only offers the visitor a
// place on the waitlist for the paid practice tools.
export default function WaitlistPrompt({
  title,
  body,
  cta,
  href,
}: {
  title: string;
  body: string;
  cta: string;
  href: string;
}) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const onResult = () => setShown(true);
    window.addEventListener("metronome:result", onResult);
    return () => window.removeEventListener("metronome:result", onResult);
  }, []);

  if (!shown) return null;

  return (
    <aside
      aria-labelledby="waitlist-prompt-title"
      style={{
        border: "1px solid #d9d9d2",
        background: "#ffffff",
        borderRadius: "4px",
        padding: "16px 20px",
        display: "flex",
        gap: "16px",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
      }}
    >
      <div style={{ maxWidth: "52ch" }}>
        <h2
          id="waitlist-prompt-title"
          style={{ margin: "0 0 6px", fontSize: "1rem", lineHeight: 1.3, fontWeight: 600 }}
        >
          {title}
        </h2>
        <p style={{ margin: 0, fontSize: "0.95rem", lineHeight: 1.5 }}>{body}</p>
      </div>
      <a
        href={href}
        style={{
          display: "inline-block",
          minHeight: "40px",
          lineHeight: "40px",
          padding: "0 18px",
          border: "1px solid #b3122b",
          borderRadius: "4px",
          color: "#b3122b",
          textDecoration: "none",
          fontWeight: 600,
          whiteSpace: "nowrap",
        }}
      >
        {cta}
      </a>
    </aside>
  );
}
