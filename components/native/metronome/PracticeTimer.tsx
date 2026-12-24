"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * The practice timer on /metronome-timer/: a real countdown that runs with
 * the metronome below it. With "Sync with the metronome" on (the default),
 * pressing Start on the metronome starts the countdown, stopping the click
 * pauses it, and when the countdown reaches zero it asks the click to stop
 * and chimes once. The timer also works on its own with its own buttons.
 */

const PRESET_MINUTES = [1, 2, 5, 10, 15, 25];

function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.ceil(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

export default function PracticeTimer({ initialBpm = 80 }: { initialBpm?: number }) {
  const [minutes, setMinutes] = useState(5);
  const [customText, setCustomText] = useState("");
  const [remaining, setRemaining] = useState(5 * 60);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [sync, setSync] = useState(true);
  const [bpm, setBpm] = useState(initialBpm);
  const endAtRef = useRef<number | null>(null);
  const remainingRef = useRef(remaining);
  remainingRef.current = remaining;
  const syncRef = useRef(sync);
  syncRef.current = sync;
  const finishedRef = useRef(finished);
  finishedRef.current = finished;

  const totalSeconds = minutes * 60;

  const chime = useCallback(() => {
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      const ctx = new AudioCtor();
      [880, 1174.66].forEach((freq, index) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, ctx.currentTime + index * 0.22);
        gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + index * 0.22 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + index * 0.22 + 0.6);
        osc.connect(gain).connect(ctx.destination);
        osc.start(ctx.currentTime + index * 0.22);
        osc.stop(ctx.currentTime + index * 0.22 + 0.65);
      });
    } catch {
      /* The visual "Time's up" still shows if audio is unavailable. */
    }
  }, []);

  const finish = useCallback(() => {
    setRemaining(0);
    setRunning(false);
    setFinished(true);
    endAtRef.current = null;
    chime();
    if (syncRef.current) {
      window.dispatchEvent(new CustomEvent("metronome:stop-request"));
    }
  }, [chime]);

  const startTimer = useCallback(() => {
    if (finishedRef.current || remainingRef.current <= 0) {
      setRemaining(totalSeconds);
      remainingRef.current = totalSeconds;
      setFinished(false);
      endAtRef.current = Date.now() + totalSeconds * 1000;
    } else {
      endAtRef.current = Date.now() + remainingRef.current * 1000;
    }
    setRunning(true);
  }, [totalSeconds]);

  const pauseTimer = useCallback(() => {
    if (endAtRef.current !== null) {
      const left = Math.max(0, (endAtRef.current - Date.now()) / 1000);
      setRemaining(left);
      remainingRef.current = left;
    }
    endAtRef.current = null;
    setRunning(false);
  }, []);

  const resetTimer = useCallback(() => {
    endAtRef.current = null;
    setRunning(false);
    setFinished(false);
    setRemaining(totalSeconds);
    remainingRef.current = totalSeconds;
  }, [totalSeconds]);

  /* The countdown itself: wall-clock based, so a backgrounded tab does not
     stretch the session. */
  useEffect(() => {
    if (!running) return;
    const tick = () => {
      if (endAtRef.current === null) return;
      const left = (endAtRef.current - Date.now()) / 1000;
      if (left <= 0) {
        finish();
        return;
      }
      setRemaining(left);
      remainingRef.current = left;
    };
    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [running, finish]);

  /* Follow the metronome when sync is on; track its tempo for the beat
     count either way. */
  useEffect(() => {
    const onRunning = (event: Event) => {
      const detail = (event as CustomEvent<boolean>).detail;
      if (!syncRef.current) return;
      if (detail) startTimer();
      else pauseTimer();
    };
    const onBpm = (event: Event) => {
      const detail = (event as CustomEvent<number>).detail;
      if (Number.isFinite(detail) && detail > 0) setBpm(detail);
    };
    window.addEventListener("metronome:running", onRunning);
    window.addEventListener("metronome:bpm", onBpm);
    return () => {
      window.removeEventListener("metronome:running", onRunning);
      window.removeEventListener("metronome:bpm", onBpm);
    };
  }, [startTimer, pauseTimer]);

  const chooseMinutes = (value: number) => {
    const clamped = Math.min(180, Math.max(1, Math.round(value)));
    setMinutes(clamped);
    setFinished(false);
    setRunning(false);
    endAtRef.current = null;
    setRemaining(clamped * 60);
    remainingRef.current = clamped * 60;
  };

  const progress = totalSeconds > 0 ? Math.min(1, Math.max(0, 1 - remaining / totalSeconds)) : 0;
  const totalBeats = Math.round(minutes * bpm);

  return (
    <div
      className="instrument"
      id="practice-timer"
      data-practice-timer
      data-timer-state={finished ? "finished" : running ? "running" : "idle"}
      style={{ marginBottom: "var(--space-4)", padding: "var(--space-4) var(--space-5)" }}
    >
      <section aria-label="Practice timer">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "var(--space-3) var(--space-5)",
            alignItems: "center",
          }}
        >
          <div style={{ minWidth: 170 }}>
            <p className="field__label" style={{ margin: 0 }}>
              Practice timer
            </p>
            <p
              data-timer-clock
              aria-live="polite"
              style={{
                fontFamily: "var(--font-display)",
                fontSize: "clamp(2.2rem, 6vw, 3rem)",
                fontWeight: 700,
                lineHeight: 1.05,
                margin: "2px 0 var(--space-2)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {formatClock(remaining)}
            </p>
            <div
              role="progressbar"
              aria-label="Practice time elapsed"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress * 100)}
              style={{
                height: 8,
                borderRadius: 999,
                background: "var(--sunken)",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: `${progress * 100}%`,
                  background: "var(--accent)",
                  transition: "width 200ms linear",
                }}
              />
            </div>
          </div>
          <div style={{ flex: "1 1 340px" }}>
            <div
              role="group"
              aria-label="Timer length in minutes"
              style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-2)", marginBottom: "var(--space-2)" }}
            >
              {PRESET_MINUTES.map((value) => (
                <button
                  key={value}
                  type="button"
                  className={value === minutes ? "btn btn--primary" : "btn btn--quiet"}
                  aria-pressed={value === minutes}
                  onClick={() => chooseMinutes(value)}
                >
                  {value} min
                </button>
              ))}
              <label style={{ display: "inline-flex", alignItems: "center", gap: "var(--space-2)" }}>
                <span className="field__label">Custom</span>
                <input
                  className="numfield"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={180}
                  placeholder="min"
                  value={customText}
                  style={{ width: 76 }}
                  onChange={(event) => {
                    setCustomText(event.target.value);
                    const value = Number(event.target.value);
                    if (Number.isFinite(value) && value >= 1) chooseMinutes(value);
                  }}
                />
              </label>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-2)", alignItems: "center" }}>
              {running ? (
                <button type="button" className="btn btn--primary" onClick={pauseTimer}>
                  Pause timer
                </button>
              ) : (
                <button type="button" className="btn btn--primary" onClick={startTimer}>
                  {finished || remaining < totalSeconds ? "Restart timer" : "Start timer"}
                </button>
              )}
              <button type="button" className="btn btn--quiet" onClick={resetTimer}>
                Reset
              </button>
              <label style={{ display: "inline-flex", alignItems: "center", gap: "var(--space-2)" }}>
                <input
                  type="checkbox"
                  checked={sync}
                  onChange={(event) => setSync(event.target.checked)}
                />
                <span>Sync with the metronome</span>
              </label>
            </div>
            <p className="field__hint" style={{ margin: "var(--space-2) 0 0" }}>
              {finished
                ? "Time's up — the click has stopped. Pick a length and start again."
                : `${minutes} minute${minutes === 1 ? "" : "s"} at ${bpm} BPM is about ${totalBeats.toLocaleString("en-US")} beats. With sync on, starting the metronome starts this countdown and the click stops when time runs out.`}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
