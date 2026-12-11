"use client";

import { useEffect, useState } from "react";
import accuracy from "../../content/accuracy.json";

const STORAGE_KEY = "metronome.practice-days.v1";

type DayRecord = { day: string; sessions: number };

function todayKey(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function readRecord(): DayRecord {
  const fallback: DayRecord = { day: todayKey(), sessions: 0 };
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as DayRecord | null;
    if (!parsed || typeof parsed.sessions !== "number") return fallback;
    return parsed.day === todayKey() ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeRecord(record: DayRecord): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  } catch {
    /* Storage is unavailable (private mode): the count is simply not shown. */
  }
}

/** Records one practice session started today. */
export function recordPracticeSession(): number {
  const current = readRecord();
  const next: DayRecord = { day: todayKey(), sessions: current.sessions + 1 };
  writeRecord(next);
  window.dispatchEvent(new CustomEvent("metronome:practice-session"));
  return next.sessions;
}

const SESSIONS_TEXT = "Practice sessions started today: {n}";
const SESSIONS_WEEK_TEXT = "Practice sessions started in the last 7 days: {n}";
/* The figures come from the site's own measurement file, so the date and the
   numbers on the page are the ones the last run of checks/measure-accuracy.mjs
   wrote — never a hand-typed claim. */
const ACCURACY_TEXT = `Timing checked on ${accuracy.checkedOn}: across ${accuracy.beats} beats at ${accuracy.bpm} BPM the click landed within ${accuracy.maxDeviationMs.toFixed(1)} ms of its scheduled beat (mean ${accuracy.meanMs.toFixed(1)} ms per beat).`;

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

/**
 * The site's own proof, shown on the home first screen: how many practice
 * sessions have been started today across all visitors (fetched from the
 * Worker, with a per-device fallback when the API is unreachable), and the
 * dated timing measurement. The count is sent to the Worker on each start.
 */
export default function SocialProof() {
  const [sessions, setSessions] = useState<number>(() => readRecord().sessions);
  const [week, setWeek] = useState<number | null>(null);

  useEffect(() => {
    const refresh = () => setSessions(readRecord().sessions);
    refresh();

    const onSession = () => {
      refresh();
      /* Tell the Worker about this session so the site-wide count rises. */
      fetch("/api/practice", { method: "POST" }).catch(() => {});
    };
    window.addEventListener("metronome:practice-session", onSession);

    /* Fetch the site-wide count from the Worker. */
    fetch("/api/practice-count?days=7")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.count === "number" && data.count > 0) {
          setSessions(data.count);
        }
        /* The real, site-wide results count of the last seven days. */
        if (data && typeof data.week === "number") {
          setWeek(data.week);
        }
      })
      .catch(() => {});

    return () => {
      window.removeEventListener("metronome:practice-session", onSession);
    };
  }, []);

  return (
    <div className="proof" data-social-proof>
      <p className="proof__count" data-practice-sessions suppressHydrationWarning>
        {fill(SESSIONS_TEXT, { n: sessions })}
      </p>
      {week !== null ? (
        <p className="proof__count proof__count--week" data-practice-week suppressHydrationWarning>
          {fill(SESSIONS_WEEK_TEXT, { n: week })}
        </p>
      ) : null}
      <p className="proof__accuracy" data-accuracy-checked>
        {ACCURACY_TEXT}
      </p>
    </div>
  );
}
