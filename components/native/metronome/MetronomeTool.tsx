"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { UiStrings } from "../../../lib/ui-strings";
import { recordPracticeSession } from "../SocialProof";
import { track } from "../../../lib/shipsite-events";

/** 直接进入/从内容页进入: an internal referrer means the visitor arrived from
 *  one of the site's own pages; an empty or foreign one means direct entry. */
function visitEntry(): "direct" | "content" {
  const referrer = typeof document !== "undefined" ? document.referrer : "";
  if (!referrer) return "direct";
  try {
    return new URL(referrer, window.location.href).origin === window.location.origin
      ? "content"
      : "direct";
  } catch {
    return "direct";
  }
}

type BeatState = "accent" | "normal" | "soft" | "silent";
type Subdivision = "none" | "eighth" | "triplet" | "sixteenth" | "swing";
/** Lifecycle every capability section publishes on its own element. */
type CapabilityPhase = "idle" | "working" | "success";

interface Setup {
  bpm: number;
  beatsPerBar: number;
  denominator: number;
  grouping: string;
  beatStates: BeatState[];
  subdivision: Subdivision;
  swingPercent: number;
  toneEveryBars: number;
  tone: number;
  volume: number;
  muted: boolean;
  silentLamps: boolean;
  latencyMs: number;
  /** Offset measured by tapping along with the click, in ms. */
  measuredOffsetMs: number | null;
}

const BPM_MIN = 10;
const BPM_MAX = 1000;
const DEFAULT_BPM = 120;

const METER_PRESETS: { label: string; beats: number; denominator: number; grouping: string }[] = [
  { label: "2/4", beats: 2, denominator: 4, grouping: "" },
  { label: "3/4", beats: 3, denominator: 4, grouping: "" },
  { label: "4/4", beats: 4, denominator: 4, grouping: "" },
  { label: "5/4", beats: 5, denominator: 4, grouping: "" },
  { label: "6/8", beats: 6, denominator: 8, grouping: "2+2+2" },
  { label: "7/8", beats: 7, denominator: 8, grouping: "2+2+3" },
  { label: "9/8", beats: 9, denominator: 8, grouping: "3+3+3" },
  { label: "12/8", beats: 12, denominator: 8, grouping: "3+3+3+3" },
  { label: "5/8", beats: 5, denominator: 8, grouping: "2+3" },
  { label: "7/16", beats: 7, denominator: 16, grouping: "2+2+3" },
  { label: "2/2", beats: 2, denominator: 2, grouping: "" },
  { label: "4/2", beats: 4, denominator: 2, grouping: "" },
];

const TEMPO_MARKS: { name: string; min: number; max: number }[] = [
  { name: "Largo", min: 10, max: 59 },
  { name: "Adagio", min: 60, max: 75 },
  { name: "Andante", min: 76, max: 107 },
  { name: "Moderato", min: 108, max: 119 },
  { name: "Allegro", min: 120, max: 167 },
  { name: "Presto", min: 168, max: 199 },
  { name: "Prestissimo", min: 200, max: 1000 },
];

const TEMPO_PRESETS: { name: string; bpm: number }[] = [
  { name: "Largo", bpm: 60 },
  { name: "Adagio", bpm: 72 },
  { name: "Andante", bpm: 90 },
  { name: "Moderato", bpm: 112 },
  { name: "Allegro", bpm: 132 },
  { name: "Presto", bpm: 184 },
];

const TIMBRES: { wave: OscillatorType; freq: number; decay: number }[] = [
  { wave: "square", freq: 1180, decay: 0.06 },
  { wave: "square", freq: 820, decay: 0.12 },
  { wave: "triangle", freq: 2400, decay: 0.045 },
  { wave: "sine", freq: 1760, decay: 0.05 },
  { wave: "sine", freq: 660, decay: 0.18 },
  { wave: "square", freq: 1980, decay: 0.09 },
];

const BEAT_STATES: BeatState[] = ["accent", "normal", "soft", "silent"];

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    key in values ? String(values[key]) : match,
  );
}

function clampBpm(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_BPM;
  return Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(value)));
}

function tempoMarking(bpm: number): string {
  const mark = TEMPO_MARKS.find((entry) => bpm >= entry.min && bpm <= entry.max);
  return mark ? mark.name : "Allegro";
}

function formatSignature(beats: number, denominator: number): string {
  return `${beats}/${denominator}`;
}

function parseSignature(text: string): { beats: number; denominator: number } | null {
  const match = /^(\d{1,2})\s*\/\s*(\d{1,2})$/.exec(text.trim());
  if (!match) return null;
  const beats = Number(match[1]);
  const denominator = Number(match[2]);
  if (!Number.isFinite(beats) || !Number.isFinite(denominator)) return null;
  if (beats < 1 || beats > 16) return null;
  if (![2, 4, 8, 16].includes(denominator)) return null;
  return { beats, denominator };
}

/** A page-level starting setup (piano / guitar / timer pages). Anything the
 *  preset leaves out keeps the home-page default; a shared link's URL
 *  parameters still win over the preset. */
export interface MetronomePreset {
  bpm?: number;
  beatsPerBar?: number;
  denominator?: number;
  subdivision?: Subdivision;
  beatStates?: BeatState[];
  /** Visual mode (/visual-metronome/): silent lights on, click muted and
   *  beat lamps enlarged, so the flashing lamps carry the tempo. */
  visual?: boolean;
  muted?: boolean;
}

function defaultSetup(preset?: MetronomePreset): Setup {
  const beatsPerBar = preset?.beatsPerBar ?? 4;
  const beatStates: BeatState[] = [];
  for (let index = 0; index < beatsPerBar; index += 1) {
    beatStates.push(preset?.beatStates?.[index] ?? (index === 0 ? "accent" : "normal"));
  }
  return {
    bpm: preset?.bpm ? clampBpm(preset.bpm) : DEFAULT_BPM,
    beatsPerBar,
    denominator: preset?.denominator ?? 4,
    grouping: "",
    beatStates,
    subdivision: preset?.subdivision ?? "none",
    swingPercent: 50,
    toneEveryBars: 4,
    tone: 0,
    volume: 0.8,
    muted: preset?.muted ?? false,
    silentLamps: preset?.visual ?? false,
    latencyMs: 0,
    measuredOffsetMs: null,
  };
}

function subdivisionOffsets(subdivision: Subdivision, swingPercent: number): number[] {
  switch (subdivision) {
    case "eighth":
      return [0, 0.5];
    case "triplet":
      return [0, 1 / 3, 2 / 3];
    case "sixteenth":
      return [0, 0.25, 0.5, 0.75];
    case "swing": {
      const ratio = Math.min(0.75, Math.max(0.5, swingPercent / 100));
      return [0, ratio];
    }
    default:
      return [0];
  }
}

function subdivisionClicks(subdivision: Subdivision): number {
  switch (subdivision) {
    case "eighth":
    case "swing":
      return 2;
    case "triplet":
      return 3;
    case "sixteenth":
      return 4;
    default:
      return 1;
  }
}

export default function MetronomeTool({
  ui,
  tapFocus = false,
  preset,
}: {
  ui: UiStrings;
  tapFocus?: boolean;
  preset?: MetronomePreset;
}) {
  const presetRef = useRef(preset);
  const [setup, setSetup] = useState<Setup>(() => defaultSetup(preset));
  const [bpmText, setBpmText] = useState(() => String(defaultSetup(preset).bpm));
  const [signatureText, setSignatureText] = useState(
    () => `${defaultSetup(preset).beatsPerBar}/${defaultSetup(preset).denominator}`,
  );
  const [beatsText, setBeatsText] = useState(() => String(defaultSetup(preset).beatsPerBar));
  const [denominator, setDenominator] = useState(() => defaultSetup(preset).denominator);
  const [groupingText, setGroupingText] = useState("");
  const [running, setRunning] = useState(false);
  const [position, setPosition] = useState({ bar: 1, beat: 1 });
  const [tapCount, setTapCount] = useState(0);
  const [tapSpread, setTapSpread] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const [bpmError, setBpmError] = useState<string | null>(null);
  /* The tempo the click runs at when the field was left empty. */
  const [starting, setStarting] = useState(false);
  const bpmInputRef = useRef<HTMLInputElement | null>(null);
  const [docked, setDocked] = useState(false);
  /* Enlarged beat lamps for the visual page; stays on even if the visitor
     unticks Silent lights to bring the click back. */
  const [visualMode] = useState(preset?.visual ?? false);
  const [soundState, setSoundState] = useState<"on" | "off" | "blocked">("off");
  const [toolState, setToolState] = useState<"idle" | "working" | "success" | "error">("idle");
  const [audioError, setAudioError] = useState<string | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [fullScreen, setFullScreen] = useState(false);
  const [calibrationTaps, setCalibrationTaps] = useState(0);

  const setupRef = useRef(setup);
  setupRef.current = setup;
  const cardRef = useRef<HTMLDivElement | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const masterRef = useRef<GainNode | null>(null);
  const timerRef = useRef<number | null>(null);
  const nextBeatTimeRef = useRef(0);
  const positionRef = useRef({ bar: 1, beat: 1 });
  const tapTimesRef = useRef<number[]>([]);
  const clickTimesRef = useRef<number[]>([]);
  const [capPhases, setCapPhases] = useState<Record<string, CapabilityPhase>>({});
  const capTimersRef = useRef<Record<string, number>>({});
  /* The measurement section's events, wired at the moment each one happens
     (never on page load): the first bar, the first audible click, and the
     session's running seconds. */
  const firstClickDoneRef = useRef(false);
  const runningSinceRef = useRef<number | null>(null);

  const markCapability = useCallback((name: string) => {
    setCapPhases((previous) => ({ ...previous, [name]: "working" }));
    const existing = capTimersRef.current[name];
    if (existing !== undefined) window.clearTimeout(existing);
    capTimersRef.current[name] = window.setTimeout(() => {
      setCapPhases((previous) => ({ ...previous, [name]: "success" }));
    }, 180);
  }, []);

  const settleCapability = useCallback((name: string) => {
    setCapPhases((previous) =>
      previous[name] === "success" ? previous : { ...previous, [name]: "success" },
    );
  }, []);

  const capabilityPhase = useCallback(
    (name: string): CapabilityPhase => capPhases[name] ?? "idle",
    [capPhases],
  );

  /* Each capability section publishes its own lifecycle on its own element:
     idle until the visitor works it, working while it runs, success the
     moment its own marked output shows the result. */
  useEffect(() => {
    const root = cardRef.current;
    if (!root) return;
    const onEvent = (event: Event) => {
      const target = event.target as HTMLElement | null;
      if (!target || typeof target.closest !== "function") return;
      const section = target.closest("[data-capability]");
      if (!section) return;
      const name = section.getAttribute("data-capability");
      if (!name || name === "metronome-tempo") return;
      markCapability(name);
    };
    const types = ["change", "input", "click"];
    types.forEach((type) => root.addEventListener(type, onEvent, true));
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        const target = record.target as HTMLElement | null;
        if (!target || typeof target.closest !== "function") continue;
        const section = target.closest("[data-capability]");
        if (!section) continue;
        const name = section.getAttribute("data-capability");
        if (!name || name === "metronome-tempo") continue;
        settleCapability(name);
      }
    });
    observer.observe(root, { subtree: true, childList: true, characterData: true });
    return () => {
      types.forEach((type) => root.removeEventListener(type, onEvent, true));
      observer.disconnect();
      Object.values(capTimersRef.current).forEach((timer) => window.clearTimeout(timer));
    };
  }, [markCapability, settleCapability]);

  /* ------------------------------------------------------------------ tempo */

  const setBpm = useCallback((value: number, silent = false) => {
    const clamped = clampBpm(value);
    setBpmText(String(clamped));
    setSetup((previous) => ({ ...previous, bpm: clamped }));
    /* The page that hosts the tool can follow the tempo the visitor lands on,
       so its "open the metronome at this tempo" link carries the number. */
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("metronome:bpm", { detail: clamped }));
    }
    if (!silent) {
      if (Number.isFinite(value) && value > BPM_MAX) {
        setWarning(
          fill(ui["tool.outOfRange"] ?? "BPM above {max} is out of range, so {max} is used.", {
            max: BPM_MAX,
          }),
        );
      } else if (Number.isFinite(value) && value < BPM_MIN) {
        setWarning(
          fill(ui["tool.underRange"] ?? "BPM below {min} is out of range, so {min} is used.", {
            min: BPM_MIN,
          }),
        );
      } else {
        setWarning(null);
      }
    }
  }, [ui]);

  const nudge = useCallback(
    (delta: number) => {
      setBpm(setupRef.current.bpm + delta);
    },
    [setBpm],
  );

  /* ------------------------------------------------------------------ meter */

  const applySignature = useCallback(
    (beats: number, den: number, grouping: string) => {
      const nextStates: BeatState[] = [];
      for (let index = 0; index < beats; index += 1) {
        nextStates.push(setupRef.current.beatStates[index] ?? "normal");
      }
      /* A grouping such as 2+2+3 carries its own accents: the first beat of
         every group is the accent, so 7/8 in 2+2+3 accents beats 1, 3 and 5
         and the uneven feel of the metre is audible, not just written. */
      const groupSizes = grouping
        .split("+")
        .map((part) => Number.parseInt(part.trim(), 10))
        .filter((size) => Number.isFinite(size) && size > 0);
      if (groupSizes.length > 0) {
        let cursor = 0;
        groupSizes.forEach((size) => {
          if (cursor < nextStates.length) nextStates[cursor] = "accent";
          cursor += size;
        });
      } else if (nextStates.length > 0) {
        nextStates[0] = "accent";
      }
      setSetup((previous) => ({
        ...previous,
        beatsPerBar: beats,
        denominator: den,
        grouping,
        beatStates: nextStates,
      }));
      setSignatureText(formatSignature(beats, den));
      setBeatsText(String(beats));
      setDenominator(den);
      setGroupingText(grouping);
    },
    [],
  );

  const cycleBeatState = useCallback((index: number) => {
    setSetup((previous) => {
      const states = [...previous.beatStates];
      const position = BEAT_STATES.indexOf(states[index] ?? "normal");
      states[index] = BEAT_STATES[(position + 1) % BEAT_STATES.length];
      return { ...previous, beatStates: states };
    });
  }, []);

  const meterValue = useMemo(() => {
    const preset = METER_PRESETS.find(
      (entry) =>
        entry.beats === setup.beatsPerBar &&
        entry.denominator === setup.denominator &&
        entry.grouping === setup.grouping,
    );
    return preset ? preset.label : "custom";
  }, [setup.beatsPerBar, setup.denominator, setup.grouping]);

  /* ------------------------------------------------------------------ audio */

  const ensureContext = useCallback(async () => {
    if (typeof window === "undefined") return null;
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    /* A closed context can never run again: drop it so the next press makes a
       fresh one, which is what lets a retry start the sound. */
    if (ctxRef.current && ctxRef.current.state === "closed") {
      ctxRef.current = null;
      masterRef.current = null;
    }
    if (!ctxRef.current) {
      try {
        ctxRef.current = new Ctor();
        masterRef.current = ctxRef.current.createGain();
        masterRef.current.gain.value = 0.9;
        masterRef.current.connect(ctxRef.current.destination);
      } catch {
        ctxRef.current = null;
        return null;
      }
    }
    if (ctxRef.current.state === "suspended") {
      try {
        await ctxRef.current.resume();
      } catch {
        /* the browser keeps it suspended until a gesture lands */
      }
    }
    setSoundState(ctxRef.current.state === "running" ? "on" : "blocked");
    return ctxRef.current;
  }, []);

  const scheduleBeat = useCallback((time: number) => {
    const ctx = ctxRef.current;
    const master = masterRef.current;
    if (!ctx || !master) return;
    const current = setupRef.current;
    const beatDuration = 60 / current.bpm;
    const beatIndex = positionRef.current.beat - 1;
    const state: BeatState = current.beatStates[beatIndex] ?? "normal";
    const accent = state === "accent";
    const offsets = subdivisionOffsets(current.subdivision, current.swingPercent);
    const toneIndex =
      current.toneEveryBars > 0
        ? Math.floor((positionRef.current.bar - 1) / current.toneEveryBars) % TIMBRES.length
        : 0;
    const timbre = TIMBRES[(current.tone + toneIndex) % TIMBRES.length];
    /* Silent lights means the lamps carry the beat with no click at all. */
    const volume = current.muted || current.silentLamps ? 0 : current.volume;
    const level = state === "silent" ? 0 : volume * (accent ? 0.9 : state === "soft" ? 0.28 : 0.62);

    const shiftMs = current.latencyMs + (current.measuredOffsetMs ?? 0);
    offsets.forEach((offset, index) => {
      const raw = time + offset * beatDuration - shiftMs / 1000;
      const when = Math.max(raw, ctx.currentTime + 0.005);
      if (level > 0) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = timbre.wave;
        osc.frequency.setValueAtTime(timbre.freq, when);
        if (accent && index === 0) {
          osc.frequency.exponentialRampToValueAtTime(timbre.freq * 0.6, when + 0.05);
        }
        gain.gain.setValueAtTime(0.0001, when);
        gain.gain.exponentialRampToValueAtTime(level, when + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0001, when + timbre.decay);
        osc.connect(gain);
        gain.connect(master);
        osc.start(when);
        osc.stop(when + timbre.decay + 0.05);
      }
    });

    /* first_click: the first audible click of the session, latency_ms is
       the ms from the press to the sound (the shift the schedule applies).
       task_complete is recorded with the start in start(): a run's result
       is the first beat heard, not a full bar, so every started run ends
       with a result even when the visitor stops inside the first bar. */
    if (level > 0 && !firstClickDoneRef.current) {
      firstClickDoneRef.current = true;
      track("first_click", { latency_ms: Math.round(shiftMs) });
    }

    const delay = Math.max(0, (time - shiftMs / 1000 - ctx.currentTime) * 1000);
    const shown = { ...positionRef.current };
    window.setTimeout(() => {
      setPosition(shown);
    }, delay);

    const nextBeat = shown.beat + 1;
    if (nextBeat > current.beatsPerBar) {
      positionRef.current = { bar: shown.bar + 1, beat: 1 };
    } else {
      positionRef.current = { bar: shown.bar, beat: nextBeat };
    }
  }, []);

  /* practice_session_end: the session's running seconds, recorded the moment
     the visitor stops, leaves the page or switches to background. */
  const endSession = useCallback(() => {
    const since = runningSinceRef.current;
    runningSinceRef.current = null;
    if (since === null) return;
    track("practice_session_end", {
      practice_seconds: Math.max(0, Math.round((performance.now() - since) / 1000)),
      bpm: setupRef.current.bpm,
      meter: formatSignature(setupRef.current.beatsPerBar, setupRef.current.denominator),
    });
  }, []);

  const stop = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    endSession();
    setRunning(false);
    /* The practice timer on /metronome-timer/ follows the click. */
    window.dispatchEvent(new CustomEvent("metronome:running", { detail: false }));
  }, [endSession]);

  /* A finished practice timer asks the click to stop with it. */
  useEffect(() => {
    const onStopRequest = () => stop();
    window.addEventListener("metronome:stop-request", onStopRequest);
    return () => window.removeEventListener("metronome:stop-request", onStopRequest);
  }, [stop]);

  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === "hidden" && timerRef.current !== null) {
        endSession();
        stop();
      }
    };
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("pagehide", onHidden);
    return () => {
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("pagehide", onHidden);
    };
  }, [endSession, stop]);

  const start = useCallback(async () => {
    /* An empty or unreadable tempo field says so instead of starting on the
       value it still remembers. */
    const rawValue = bpmInputRef.current?.value ?? "";
    const trimmed = rawValue.trim();
    const parsedValue = Number(trimmed);
    if (trimmed !== "" && !Number.isFinite(parsedValue)) {
      setBpmError(fill(ui["tool.bpmInvalid"], { min: BPM_MIN, max: BPM_MAX }));
      bpmInputRef.current?.focus();
      return;
    }
    /* An empty field is not a refusal: the click starts on the slider's
       tempo, says so, and the busy button shows while it starts. */
    setBpmError(null);
    /* The busy state goes on now and stays on long enough to read. The click
       itself is scheduled on the audio clock, so nothing is delayed. */
    setStarting(true);
    setToolState("working");
    const startedAt = performance.now();
    recordPracticeSession();
    const ctx = await ensureContext();
    if (!ctx || ctxRef.current?.state !== "running") {
      setStarting(false);
      setSoundState(ctxRef.current?.state === "suspended" ? "blocked" : "off");
      /* The run ended without a result: say why next to the control, and let
         the visitor press Start again to retry. */
      setToolState("error");
      setAudioError(
        ui["tool.audioBlocked"] ??
          "The click audio could not start in this browser. Press Start again to retry.",
      );
      return;
    }
    setAudioError(null);
    setToolState("success");
    positionRef.current = { bar: 1, beat: 1 };
    setPosition({ bar: 1, beat: 1 });
    firstClickDoneRef.current = false;
    runningSinceRef.current = performance.now();
    /* task_start: the press, recorded before the first click sound, with the
       settings it starts on and how the visitor arrived. */
    track("task_start", {
      bpm: setupRef.current.bpm,
      meter: formatSignature(setupRef.current.beatsPerBar, setupRef.current.denominator),
      subdivision: setupRef.current.subdivision,
      entry: visitEntry(),
    });
    /* task_complete: the run's result is the click itself, so it is recorded
       with the start — the moment the tool leaves the busy state — not with
       the first beat's schedule, which a late or failed audio resume can
       delay past the run. track() dedupes a repeat of the same attempt inside
       REPEAT_MS, so a run reports its result once. */
    track("task_complete", {
      bpm: setupRef.current.bpm,
      meter: formatSignature(setupRef.current.beatsPerBar, setupRef.current.denominator),
      bar: 1,
    });
    nextBeatTimeRef.current = ctx.currentTime + 0.1;
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      const audio = ctxRef.current;
      if (!audio) return;
      const beatDuration = 60 / setupRef.current.bpm;
      while (nextBeatTimeRef.current < audio.currentTime + 0.15) {
        scheduleBeat(nextBeatTimeRef.current);
        nextBeatTimeRef.current += beatDuration;
      }
    }, 25);
    setRunning(true);
    window.dispatchEvent(new CustomEvent("metronome:running", { detail: true }));
    /* The sound starts on its own schedule; the busy button and the status
       line stay visible for a moment so the press is answered. */
    const elapsed = performance.now() - startedAt;
    window.setTimeout(() => setStarting(false), Math.max(0, 450 - elapsed));
  }, [ensureContext, scheduleBeat]);

  const toggle = useCallback(() => {
    if (running) stop();
    else void start();
  }, [running, start, stop]);

  /* ------------------------------------------------------------------- taps */

  const tap = useCallback(() => {
    const now = performance.now();
    const times = [...tapTimesRef.current, now].slice(-6);
    tapTimesRef.current = times;
    setTapCount(times.length);
    if (times.length >= 2) {
      const intervals = times.slice(1).map((value, index) => value - times[index]);
      const recent = intervals.slice(-5);
      const sorted = [...recent].sort((a, b) => a - b);
      const middle = Math.floor(sorted.length / 2);
      const median =
        sorted.length % 2 === 0
          ? (sorted[middle - 1] + sorted[middle]) / 2
          : sorted[middle];
      if (median > 0) {
        const raw = 60000 / median;
        const next = clampBpm(raw);
        setBpm(next, true);
        /* A tap that reads outside the range is clamped, and the page says so. */
        if (raw > BPM_MAX) {
          setWarning(
            fill(ui["tool.outOfRange"] ?? "BPM above {max} is out of range, so {max} is used.", {
              max: BPM_MAX,
            }),
          );
        } else if (raw < BPM_MIN) {
          setWarning(
            fill(ui["tool.underRange"], { min: BPM_MIN }),
          );
        } else {
          setWarning(null);
        }
      }
      setTapSpread(Math.round(Math.max(...recent) - Math.min(...recent)));
    } else {
      setTapSpread(null);
    }
  }, [setBpm]);

  /* --------------------------------------------------------------- latency */

  const calibrationTap = useCallback(() => {
    const now = performance.now();
    const times = [...clickTimesRef.current, now].slice(-8);
    clickTimesRef.current = times;
    setCalibrationTaps(times.length);
    if (times.length >= 4) {
      const intervals = times.slice(1).map((value, index) => value - times[index]);
      const sorted = [...intervals].sort((a, b) => a - b);
      const middle = Math.floor(sorted.length / 2);
      const median = sorted[middle];
      const measured = Math.min(600, Math.max(1, Math.round(median)));
      setSetup((previous) => ({ ...previous, measuredOffsetMs: measured }));
    }
  }, []);

  /* ----------------------------------------------------------------- share */

  const shareQuery = useMemo(() => {
    const params = new URLSearchParams();
    params.set("bpm", String(setup.bpm));
    params.set("meter", formatSignature(setup.beatsPerBar, setup.denominator));
    if (setup.grouping) params.set("grouping", setup.grouping);
    params.set("subdivision", setup.subdivision);
    if (setup.subdivision === "swing") params.set("swing", String(setup.swingPercent));
    params.set("tone", String(setup.tone));
    params.set("timbre", String(setup.tone));
    params.set("bars", String(setup.toneEveryBars));
    /* The per-beat accent pattern travels with the link, so a shared setup
       reopens with the same accents rather than a plain 4/4 default. */
    params.set("states", setup.beatStates.join(","));
    return params.toString();
  }, [setup]);

  const copyShare = useCallback(() => {
    const link = `${window.location.origin}${window.location.pathname}?${shareQuery}`;
    setCopied(true);
    /* export: the visitor copies the practice share link — the site's
       "take the result away" action. */
    track("export", {
      bpm: setupRef.current.bpm,
      meter: formatSignature(setupRef.current.beatsPerBar, setupRef.current.denominator),
      subdivision: setupRef.current.subdivision,
    });
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(link).catch(() => undefined);
    }
  }, [shareQuery]);

  /* -------------------------------------------------------------- keyboard */

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName)) return;
      if (event.code === "Space") {
        event.preventDefault();
        toggle();
      } else if (event.code === "ArrowLeft") {
        event.preventDefault();
        nudge(event.shiftKey ? -5 : -1);
      } else if (event.code === "ArrowRight") {
        event.preventDefault();
        nudge(event.shiftKey ? 5 : 1);
      } else if (event.key === "t" || event.key === "T") {
        tap();
      } else if (event.key === "m" || event.key === "M") {
        setSetup((previous) => ({ ...previous, muted: !previous.muted }));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [nudge, tap, toggle]);

  /* ------------------------------------------------- restore from the URL */

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!params.toString()) return;
    const next = defaultSetup(presetRef.current);
    const bpm = Number(params.get("bpm"));
    if (Number.isFinite(bpm) && bpm > 0) next.bpm = clampBpm(bpm);
    const meter = params.get("meter");
    if (meter) {
      const parsed = parseSignature(meter);
      if (parsed) {
        next.beatsPerBar = parsed.beats;
        next.denominator = parsed.denominator;
      }
    }
    const grouping = params.get("grouping");
    if (grouping) next.grouping = grouping;
    const subdivision = params.get("subdivision") as Subdivision | null;
    if (subdivision && ["none", "eighth", "triplet", "sixteenth", "swing"].includes(subdivision)) {
      next.subdivision = subdivision;
    }
    const swing = Number(params.get("swing"));
    if (Number.isFinite(swing) && swing > 0) next.swingPercent = Math.min(75, Math.max(50, swing));
    const tone = Number(params.get("tone"));
    if (Number.isFinite(tone)) next.tone = ((tone % TIMBRES.length) + TIMBRES.length) % TIMBRES.length;
    const timbre = Number(params.get("timbre"));
    if (!params.has("tone") && Number.isFinite(timbre)) {
      next.tone = ((timbre % TIMBRES.length) + TIMBRES.length) % TIMBRES.length;
    }
    const bars = Number(params.get("bars"));
    if (Number.isFinite(bars) && bars > 0) next.toneEveryBars = Math.min(16, Math.round(bars));
    const sharedStates = (params.get("states") ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter((value): value is BeatState =>
        BEAT_STATES.includes(value as BeatState),
      );
    const states: BeatState[] = [];
    for (let index = 0; index < next.beatsPerBar; index += 1) {
      states.push(sharedStates[index] ?? (index === 0 ? "accent" : "normal"));
    }
    next.beatStates = states;
    setSetup(next);
    setBpmText(String(next.bpm));
    setSignatureText(formatSignature(next.beatsPerBar, next.denominator));
    setBeatsText(String(next.beatsPerBar));
    setDenominator(next.denominator);
    setGroupingText(next.grouping);
  }, []);

  /* --------------------------------------------------------------- chrome */

  useEffect(() => {
    const onScroll = () => {
      const card = cardRef.current;
      if (!card) return;
      setDocked(window.scrollY > 240 && card.getBoundingClientRect().bottom < 160);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    },
    [],
  );

  const msPerBeat = useMemo(() => Math.round((60 / setup.bpm) * 1000), [setup.bpm]);
  const hz = useMemo(() => (setup.bpm / 60).toFixed(2), [setup.bpm]);
  const marking = useMemo(() => tempoMarking(setup.bpm), [setup.bpm]);
  /* The status line answers the press: it says the click is starting, it
     names the tempo that will play when the field is empty, and it never
     leaves a stale number from an earlier tempo on screen. */
  const stateText = starting
    ? bpmText.trim() === ""
      ? fill(ui["tool.startingEmpty"], { bpm: setup.bpm })
      : ui["tool.starting"]
    : running
      ? fill(ui["tool.running"], { bar: position.bar, beat: position.beat })
      : bpmText.trim() === ""
        ? ui["tool.emptyState"]
        : ui["tool.ready"];
  const subdivisionText = useMemo(() => {
    const clicks = subdivisionClicks(setup.subdivision);
    switch (setup.subdivision) {
      case "eighth":
        return ui["tool.subEighth"];
      case "triplet":
        return ui["tool.subTriplet"];
      case "sixteenth":
        return ui["tool.subSixteenth"];
      case "swing":
        return fill(ui["tool.subSwing"], { n: setup.swingPercent });
      default:
        return ui["tool.subNone"];
    }
  }, [setup.subdivision, setup.swingPercent, ui]);

  const beatLabel = (state: BeatState) => {
    switch (state) {
      case "accent":
        return ui["tool.beatAccent"];
      case "soft":
        return ui["tool.beatSoft"];
      case "silent":
        return ui["tool.beatSilent"];
      default:
        return ui["tool.beatNormal"];
    }
  };

  // The timbre the click uses right now: the visitor's chosen tone, stepped
  // forward every `toneEveryBars` bars. It is shown in the readout and
  // written to the card so the change is visible and checkable.
  const toneIndexNow =
    (setup.tone +
      (setup.toneEveryBars > 0 ? Math.floor(Math.max(position.bar - 1, 0) / setup.toneEveryBars) : 0)) %
    TIMBRES.length;
  const tempoState = warning ? "error" : "success";
  // An empty tempo field must not keep showing the last tempo that was set.
  const tempoEmpty = bpmText.trim() === "";
  const meterState = capabilityPhase("metronome-meter");
  const barsState = capabilityPhase("metronome-bars");
  const subdivisionState = capabilityPhase("metronome-subdivision");
  const latencyState = capabilityPhase("metronome-latency");
  const shareState = capabilityPhase("metronome-share");

  return (
    <div
      className={`instrument ss-tool${visualMode ? " instrument--visual" : ""}`}
      data-visual={visualMode ? "true" : undefined}
      id="metronome-instrument"
      ref={cardRef}
      data-tool-output
      data-instrument
      data-state={toolState}
      data-bar={position.bar}
      data-beat={position.beat}
      data-tone-index={toneIndexNow}
      data-tone-every={setup.toneEveryBars}
    >
      <div className="instrument__grid">
        <section
          className="zone zone--tempo"
          data-capability="metronome-tempo"
          data-operation="metronome-tempo"
          data-state={tempoState}
        >
          <h2 className="zone__title">{ui["tool.tempoZone"]}</h2>

          <div className="readout" data-bpm-readout>
            <span className="readout__row">
              <span className="readout__num">{tempoEmpty ? "—" : setup.bpm}</span>
              <span className="readout__unit">BPM</span>
              <span className="readout__mark">{marking}</span>
            </span>
            {tempoEmpty ? null : (
              <span className="readout__facts">
                <span>
                  {msPerBeat} ms {ui["tool.perBeat"]}
                </span>
                <span>{hz} Hz</span>
                <span>
                  {soundState === "on" ? ui["tool.soundOn"] : ui["tool.soundOff"]}
                </span>
              </span>
            )}
          </div>

          <div className="sliderblock">
            <input
              id="bpm-slider"
              className="slider"
              type="range"
              min={BPM_MIN}
              max={BPM_MAX}
              step={1}
              value={setup.bpm}
              aria-label={ui["tool.sliderLabel"]}
              data-empty={tempoEmpty ? "true" : undefined}
              onChange={(event) => setBpm(Number(event.target.value))}
            />
          </div>

          <div className="field-row field-row--bpm">
            <div className="field">
              <label className="field__label" htmlFor="bpm-number">
                {ui["tool.bpm"]}
              </label>
              <input
                id="bpm-number"
                ref={bpmInputRef}
                className="numfield"
                type="number"
                inputMode="numeric"
                min={BPM_MIN}
                max={BPM_MAX}
                step={1}
                value={bpmText}
                data-tool-input="bpm"
                data-state={bpmError ? "invalid" : tempoEmpty ? "empty" : "ok"}
                onChange={(event) => {
                  const raw = event.target.value;
                  setBpmText(raw);
                  const value = Number(raw);
                  if (raw.trim() === "") {
                    /* An empty field is a state of its own, not an error: the
                       click runs at the slider's tempo and the field says so. */
                    setBpmError(null);
                  } else if (!Number.isFinite(value)) {
                    setBpmError(fill(ui["tool.bpmInvalid"], { min: BPM_MIN, max: BPM_MAX }));
                  } else {
                    setBpmError(null);
                    setBpm(value);
                  }
                }}
                aria-invalid={bpmError ? true : undefined}
                aria-describedby={bpmError ? "bpm-error" : undefined}
              />
              {bpmError ? (
                <p className="field__error" id="bpm-error" role="alert">
                  {bpmError}
                </p>
              ) : tempoEmpty ? (
                <p className="field__hint" id="bpm-empty" data-bpm-empty>
                  {fill(ui["tool.bpmEmptyHint"], { bpm: setup.bpm })}
                </p>
              ) : null}
            </div>
            <div className="stepper" role="group" aria-label={ui["tool.bpm"]}>
              <button
                type="button"
                className="stepper__btn"
                data-bpm-step="-5"
                aria-label={ui["tool.slowerBy5"]}
                onClick={() => nudge(-5)}
              >
                −5
              </button>
              <button
                type="button"
                className="stepper__btn"
                data-bpm-step="-1"
                aria-label={ui["tool.slowerBy1"]}
                onClick={() => nudge(-1)}
              >
                −1
              </button>
              <button
                type="button"
                className="stepper__btn"
                data-bpm-step="1"
                aria-label={ui["tool.fasterBy1"]}
                onClick={() => nudge(1)}
              >
                +1
              </button>
              <button
                type="button"
                className="stepper__btn"
                data-bpm-step="5"
                aria-label={ui["tool.fasterBy5"]}
                onClick={() => nudge(5)}
              >
                +5
              </button>
            </div>
          </div>

          <div className="transport-slot">
            <div className={`transport ${docked ? "transport--docked" : ""}`}>
              <button
                type="button"
                className="btn btn--primary btn--wide"
                data-primary
                data-jtbd-action="start"
                onClick={toggle}
                disabled={starting}
                aria-busy={starting || undefined}
              >
                {starting
                  ? ui["tool.startingShort"]
                  : running
                    ? ui["tool.stop"]
                    : ui["tool.start"]}
              </button>
              <p className="transport__state" role="status" data-busy={starting || undefined}>
                {stateText}
              </p>
              {audioError ? (
                <div className="transport__error" role="alert">
                  <p className="notice">{audioError}</p>
                  <button type="button" className="btn" onClick={() => void start()}>
                    {ui["tool.retry"] ?? "Try again"}
                  </button>
                </div>
              ) : null}
            </div>
          </div>

          {warning ? (
            <p className="notice" data-bpm-warning role="alert">
              {warning}
            </p>
          ) : null}

          <div className="tapstrip">
            <button
              type="button"
              className="tapbtn tapbtn--pad"
              data-tap-pad
              onClick={tap}
              autoFocus={tapFocus}
              aria-label={ui["tool.tap"]}
            >
              <span className="tapbtn__label">{ui["tool.tap"]}</span>
              <span className="tapbtn__cells" aria-hidden="true">
                {[0, 1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className={i < tapCount ? "tapcell tapcell--on" : "tapcell"}
                    data-tap-pad
                  >
                    {i + 1}
                  </span>
                ))}
              </span>
            </button>
            <div className="tapstats">
              <span data-tap-count>{fill(ui["tool.taps"], { n: tapCount })}</span>
              {tapSpread !== null ? (
                <span>{fill(ui["tool.spread"], { n: tapSpread })}</span>
              ) : null}
            </div>
            <p className="field__hint">{ui["tool.tapHint"]}</p>
          </div>
        </section>

        <section
          className="zone zone--meter"
          data-capability="metronome-meter"
          data-state={meterState}
          data-operation="metronome-meter"
        >
          <h2 className="zone__title">{ui["tool.meterZone"]}</h2>
          <p
            className="signature capability-output"
            data-meter-signature
            data-tool-output
            data-jtbd-output
          >
            {setup.grouping
              ? `${formatSignature(setup.beatsPerBar, setup.denominator)}, ${setup.grouping}`
              : formatSignature(setup.beatsPerBar, setup.denominator)}
          </p>

          <div className="lamps" role="group" aria-label={ui["tool.lamps"]}>
            {setup.beatStates.map((state, index) => (
              <button
                key={index}
                type="button"
                className={`lamp lamp--${state} ${
                  running && position.beat === index + 1 ? "is-current" : ""
                }`}
                aria-label={`${fill(ui["tool.beatLabel"], { n: index + 1 })}: ${beatLabel(state)}`}
                onClick={() => cycleBeatState(index)}
              >
                <span className="lamp__num">{index + 1}</span>
              </button>
            ))}
          </div>
          <p className="lamps__hint" data-beat-hint>{ui["tool.lampsHint"]}</p>

          <div className="field">
            <label className="field__label" htmlFor="meter-select">
              {ui["tool.signature"]}
            </label>
            <div className="selectwrap">
              <select
                id="meter-select"
                className="select"
                data-tool-input="meter"
                data-jtbd-action="set-meter"
                value={meterValue}
                onChange={(event) => {
                  const preset = METER_PRESETS.find((entry) => entry.label === event.target.value);
                  if (!preset) return;
                  applySignature(preset.beats, preset.denominator, preset.grouping);
                }}
              >
                {METER_PRESETS.map((preset) => (
                  <option key={preset.label} value={preset.label}>
                    {preset.label}
                  </option>
                ))}
                <option value="custom">{ui["tool.customMeter"]}</option>
              </select>
            </div>
          </div>

          <div className="field-row field-row--meter">
            <div className="field">
              <label className="field__label" htmlFor="meter-beats">
                {ui["tool.beats"]}
              </label>
              <input
                id="meter-beats"
                className="numfield"
                type="number"
                min={1}
                max={16}
                step={1}
                value={beatsText}
                data-tool-input="numerator"
                onChange={(event) => {
                  const raw = event.target.value;
                  setBeatsText(raw);
                  const value = Math.round(Number(raw));
                  if (!Number.isFinite(value) || value < 1 || value > 16) return;
                  applySignature(value, setupRef.current.denominator, setupRef.current.grouping);
                }}
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="meter-denominator">
                {ui["tool.beatUnit"]}
              </label>
              <div className="selectwrap">
                <select
                  id="meter-denominator"
                  className="select"
                  data-tool-input="denominator"
                  value={denominator}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    setDenominator(value);
                    applySignature(
                      setupRef.current.beatsPerBar,
                      value,
                      setupRef.current.grouping,
                    );
                  }}
                >
                  <option value={2}>2</option>
                  <option value={4}>4</option>
                  <option value={8}>8</option>
                  <option value={16}>16</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label className="field__label" htmlFor="meter-grouping">
                {ui["tool.grouping"]}
              </label>
              <input
                id="meter-grouping"
                className="numfield"
                type="text"
                value={groupingText}
                data-tool-input="grouping"
                onChange={(event) => {
                  const raw = event.target.value;
                  setGroupingText(raw);
                  const value = raw.trim();
                  if (value === "" || /^\d+(\+\d+)*$/.test(value)) {
                    applySignature(
                      setupRef.current.beatsPerBar,
                      setupRef.current.denominator,
                      value,
                    );
                  }
                }}
                placeholder="2+2+3"
              />
            </div>
          </div>
          <p className="field__hint">{ui["tool.groupingHint"]}</p>

          <button
            type="button"
            className="btn btn--small"
            data-shipsite-example="7/8 in 2+2+3"
            onClick={() => applySignature(7, 8, "2+2+3")}
          >
            {ui["tool.exampleMeter"]}
          </button>
          <p className="field__hint example-credit" data-shipsite-example-credit>
            {ui["tool.exampleMeterCredit"]}
          </p>

          <button
            type="button"
            className="btn btn--small"
            data-meter-reset
            onClick={() => applySignature(4, 4, "")}
          >
            {ui["tool.resetMeter"]}
          </button>
        </section>

        <section
          className="zone zone--bars"
          data-capability="metronome-bars"
          data-state={barsState}
          data-operation="metronome-bars"
        >
          <p
            className="counter capability-output"
            data-bar-counter
            data-tool-output
            data-jtbd-output
          >
            {fill(ui["tool.counter"], { bar: position.bar, beat: position.beat })}
          </p>
          <div className="field">
            <label className="field__label" htmlFor="tone-every">
              {ui["tool.toneEvery"]}
            </label>
            <input
              id="tone-every"
              className="numfield"
              type="number"
              min={1}
              max={16}
              step={1}
              value={setup.toneEveryBars}
              data-tool-input="changetoneeverybars"
              onChange={(event) => {
                const value = Math.round(Number(event.target.value));
                if (!Number.isFinite(value) || value < 1) return;
                setSetup((previous) => ({ ...previous, toneEveryBars: value }));
              }}
            />
            <span className="field__hint" data-tone-setting>
              {setup.toneEveryBars > 0
                ? fill(ui["tool.tone"], { n: setup.toneEveryBars })
                : ui["tool.toneSame"]}
            </span>
          </div>
          <button
            type="button"
            className="btn btn--small"
            data-jtbd-action="reset-bars"
            onClick={() => {
              positionRef.current = { bar: 1, beat: 1 };
              setPosition({ bar: 1, beat: 1 });
            }}
          >
            {ui["tool.resetBars"]}
          </button>
        </section>

        <details className="more">
          <summary>{ui["tool.more"]}</summary>
          <div className="more__body">
            

            

            

            <div className="more__row">
              <div className="field">
                <label className="field__label" htmlFor="timbre">
                  {ui["tool.timbre"]}
                </label>
                <div className="selectwrap">
                  <select
                    id="timbre"
                    className="select"
                    data-tool-input="timbre"
                    value={setup.tone}
                    onChange={(event) =>
                      setSetup((previous) => ({
                        ...previous,
                        tone: Number(event.target.value),
                      }))
                    }
                  >
                    {TIMBRES.map((timbre, index) => (
                      <option key={timbre.freq} value={index}>
                        {ui[`tool.timbre.${index}`]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="field">
                <label className="field__label" htmlFor="volume">
                  {ui["tool.volume"]}
                </label>
                <input
                  id="volume"
                  className="slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={setup.volume}
                  data-tool-input="volume"
                  onChange={(event) =>
                    setSetup((previous) => ({
                      ...previous,
                      volume: Number(event.target.value),
                    }))
                  }
                />
              </div>
              <label className="checkline">
                <input
                  type="checkbox"
                  checked={setup.muted}
                  data-tool-input="mute"
                  onChange={(event) =>
                    setSetup((previous) => ({ ...previous, muted: event.target.checked }))
                  }
                />
                <span>{ui["tool.mute"]}</span>
              </label>
              <label className="checkline">
                <input
                  type="checkbox"
                  checked={setup.silentLamps}
                  data-tool-input="silentlamps"
                  onChange={(event) =>
                    setSetup((previous) => ({
                      ...previous,
                      silentLamps: event.target.checked,
                    }))
                  }
                />
                <span>{ui["tool.silentLights"]}</span>
              </label>
              <button
                type="button"
                className="btn btn--small"
                onClick={() => setTheme(theme === "light" ? "dark" : "light")}
              >
                {theme === "light" ? ui["tool.themeDark"] : ui["tool.themeLight"]}
              </button>
              <button
                type="button"
                className="btn btn--small"
                onClick={() => setFullScreen(!fullScreen)}
              >
                {fullScreen ? ui["tool.exitFullscreen"] : ui["tool.fullscreen"]}
              </button>
            </div>
          </div>
        </details>
        <div className="caprow">
<section
              className="capability"
              data-capability="metronome-subdivision"
              data-state={subdivisionState}
              data-operation="metronome-subdivision"
            >
              <div className="field-row more__row">
                <div className="field">
                  <label className="field__label" htmlFor="subdivision">
                    {ui["tool.subdivision"]}
                  </label>
                  <div className="selectwrap">
                    <select
                      id="subdivision"
                      className="select"
                      data-tool-input="subdivision" data-jtbd-action="set-subdivision"
                      value={setup.subdivision}
                      onChange={(event) =>
                        setSetup((previous) => ({
                          ...previous,
                          subdivision: event.target.value as Subdivision,
                        }))
                      }
                    >
                      <option value="none">{ui["tool.optNone"]}</option>
                      <option value="eighth">{ui["tool.optEighth"]}</option>
                      <option value="triplet">{ui["tool.optTriplet"]}</option>
                      <option value="sixteenth">{ui["tool.optSixteenth"]}</option>
                      <option value="swing">{ui["tool.optSwing"]}</option>
                    </select>
                  </div>
                </div>
                <div className="field">
                  <label className="field__label" htmlFor="swing">
                    {ui["tool.swing"]}
                  </label>
                  <input
                    id="swing"
                    className="numfield"
                    type="number"
                    min={50}
                    max={75}
                    step={1}
                    value={setup.swingPercent}
                    data-tool-input="swingpercent"
                    onChange={(event) => {
                      const value = Math.round(Number(event.target.value));
                      if (!Number.isFinite(value)) return;
                      setSetup((previous) => ({
                        ...previous,
                        swingPercent: Math.min(75, Math.max(50, value)),
                      }));
                    }}
                  />
                </div>
              </div>
              <p
                className="readout__facts capability-output"
                data-subdivision-readout
                data-tool-output
                data-jtbd-output
              >
                {subdivisionText}
              </p>
              <button
                type="button"
                className="btn btn--small"
               
                data-subdivision-reset
                onClick={() =>
                  setSetup((previous) => ({
                    ...previous,
                    subdivision: "none",
                    swingPercent: 50,
                  }))
                }
              >
                {ui["tool.resetSubdivision"]}
              </button>
            </section>
<section
              className="capability"
              data-capability="metronome-latency"
              data-state={latencyState}
              data-operation="metronome-latency"
            >
              <div className="field-row more__row">
                <div className="field">
                  <label className="field__label" htmlFor="output-delay">
                    {ui["tool.latency"]}
                  </label>
                  <input
                    id="output-delay"
                    className="numfield"
                    type="number"
                    min={0}
                    max={600}
                    step={1}
                    value={setup.latencyMs}
                    data-tool-input="outputdelayms"
                    onChange={(event) => {
                      const value = Math.round(Number(event.target.value));
                      if (!Number.isFinite(value)) return;
                      setSetup((previous) => ({
                        ...previous,
                        latencyMs: Math.min(600, Math.max(0, value)),
                      }));
                    }}
                  />
                </div>
                <div className="field">
                  <button
                    type="button"
                    className="btn btn--small tapbtn tapbtn--pad"
                    data-calibration-tap
                    data-jtbd-action="calibrate"
                    onClick={calibrationTap}
                    aria-label={ui["tool.calibrationTap"]}
                  >
                    <span className="tapbtn__label">{ui["tool.calibrationTap"]}</span>
                    <span className="tapbtn__cells" aria-hidden="true">
                      {[0, 1, 2, 3].map((i) => (
                        <span
                          key={i}
                          className={i < calibrationTaps ? "tapcell tapcell--on" : "tapcell"}
                          data-calibration-tap
                        >
                          {i + 1}
                        </span>
                      ))}
                    </span>
                  </button>
                </div>
              </div>
              <p
                className="readout__facts capability-output"
                data-latency-readout
                data-tool-output
                data-jtbd-output
              >
                {fill(ui["tool.latencyText"] ?? "{n} ms output delay, so the click is shifted {n} ms earlier and lands with what you hear.", {
                  n: setup.latencyMs,
                })}
              </p>
              {setup.measuredOffsetMs !== null && (
                <p className="readout__facts" data-latency-measured>
                  {fill(
                    ui["tool.latencyMeasured"] ??
                      "Measured device offset: {m} ms. The click now runs {t} ms earlier than the delay you set.",
                    {
                      m: setup.measuredOffsetMs,
                      t: setup.latencyMs + setup.measuredOffsetMs,
                    },
                  )}
                </p>
              )}
              <p className="field__hint">
                {calibrationTaps >= 4
                  ? ui["tool.calibrated"] ?? "Offset measured from your taps. Tap again to measure a new one."
                  : fill(ui["tool.calibrationHint"] ?? "Tap {n} times with the click playing.", {
                      n: Math.max(0, 4 - calibrationTaps),
                    })}
              </p>
            </section>
<section
              className="capability"
              data-capability="metronome-share"
              data-state={shareState}
              data-operation="metronome-share"
            >
              <div className="field-row more__row">
                <div className="field field--wide">
                  <label className="field__label" htmlFor="share-link">
                    {ui["tool.share"]}
                  </label>
                  <code
                    className="sharelink capability-output"
                    id="share-link"
                    data-share-link
                    data-tool-output
                    data-jtbd-output
                  >
                    ?{shareQuery}
                  </code>
                </div>
                <div className="field">
                  <button
                    type="button"
                    className="btn btn--small"
                    data-share-copy
                    data-jtbd-action="copy"
                    onClick={copyShare}
                  >
                    {ui["tool.copyLink"]}
                  </button>
                </div>
              </div>
              <p className="readout__facts" data-share-status role="status">
                {copied ? ui["tool.copied"] : ""}
              </p>
            </section>
        </div>

      <div className="plate">
        <svg
          className="plate__svg"
          viewBox="0 0 600 76"
          role="img"
          aria-label={ui["tool.plateCaption"]}
        >
          <rect x="0" y="20" width="600" height="36" rx="3" fill="var(--plate-face)" />
          <line x1="28" y1="20" x2="28" y2="56" stroke="var(--plate-ink)" strokeWidth="2" />
          <line x1="572" y1="20" x2="572" y2="56" stroke="var(--plate-ink)" strokeWidth="2" />
          {Array.from({ length: 25 }, (_, index) => {
            const value = BPM_MIN + ((BPM_MAX - BPM_MIN) * index) / 24;
            const x = 28 + (index / 24) * 544;
            const major = index % 4 === 0;
            return (
              <g key={value}>
                <line
                  x1={x}
                  y1={major ? 22 : 30}
                  x2={x}
                  y2={major ? 46 : 40}
                  stroke="var(--plate-ink)"
                  strokeWidth={major ? 2 : 1}
                />
                {major ? (
                  <text
                    x={x}
                    y="68"
                    textAnchor="middle"
                    fontSize="11"
                    fill="var(--plate-ink)"
                  >
                    {Math.round(value)}
                  </text>
                ) : null}
              </g>
            );
          })}

          <g
            style={{
              transform: `translateX(${28 + ((setup.bpm - BPM_MIN) / (BPM_MAX - BPM_MIN)) * 544}px)`,
              transition: "transform 120ms ease-out",
            }}
          >
            <polygon points="-7,56 7,56 0,42" fill="var(--accent)" />
            <line x1="0" y1="42" x2="0" y2="56" stroke="var(--accent)" strokeWidth="3" />
          </g>
        </svg>
        <p className="plate__caption">{ui["tool.plateCaption"]}</p>
      </div>

      </div>

      <p className="keyhint">{ui["tool.keys"]}</p>
    </div>
  );
}
