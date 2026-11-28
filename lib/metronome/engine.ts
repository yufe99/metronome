export const BPM_MIN = 10;
export const BPM_MAX = 1000;

export type BeatState = "accent" | "normal" | "soft" | "silent";
export type SubdivisionKind = "none" | "eighth" | "triplet" | "sixteenth" | "swing";
export type Denominator = 2 | 4 | 8;

export interface Setup {
  bpm: number;
  beatsPerBar: number;
  denominator: Denominator;
  grouping: string;
  beatStates: BeatState[];
  subdivision: SubdivisionKind;
  swingPercent: number;
  timbre: number;
  volume: number;
  muted: boolean;
  silentMode: boolean;
  latencyMs: number;
  toneEveryBars: number;
}

export const DEFAULT_SETUP: Setup = {
  bpm: 120,
  beatsPerBar: 4,
  denominator: 4,
  grouping: "",
  beatStates: ["accent", "normal", "normal", "normal"],
  subdivision: "none",
  swingPercent: 50,
  timbre: 0,
  volume: 0.8,
  muted: false,
  silentMode: false,
  latencyMs: 0,
  toneEveryBars: 0,
};

export function clampBpm(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_SETUP.bpm;
  return Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(value)));
}

/** The written reason a tempo had to be clamped, or null when it was in range. */
export function clampReason(value: number): string | null {
  if (!Number.isFinite(value)) return null;
  if (value > BPM_MAX) return `BPM above ${BPM_MAX} is out of range, so ${BPM_MAX} is used.`;
  if (value < BPM_MIN) return `BPM below ${BPM_MIN} is out of range, so ${BPM_MIN} is used.`;
  return null;
}

/** Maelzel-style tempo markings, from the slow end to the fast end. */
export function tempoMarking(bpm: number): string {
  if (bpm < 44) return "Largo";
  if (bpm < 66) return "Adagio";
  if (bpm < 108) return "Andante";
  if (bpm < 120) return "Moderato";
  if (bpm < 168) return "Allegro";
  if (bpm < 200) return "Presto";
  return "Prestissimo";
}

export const TEMPO_PRESETS: { name: string; bpm: number }[] = [
  { name: "Largo", bpm: 50 },
  { name: "Adagio", bpm: 63 },
  { name: "Andante", bpm: 84 },
  { name: "Moderato", bpm: 112 },
  { name: "Allegro", bpm: 132 },
  { name: "Presto", bpm: 184 },
];

export const METER_PRESETS: { label: string; beats: number; denominator: Denominator; grouping: string }[] = [
  { label: "2/4", beats: 2, denominator: 4, grouping: "" },
  { label: "3/4", beats: 3, denominator: 4, grouping: "" },
  { label: "4/4", beats: 4, denominator: 4, grouping: "" },
  { label: "5/4", beats: 5, denominator: 4, grouping: "2+3" },
  { label: "6/8", beats: 6, denominator: 8, grouping: "2+2+2" },
  { label: "7/8", beats: 7, denominator: 8, grouping: "2+2+3" },
  { label: "9/8", beats: 9, denominator: 8, grouping: "3+3+3" },
  { label: "12/8", beats: 12, denominator: 8, grouping: "3+3+3+3" },
  { label: "3/8", beats: 3, denominator: 8, grouping: "" },
  { label: "2/2", beats: 2, denominator: 2, grouping: "" },
  { label: "3/2", beats: 3, denominator: 2, grouping: "" },
  { label: "6/4", beats: 6, denominator: 4, grouping: "" },
];

export function defaultBeatStates(count: number): BeatState[] {
  return Array.from({ length: Math.max(1, count) }, (_, index) => (index === 0 ? "accent" : "normal"));
}

/** Click positions inside one beat, as fractions of the beat. */
export function subdivisionOffsets(kind: SubdivisionKind, swingPercent: number): number[] {
  switch (kind) {
    case "eighth":
      return [0, 0.5];
    case "triplet":
      return [0, 1 / 3, 2 / 3];
    case "sixteenth":
      return [0, 0.25, 0.5, 0.75];
    case "swing":
      return [0, Math.min(0.75, Math.max(0.5, swingPercent / 100))];
    case "none":
    default:
      return [0];
  }
}

export function parseSignature(text: string): { beats: number; denominator: Denominator } | null {
  const match = /^\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*$/.exec(text);
  if (!match) return null;
  const beats = Number(match[1]);
  const denominator = Number(match[2]);
  if (!Number.isFinite(beats) || beats < 1 || beats > 16) return null;
  if (denominator !== 2 && denominator !== 4 && denominator !== 8) return null;
  return { beats, denominator: denominator as Denominator };
}

export function formatSignature(beats: number, denominator: number): string {
  return `${beats}/${denominator}`;
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle];
  return (sorted[middle - 1] + sorted[middle]) / 2;
}

/** The distance between the fastest and the slowest of the given intervals. */
export function spread(values: number[]): number {
  if (values.length < 2) return 0;
  return Math.max(...values) - Math.min(...values);
}

/** The shareable query string for a setup. */
export function encodeSetup(setup: Setup): string {
  const params = new URLSearchParams();
  params.set("bpm", String(setup.bpm));
  params.set("meter", formatSignature(setup.beatsPerBar, setup.denominator));
  if (setup.grouping) params.set("grouping", setup.grouping);
  params.set("sub", setup.subdivision);
  params.set("swing", String(setup.swingPercent));
  params.set("timbre", String(setup.timbre));
  params.set("vol", setup.volume.toFixed(2));
  params.set("mute", setup.muted ? "1" : "0");
  params.set("silent", setup.silentMode ? "1" : "0");
  params.set("lat", String(setup.latencyMs));
  params.set("tone", String(setup.toneEveryBars));
  params.set("states", setup.beatStates.join(","));
  return params.toString();
}

export function decodeSetup(search: string): Partial<Setup> {
  const params = new URLSearchParams(search);
  const out: Partial<Setup> = {};
  const bpm = Number(params.get("bpm"));
  if (params.has("bpm") && Number.isFinite(bpm)) out.bpm = clampBpm(bpm);
  const meter = params.get("meter");
  if (meter) {
    const parsed = parseSignature(meter);
    if (parsed) {
      out.beatsPerBar = parsed.beats;
      out.denominator = parsed.denominator;
    }
  }
  const grouping = params.get("grouping");
  if (grouping !== null) out.grouping = grouping;
  const sub = params.get("sub");
  if (sub === "none" || sub === "eighth" || sub === "triplet" || sub === "sixteenth" || sub === "swing") {
    out.subdivision = sub;
  }
  const swing = Number(params.get("swing"));
  if (params.has("swing") && Number.isFinite(swing)) out.swingPercent = Math.min(75, Math.max(50, Math.round(swing)));
  const timbre = Number(params.get("timbre"));
  if (params.has("timbre") && Number.isFinite(timbre)) out.timbre = Math.min(5, Math.max(0, Math.round(timbre)));
  const vol = Number(params.get("vol"));
  if (params.has("vol") && Number.isFinite(vol)) out.volume = Math.min(1, Math.max(0, vol));
  const mute = params.get("mute");
  if (mute !== null) out.muted = mute === "1";
  const silent = params.get("silent");
  if (silent !== null) out.silentMode = silent === "1";
  const lat = Number(params.get("lat"));
  if (params.has("lat") && Number.isFinite(lat)) out.latencyMs = Math.min(200, Math.max(0, Math.round(lat)));
  const tone = Number(params.get("tone"));
  if (params.has("tone") && Number.isFinite(tone)) out.toneEveryBars = Math.min(32, Math.max(0, Math.round(tone)));
  const states = params.get("states");
  if (states) {
    const parsedStates = states
      .split(",")
      .map((value) => value.trim())
      .filter((value): value is BeatState => value === "accent" || value === "normal" || value === "soft" || value === "silent");
    if (parsedStates.length > 0) out.beatStates = parsedStates;
  }
  return out;
}
