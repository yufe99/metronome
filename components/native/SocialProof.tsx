"use client";

import { useEffect, useState } from "react";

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

/** Records one practice session started on this device today. */
export function recordPracticeSession(): number {
  const current = readRecord();
  const next: DayRecord = { day: todayKey(), sessions: current.sessions + 1 };
  writeRecord(next);
  window.dispatchEvent(new CustomEvent("metronome:practice-session"));
  return next.sessions;
}

const SESSIONS_TEXT = "Practice sessions started today on this device: {n}";
const ACCURACY_TEXT =
  "Timing checked on 26 November 2026. Those figures describe that day's measurement; Calibration measures the same delay on your own device.";

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

/**
 * The site's own proof, shown on the home first screen: how many practice
 * sessions this device has started today, and the date the timing was checked.
 * Nothing leaves the browser — the count is read from local storage.
 */
export default function SocialProof() {
  const [sessions, setSessions] = useState<number | null>(null);

  useEffect(() => {
    const refresh = () => setSessions(readRecord().sessions);
    refresh();

    const status = document.querySelector(".transport__state");
    let running = false;
    const observer = new MutationObserver(() => {
      const text = status?.textContent ?? "";
      const isRunning = /running|playing|clicking/i.test(text) && !/starting|ready/i.test(text);
      if (isRunning && !running) recordPracticeSession();
      running = isRunning;
    });
    if (status) {
      observer.observe(status, { childList: true, subtree: true, characterData: true });
    }
    const onSession = () => refresh();
    window.addEventListener("metronome:practice-session", onSession);
    return () => {
      observer.disconnect();
      window.removeEventListener("metronome:practice-session", onSession);
    };
  }, []);

  return (
    <div className="proof" data-social-proof>
      <p className="proof__count" data-practice-sessions>
        {fill(SESSIONS_TEXT, { n: sessions === null ? "—" : sessions })}
      </p>
      <p className="proof__accuracy" data-accuracy-checked>
        {ACCURACY_TEXT}
      </p>
    </div>
  );
}
