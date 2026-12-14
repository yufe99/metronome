"use client";

import { useState } from "react";
import {
  BPM_MAX,
  BPM_MIN,
  clampBpm,
  clampReason,
  tempoMarking,
} from "../../../lib/metronome/engine";

/**
 * The BPM to MS converter: the site's own timing engine given this page's
 * input (a BPM) and result (how long one beat lasts, dotted and triplet, in
 * milliseconds). It is arithmetic, not a second tool — the same division the
 * metronome uses to schedule a beat, rendered with the tool's own readout.
 */
export default function BpmToMsConverter() {
  const [raw, setRaw] = useState("120");
  const empty = raw.trim() === "";
  const value = clampBpm(Number(raw));
  const reason = empty ? null : clampReason(Number(raw));
  const straight = Math.round((60 / value) * 1000);
  const dotted = Math.round((straight * 3) / 2);
  const triplet = Math.round(straight / 3);

  return (
    <div className="instrument">
      <div className="instrument__grid">
        <div className="zone zone--tempo">
          <div className="field-row field-row--bpm">
            <div className="field">
              <label className="field__label" htmlFor="bpm-to-ms-number">
                BPM
              </label>
              <input
                id="bpm-to-ms-number"
                className="numfield"
                type="number"
                inputMode="numeric"
                min={BPM_MIN}
                max={BPM_MAX}
                step={1}
                value={raw}
                data-tool-input="bpm"
                data-state={reason ? "invalid" : empty ? "empty" : "ok"}
                onChange={(event) => setRaw(event.target.value)}
                aria-invalid={reason ? true : undefined}
                aria-describedby={reason ? "bpm-to-ms-error" : undefined}
              />
              {reason ? (
                <p className="field__error" id="bpm-to-ms-error" role="alert">
                  {reason}
                </p>
              ) : empty ? (
                <p className="field__hint" id="bpm-to-ms-hint">
                  Enter a BPM between {BPM_MIN} and {BPM_MAX}.
                </p>
              ) : null}
            </div>
          </div>

          <div className="readout" data-tool-output>
            <span className="readout__row">
              <span className="readout__num">{empty ? "—" : straight}</span>
              <span className="readout__unit">ms per beat</span>
              <span className="readout__mark">{tempoMarking(value)}</span>
            </span>
            {empty ? null : (
              <span className="readout__facts">
                <span>
                  Dotted: <b>{dotted} ms</b>
                </span>
                <span>
                  Triplet: <b>{triplet} ms</b>
                </span>
                <span>
                  At {value} BPM, one beat lasts {straight} ms — the base for
                  every figure above.
                </span>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
