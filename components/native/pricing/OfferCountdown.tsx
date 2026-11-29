"use client";

import { useEffect, useState } from "react";

/**
 * The countdown to the one date the new-customer offer ends on. The date is
 * an ISO instant the server holds, so every session counts down to the same
 * moment, and once it has passed the line says the offer is over rather than
 * counting further.
 */
export default function OfferCountdown({ deadline }: { deadline: string }) {
  const [left, setLeft] = useState<{ days: number; hours: number; minutes: number } | null>(
    null
  );

  useEffect(() => {
    const tick = () => {
      const ms = new Date(deadline).getTime() - Date.now();
      if (ms <= 0) {
        setLeft({ days: 0, hours: 0, minutes: 0 });
        return;
      }
      setLeft({
        days: Math.floor(ms / 86400000),
        hours: Math.floor(ms / 3600000) % 24,
        minutes: Math.floor(ms / 60000) % 60,
      });
    };
    tick();
    const id = window.setInterval(tick, 30000);
    return () => window.clearInterval(id);
  }, [deadline]);

  const ended = left !== null && left.days === 0 && left.hours === 0 && left.minutes === 0;

  return (
    <p className="plan__countdown" data-shipsite-deadline={deadline}>
      {left === null
        ? "ends 31 March 2027"
        : ended
          ? "the $1.99 first month has ended"
          : `${left.days} days, ${left.hours} hours and ${left.minutes} minutes left`}
    </p>
  );
}
