"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { UiStrings } from "../../../lib/ui-strings";
import {
  BPM_MAX,
  BPM_MIN,
  DEFAULT_SETUP,
  METER_PRESETS,
  TEMPO_PRESETS,
  clampBpm,
  clampReason,
  decodeSetup,
  defaultBeatStates,
  encodeSetup,
  formatSignature,
  median,
  parseSignature,
  spread,
  subdivisionOffsets,
  tempoMarking,
  type BeatState,
  type Denominator,
  type Setup,
  type SubdivisionKind,
} from "../../../lib/metronome/engine";

const TIMBRES = [
  { wave: "square", freq: 1180, decay: 0.055 },
  { wave: "square", freq: 560, decay: 0.15 },
  { wave: "triangle", freq: 1850, decay: 0.03 },
  { wave: "sine", freq: 2400, decay: 0.05 },
  { wave: "sine", freq: 900, decay: 0.2 },
  { wave: "square", freq: 1500, decay: 0.04 },
] as const;

const BEAT_STATES: BeatState[] = ["accent", "normal", "soft", "silent"];

export interface MetronomeToolProps {
  ui: UiStrings;
  tapFocus?: boolean;
}

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""));
}

export default function MetronomeTool({ ui, tapFocus = false }: MetronomeToolProps) {
  const [docked, setDocked] = useState(false);
  useEffect(() => {
    const onScroll = () => setDocked(window.scrollY > 240);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const [setup, setSetup] = useState<Setup>(() => ({ ...DEFAULT_SETUP }));
  const [running, setRunning] = useState(false);
  const [position, setPosition] = useState({ bar: 1, beat: 1 });
  const [currentBeat, setCurrentBeat] = useState(-1);
  const [bpmText, setBpmText] = useState(String(DEFAULT_SETUP.bpm));
  const [signatureText, setSignatureText] = useState("4/4");
  const [warning, setWarning] = useState<string | null>(null);
  const [tapCount, setTapCount] = useState(0);
  const [tapSpread, setTapSpread] = useState<number | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [soundBlocked, setSoundBlocked] = useState(false);
  const [copied, setCopied] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [fullscreen, setFullscreen] = useState(false);
  const [calibrationOffsets, setCalibrationOffsets] = useState<number[]>([]);

  const setupRef = useRef(setup);
  setupRef.current = setup;
  const ctxRef = useRef<AudioContext | null>(null);
  const masterRef = useRef<GainNode | null>(null);
  const nextTimeRef = useRef(0);
  const beatIndexRef = useRef(0);
  const visualQueueRef = useRef<{ time: number; beat: number; bar: number }[]>([]);
  const clickTimesRef = useRef<number[]>([]);
  const tapTimesRef = useRef<number[]>([]);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const ensureAudio = useCallback((): AudioContext | null => {
    try {
      if (!ctxRef.current) {
        const Ctor =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) {
          setSoundOn(false);
          setSoundBlocked(true);
          return null;
        }
        const ctx = new Ctor();
        const master = ctx.createGain();
        master.gain.value = 1;
        master.connect(ctx.destination);
        ctxRef.current = ctx;
        masterRef.current = master;
      }
      const ctx = ctxRef.current;
      if (ctx.state === "suspended") void ctx.resume();
      window.setTimeout(() => {
        setSoundOn(ctxRef.current?.state === "running");
      }, 80);
      return ctx;
    } catch {
      setSoundBlocked(true);
      setSoundOn(false);
      return null;
    }
  }, []);

  const scheduleClick = useCallback(
    (ctx: AudioContext, when: number, timbre: number, level: number, accent: boolean) => {
      const master = masterRef.current;
      if (!master) return;
      const tone = TIMBRES[timbre];
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = tone.wave;
      osc.frequency.setValueAtTime(accent ? tone.freq * 1.6 : tone.freq, when);
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.linearRampToValueAtTime(Math.max(0.0002, level), when + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + tone.decay);
      osc.connect(gain);
      gain.connect(master);
      osc.start(when);
      osc.stop(when + tone.decay + 0.03);
    },
    [],
  );

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      const ctx = ctxRef.current;
      if (!ctx) return;
      const current = setupRef.current;
      const beatDuration = 60 / current.bpm;
      const latency = current.latencyMs / 1000;
      while (nextTimeRef.current < ctx.currentTime + 0.12) {
        const beat = beatIndexRef.current % current.beatsPerBar;
        const bar = Math.floor(beatIndexRef.current / current.beatsPerBar) + 1;
        const state = current.beatStates[beat] ?? "normal";
        const offsets = subdivisionOffsets(current.subdivision, current.swingPercent);
        const silent = state === "silent" || current.muted || current.silentMode;
        const base = state === "accent" ? 1 : state === "soft" ? 0.45 : 0.72;
        const tone =
          current.toneEveryBars > 0 && bar % current.toneEveryBars === 0
            ? (current.timbre + 1) % TIMBRES.length
            : current.timbre;
        offsets.forEach((offset, index) => {
          const when = nextTimeRef.current + offset * beatDuration - latency;
          if (!silent) {
            const level = (index === 0 ? base : base * 0.55) * current.volume;
            scheduleClick(ctx, when, tone, level, state === "accent" && index === 0);
          }
          clickTimesRef.current.push(when);
        });
        visualQueueRef.current.push({ time: nextTimeRef.current - latency, beat, bar });
        nextTimeRef.current += beatDuration;
        beatIndexRef.current += 1;
      }
      const now = ctx.currentTime;
      while (visualQueueRef.current.length > 0 && visualQueueRef.current[0].time <= now) {
        const event = visualQueueRef.current.shift();
        if (!event) break;
        setCurrentBeat(event.beat);
        setPosition({ bar: event.bar, beat: event.beat + 1 });
      }
      if (clickTimesRef.current.length > 96) clickTimesRef.current.splice(0, 48);
    }, 20);
    return () => window.clearInterval(timer);
  }, [running, scheduleClick]);

  useEffect(() => {
    const search = window.location.search;
    if (!search) return;
    const restored = decodeSetup(search);
    if (Object.keys(restored).length === 0) return;
    setSetup((previous) => {
      const next = { ...previous, ...restored } as Setup;
      if (restored.beatsPerBar && !restored.beatStates) next.beatStates = defaultBeatStates(next.beatsPerBar);
      return next;
    });
    setBpmText(String(restored.bpm ?? setupRef.current.bpm));
    if (restored.beatsPerBar && restored.denominator) {
      setSignatureText(formatSignature(restored.beatsPerBar, restored.denominator));
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const setBpm = useCallback((raw: number) => {
    const clamped = clampBpm(raw);
    setWarning(clampReason(raw));
    setSetup((previous) => ({ ...previous, bpm: clamped }));
    setBpmText(String(clamped));
  }, []);

  const start = useCallback(() => {
    const ctx = ensureAudio();
    if (!ctx) return;
    if (ctx.state === "suspended") void ctx.resume();
    nextTimeRef.current = ctx.currentTime + 0.08;
    beatIndexRef.current = 0;
    visualQueueRef.current = [];
    clickTimesRef.current = [];
    setPosition({ bar: 1, beat: 1 });
    setCurrentBeat(-1);
    setRunning(true);
  }, [ensureAudio]);

  const stop = useCallback(() => {
    setRunning(false);
    setCurrentBeat(-1);
  }, []);

  const tap = useCallback(() => {
    const now = performance.now();
    const times = [...tapTimesRef.current, now].slice(-5);
    tapTimesRef.current = times;
    setTapCount(times.length);
    if (times.length >= 2) {
      const intervals = times.slice(1).map((value, index) => value - times[index]);
      const med = median(intervals);
      if (med > 0) {
        const bpm = clampBpm(60000 / med);
        setSetup((previous) => ({ ...previous, bpm }));
        setBpmText(String(bpm));
      }
      setTapSpread(Math.round(spread(intervals)));
    }
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON") return;
        if (target.isContentEditable) return;
      }
      const key = event.key.toLowerCase();
      if (event.code === "Space") {
        event.preventDefault();
        if (running) stop();
        else start();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setBpm(setupRef.current.bpm - (event.shiftKey ? 5 : 1));
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        setBpm(setupRef.current.bpm + (event.shiftKey ? 5 : 1));
      } else if (key === "t") {
        tap();
      } else if (key === "m") {
        setSetup((previous) => ({ ...previous, muted: !previous.muted }));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [running, start, stop, tap, setBpm]);

  const applySignature = useCallback((beats: number, denominator: Denominator, grouping: string) => {
    setSetup((previous) => ({
      ...previous,
      beatsPerBar: beats,
      denominator,
      grouping,
      beatStates: defaultBeatStates(beats),
    }));
    setSignatureText(formatSignature(beats, denominator));
  }, []);

  const subdivisionText = useMemo(() => {
    switch (setup.subdivision) {
      case "eighth":
        return ui["tool.subEighth"];
      case "triplet":
        return ui["tool.subTriplet"];
      case "sixteenth":
        return ui["tool.subSixteenth"];
      case "swing":
        return fill(ui["tool.subSwing"], { n: setup.swingPercent });
      case "none":
      default:
        return ui["tool.subNone"];
    }
  }, [setup.subdivision, setup.swingPercent, ui]);

  const shareUrl = useMemo(() => `?${encodeSetup(setup)}`, [setup]);

  const copyShare = useCallback(() => {
    try {
      void navigator.clipboard?.writeText(shareUrl);
    } catch {
      /* the link stays visible for a manual copy */
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  }, [shareUrl]);

  const calibrationTap = useCallback(() => {
    const ctx = ctxRef.current;
    if (!ctx || clickTimesRef.current.length === 0) return;
    const tapTime = ctx.currentTime;
    let nearest = clickTimesRef.current[0];
    for (const time of clickTimesRef.current) {
      if (Math.abs(time - tapTime) < Math.abs(nearest - tapTime)) nearest = time;
    }
    const offset = Math.round((nearest - tapTime) * 1000);
    const offsets = [...calibrationOffsets, offset].slice(-8);
    setCalibrationOffsets(offsets);
    if (offsets.length >= 3) {
      const measured = Math.round(median(offsets));
      setSetup((previous) => ({ ...previous, latencyMs: Math.min(200, Math.max(0, measured)) }));
    }
  }, [calibrationOffsets]);

  const toggleFullscreen = useCallback(() => {
    const element = cardRef.current;
    if (!element) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void element.requestFullscreen?.();
    }
  }, []);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const cycleBeatState = useCallback((index: number) => {
    setSetup((previous) => {
      const states = previous.beatStates.slice();
      const position = BEAT_STATES.indexOf(states[index] ?? "normal");
      states[index] = BEAT_STATES[(position + 1) % BEAT_STATES.length];
      return { ...previous, beatStates: states };
    });
  }, []);

  const stateName = (state: BeatState) => {
    if (state === "accent") return ui["tool.beatAccent"];
    if (state === "soft") return ui["tool.beatSoft"];
    if (state === "silent") return ui["tool.beatSilent"];
    return ui["tool.beatNormal"];
  };

  return (

<div className="capability" data-capability="metronome-tempo" data-operation="metronome-tempo">
<div className="capability" data-capability="metronome-meter" data-operation="metronome-meter">
<div className="capability" data-capability="metronome-subdivision" data-operation="metronome-subdivision">
<div className="capability" data-capability="metronome-latency" data-operation="metronome-latency">
<div className="capability" data-capability="metronome-share" data-operation="metronome-share">
<div className="capability" data-capability="metronome-bars" data-operation="metronome-bars">
    <div className="instrument" id="metronome-tool" ref={cardRef} data-tool-output>
      <div className="instrument__grid">
        <div className="zone zone--tempo">
          <h2 className="zone__title">{ui["tool.tempoZone"]}</h2>
          <div className="readout">
            <div className="readout__row">
              <span className="readout__num" data-bpm-readout>
                {setup.bpm} BPM
              </span>
              <span className="readout__unit">{tempoMarking(setup.bpm)}</span>
            </div>
            <div className="readout__facts">
              <span>{Math.round(60000 / setup.bpm)} ms {ui["tool.perBeat"]}</span>
              <span>{(setup.bpm / 60).toFixed(2)} Hz</span>
              <span>{soundOn ? ui["tool.soundOn"] : ui["tool.soundOff"]}</span>
            </div>
          </div>

          <div className="sliderblock">
            <div className="sliderblock__row">
              <label className="field__label" htmlFor="bpm-slider">
                {ui["tool.sliderLabel"]}
              </label>
              <output className="sliderblock__value" htmlFor="bpm-slider">
                {setup.bpm}
              </output>
            </div>
            <input
              id="bpm-slider"
              className="slider"
              type="range"
              min={BPM_MIN}
              max={BPM_MAX}
              step={1}
              value={setup.bpm}
              onChange={(event) => setBpm(Number(event.target.value))}
            />
          </div>

          <div className="field-row field-row--bpm">
            <div className="field">
              <label className="field__label" htmlFor="bpm-input">
                {ui["tool.bpm"]}
              </label>
              <input
                id="bpm-input"
                name="bpm"
                data-tool-input="bpm"
                className="numfield"
                type="number"
                inputMode="numeric"
                min={BPM_MIN}
                max={BPM_MAX}
                value={bpmText}
                onChange={(event) => {
                  setBpmText(event.target.value);
                  const value = Number(event.target.value);
                  if (event.target.value !== "" && Number.isFinite(value)) setBpm(value);
                }}
                onBlur={() => setBpmText(String(setupRef.current.bpm))}
              />
            </div>
            <div className="stepper" role="group" aria-label={ui["tool.bpm"]}>
              <button type="button" className="stepper__btn" aria-label={ui["tool.slowerBy5"]} onClick={() => setBpm(setup.bpm - 5)}>
                −5
              </button>
              <button type="button" className="stepper__btn" aria-label={ui["tool.slowerBy1"]} onClick={() => setBpm(setup.bpm - 1)}>
                −1
              </button>
              <button type="button" className="stepper__btn" aria-label={ui["tool.fasterBy1"]} onClick={() => setBpm(setup.bpm + 1)}>
                +1
              </button>
              <button type="button" className="stepper__btn" aria-label={ui["tool.fasterBy5"]} onClick={() => setBpm(setup.bpm + 5)}>
                +5
              </button>
            </div>
          </div>
          <div className="transport-slot">
            <div className={`transport${docked ? " transport--docked" : ""}`}>
            <button data-jtbd-action="start" type="button" className="btn btn--primary btn--wide" data-primary onClick={running ? stop : start}>
              {running ? (
                <>
                  <span className="btn__dot" aria-hidden="true" />
                  {ui["tool.stop"]}
                </>
              ) : (
                ui["tool.start"]
              )}
            </button>
            <p className="transport__state" role="status">
              {running
                ? fill(ui["tool.running"], { bar: position.bar, beat: position.beat })
                : ui["tool.ready"]}
            </p>
          </div>
          </div>
          {warning ? (
            <p className="notice" id="bpm-warning" data-bpm-warning role="status">
              {warning}
            </p>
          ) : null}

          <div className={`tapstrip ${tapFocus ? "tapstrip--large" : ""}`}>
            <button type="button" className="tapbtn" data-tap-pad onClick={tap}>
              {ui["tool.tap"]}
            </button>
            <div className="tapstats">
              <span data-tap-count>{fill(ui["tool.taps"], { n: tapCount })}</span>
              {tapCount >= 3 && tapSpread !== null ? (
                <span>{fill(ui["tool.spread"], { n: tapSpread })}</span>
              ) : (
                <span className="field__hint">{ui["tool.tapHint"]}</span>
              )}
            </div>
          </div>

          <div className="field-row field-row--subdivision">
            <div className="field">
              <label className="field__label" htmlFor="subdivision-input">
                {ui["tool.subdivision"]}
              </label>
              <span className="selectwrap">
                <select
                  id="subdivision-input"
                  name="subdivision"
                  data-tool-input="subdivision"
                  className="select"
                  value={setup.subdivision}
                  onChange={(event) =>
                    setSetup((previous) => ({ ...previous, subdivision: event.target.value as SubdivisionKind }))
                  }
                >
                  <option value="none">{ui["tool.optNone"]}</option>
                  <option value="eighth">{ui["tool.optEighth"]}</option>
                  <option value="triplet">{ui["tool.optTriplet"]}</option>
                  <option value="sixteenth">{ui["tool.optSixteenth"]}</option>
                  <option value="swing">{ui["tool.optSwing"]}</option>
                </select>
              </span>
            </div>
            <div className="field">
              <label className="field__label" htmlFor="swing-input">
                {ui["tool.swing"]}
              </label>
              <input
                id="swing-input"
                name="swingpercent"
                data-tool-input="swingpercent"
                className="numfield"
                type="number"
                min={50}
                max={75}
                step={1}
                value={setup.swingPercent}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  if (Number.isFinite(value)) {
                    setSetup((previous) => ({
                      ...previous,
                      swingPercent: Math.min(75, Math.max(50, Math.round(value))),
                    }));
                  }
                }}
              />
              <span className="field__hint">{ui["tool.swingHint"]}</span>
            </div>
          </div>
          <p className="field__hint" data-subdivision-readout>
            {subdivisionText}
          </p>

        </div>

        <div className="zone zone--meter">
          <h2 className="zone__title">{ui["tool.meterZone"]}</h2>
          <div className="readout">
            <span className="readout__num" data-meter-signature>
              {formatSignature(setup.beatsPerBar, setup.denominator)}
              {setup.grouping ? ` · ${setup.grouping}` : ""}
            </span>
          </div>

          <div className="lamps" role="group" aria-label={ui["tool.lamps"]}>
            {setup.beatStates.map((state, index) => (
              <button
                key={index}
                type="button"
                className={`lamp lamp--${state} ${currentBeat === index ? "is-current" : ""}`}
                data-beat-lamp
                data-beat={index + 1}
                aria-label={`${fill(ui["tool.beatLabel"], { n: index + 1 })}: ${stateName(state)}`}
                onClick={() => cycleBeatState(index)}
              >
                <span className="lamp__num">{index + 1}</span>
              </button>
            ))}
          </div>
          <p className="lamps__hint">{ui["tool.lampsHint"]}</p>

          <p className="counter" data-bar-counter>
            {fill(ui["tool.counter"], { bar: position.bar, beat: position.beat })}
          </p>

          <div className="chips" role="radiogroup" aria-label={ui["tool.meters"]}>
            {METER_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className="chip"
                role="radio" aria-checked={
                  setup.beatsPerBar === preset.beats &&
                  setup.denominator === preset.denominator &&
                  setup.grouping === preset.grouping
                }
                onClick={() => applySignature(preset.beats, preset.denominator, preset.grouping)}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="field-row field-row--meter">
            <div className="field">
              <label className="field__label" htmlFor="meter-input">
                {ui["tool.signature"]}
              </label>
              <input
                id="meter-input"
                name="meter"
                data-tool-input="meter"
                className="numfield"
                type="text"
                value={signatureText}
                onChange={(event) => {
                  setSignatureText(event.target.value);
                  const parsed = parseSignature(event.target.value);
                  if (parsed) applySignature(parsed.beats, parsed.denominator, setupRef.current.grouping);
                }}
                onBlur={() => setSignatureText(formatSignature(setupRef.current.beatsPerBar, setupRef.current.denominator))}
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="numerator-input">
                {ui["tool.beats"]}
              </label>
              <input
                id="numerator-input"
                name="numerator"
                data-tool-input="numerator"
                className="numfield"
                type="number"
                min={1}
                max={16}
                value={setup.beatsPerBar}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  if (!Number.isFinite(value) || value < 1 || value > 16) return;
                  applySignature(Math.round(value), setupRef.current.denominator, setupRef.current.grouping);
                }}
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="denominator-input">
                {ui["tool.beatUnit"]}
              </label>
              <span className="selectwrap">
                <select
                  id="denominator-input"
                  name="denominator"
                  data-tool-input="denominator"
                  className="select"
                  value={setup.denominator}
                  onChange={(event) =>
                    applySignature(
                      setupRef.current.beatsPerBar,
                      Number(event.target.value) as Denominator,
                      setupRef.current.grouping,
                    )
                  }
                >
                  <option value={2}>2</option>
                  <option value={4}>4</option>
                  <option value={8}>8</option>
                </select>
              </span>
            </div>
            <div className="field">
              <label className="field__label" htmlFor="grouping-input">
                {ui["tool.grouping"]}
              </label>
              <input
                id="grouping-input"
                name="grouping"
                data-tool-input="grouping"
                className="numfield"
                type="text"
                value={setup.grouping}
                placeholder="2+2+3"
                onChange={(event) => setSetup((previous) => ({ ...previous, grouping: event.target.value }))}
              />
              <span className="field__hint">{ui["tool.groupingHint"]}</span>
            </div>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="tone-every-input">
              {ui["tool.toneEvery"]}
            </label>
            <input
              id="tone-every-input"
              name="changetoneeverybars"
              data-tool-input="changetoneeverybars"
              className="numfield"
              type="number"
              min={0}
              max={32}
              value={setup.toneEveryBars}
              onChange={(event) => {
                const value = Number(event.target.value);
                if (!Number.isFinite(value)) return;
                setSetup((previous) => ({ ...previous, toneEveryBars: Math.min(32, Math.max(0, Math.round(value))) }));
              }}
            />
            <span className="field__hint" data-tone-setting>
              {setup.toneEveryBars > 0
                ? fill(ui["tool.tone"], { n: setup.toneEveryBars })
                : ui["tool.toneSame"]}
            </span>
          </div>
        </div>
      </div>

      <div className="instrument__row">
        <p className="field__hint" data-latency-readout>
          {fill(ui["tool.latencyText"], { n: setup.latencyMs })}
        </p>
        <div className="field">
          <label className="field__label" htmlFor="latency-input">
            {ui["tool.latency"]}
          </label>
          <input
            id="latency-input"
            name="outputdelayms"
            data-tool-input="outputdelayms"
            className="numfield"
            type="number"
            min={0}
            max={200}
            value={setup.latencyMs}
            onChange={(event) => {
              const value = Number(event.target.value);
              if (!Number.isFinite(value)) return;
              setSetup((previous) => ({ ...previous, latencyMs: Math.min(200, Math.max(0, Math.round(value))) }));
            }}
          />
        </div>
        <button type="button" className="btn btn--small" data-calibration-tap onClick={calibrationTap}>
          {ui["tool.calibrationTap"]}
        </button>
      </div>

      <div className="plate">
        <TempoPlate bpm={setup.bpm} />
        <p className="plate__caption">{ui["tool.plateCaption"]}</p>
      </div>

      <div className="instrument__row">
        <span className="field__label">{ui["tool.share"]}</span>
        <code data-share-link>{shareUrl}</code>
        <button type="button" className="btn btn--small" data-share-copy onClick={copyShare}>
          {copied ? ui["tool.copied"] : ui["tool.copyLink"]}
        </button>
        <button
          type="button"
          className="btn btn--small"
          onClick={() => setTheme(theme === "light" ? "dark" : "light")}
          aria-pressed={theme === "dark"}
        >
          {theme === "light" ? ui["tool.themeDark"] : ui["tool.themeLight"]}
        </button>
        <button type="button" className="btn btn--small" onClick={toggleFullscreen}>
          {fullscreen ? ui["tool.exitFullscreen"] : ui["tool.fullscreen"]}
        </button>
      </div>

      <p className="keyhint">{ui["tool.keys"]}</p>

      <details className="more">
        <summary className="btn btn--small">{ui["tool.more"]}</summary>
        <div className="more__body">
          <div className="more__row">
            <div className="field">
              <label className="field__label" htmlFor="timbre-input">
                {ui["tool.timbre"]}
              </label>
              <span className="selectwrap">
                <select
                  id="timbre-input"
                  name="timbre"
                  data-tool-input="timbre"
                  className="select"
                  value={setup.timbre}
                  onChange={(event) =>
                    setSetup((previous) => ({ ...previous, timbre: Number(event.target.value) }))
                  }
                >
                  {TIMBRES.map((tone, index) => (
                    <option key={tone.freq} value={index}>
                      {ui[`tool.timbre.${index}`]}
                    </option>
                  ))}
                </select>
              </span>
            </div>
            <div className="field">
              <label className="field__label" htmlFor="volume-input">
                {ui["tool.volume"]}
              </label>
              <input
                id="volume-input"
                name="volume"
                data-tool-input="volume"
                className="slider"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={setup.volume}
                onChange={(event) =>
                  setSetup((previous) => ({ ...previous, volume: Number(event.target.value) }))
                }
              />
            </div>
          </div>
          <div className="more__row">
            <label className="checkline">
              <input
                type="checkbox"
                name="mute"
                checked={setup.muted}
                onChange={(event) => setSetup((previous) => ({ ...previous, muted: event.target.checked }))}
              />
              <span>{ui["tool.mute"]}</span>
            </label>
            <label className="checkline">
              <input
                type="checkbox"
                name="silentlights"
                checked={setup.silentMode}
                onChange={(event) => setSetup((previous) => ({ ...previous, silentMode: event.target.checked }))}
              />
              <span>{ui["tool.silentLights"]}</span>
            </label>
          </div>
          <div className="more__row">
            <p className="field__hint">{ui["tool.calibrationHint"]}</p>
          </div>
        </div>
      </details>
      {soundBlocked ? (
        <p className="notice" role="status">
          {ui["tool.soundBlocked"]}
        </p>
      ) : null}
    </div>
</div>
</div>
</div>
</div>
</div>
</div>
  );
}

function TempoPlate({ bpm }: { bpm: number }) {
  const min = 40;
  const max = 208;
  const x = (value: number) => 28 + ((Math.min(max, Math.max(min, value)) - min) / (max - min)) * 544;
  const ticks: number[] = [];
  for (let value = min; value <= max; value += 8) ticks.push(value);
  return (
    <svg className="plate__svg" viewBox="0 0 600 76" role="img" aria-label={`Tempo scale, the pointer sits at ${bpm} beats per minute`}>
      <line x1="28" y1="46" x2="572" y2="46" stroke="var(--line-strong)" strokeWidth="2" />
      {ticks.map((value) => (
        <line
          key={value}
          x1={x(value)}
          y1="46"
          x2={x(value)}
          y2={value % 40 === 0 ? 34 : 40}
          stroke="var(--line-strong)"
          strokeWidth="1.5"
        />
      ))}
      {TEMPO_PRESETS.map((preset) => (
        <text key={preset.name} x={x(preset.bpm)} y="64" textAnchor="middle" fontSize="13" fill="var(--ink-soft)">
          {preset.name}
        </text>
      ))}
      <g transform={`translate(${x(bpm)}, 0)`}>
        <path d="M0 4 L8 26 L-8 26 Z" fill="var(--accent)" />
        <line x1="0" y1="26" x2="0" y2="46" stroke="var(--accent)" strokeWidth="3" />
      </g>
    </svg>
  );
}
