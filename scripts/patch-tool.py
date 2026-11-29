import re

path = "components/native/metronome/MetronomeTool.tsx"
src = open(path, encoding="utf-8").read()


def rep(old, new, count=1):
    global src
    n = src.count(old)
    assert n == count, (old[:60], n)
    src = src.replace(old, new)


NEW_TEMPO = '''          <h2 className="zone__title">{ui["tool.tempoZone"]}</h2>

          <div className="tempo">
            <div className="tempo__value">
              <label className="field__label" htmlFor="bpm-number">
                {ui["tool.bpm"]}
              </label>
              <input
                id="bpm-number"
                className="numfield numfield--big"
                type="number"
                inputMode="numeric"
                min={BPM_MIN}
                max={BPM_MAX}
                step={1}
                value={bpmText}
                data-tool-input="bpm"
                onChange={(event) => {
                  const raw = event.target.value;
                  setBpmText(raw);
                  const value = Number(raw);
                  if (raw !== "" && Number.isFinite(value)) setBpm(value);
                }}
                onBlur={() => setBpmText(String(setupRef.current.bpm))}
              />
            </div>

            <div className="tempo__slider">
              <input
                className="slider"
                type="range"
                min={BPM_MIN}
                max={BPM_MAX}
                step={1}
                value={setup.bpm}
                aria-label={ui["tool.sliderLabel"]}
                onChange={(event) => setBpm(Number(event.target.value))}
              />
              <div className="stepper" role="group" aria-label={ui["tool.bpm"]}>
                <button
                  type="button"
                  className="stepper__btn"
                  aria-label={ui["tool.slowerBy5"]}
                  onClick={() => nudge(-5)}
                >
                  −5
                </button>
                <button
                  type="button"
                  className="stepper__btn"
                  aria-label={ui["tool.slowerBy1"]}
                  onClick={() => nudge(-1)}
                >
                  −1
                </button>
                <button
                  type="button"
                  className="stepper__btn"
                  aria-label={ui["tool.fasterBy1"]}
                  onClick={() => nudge(1)}
                >
                  +1
                </button>
                <button
                  type="button"
                  className="stepper__btn"
                  aria-label={ui["tool.fasterBy5"]}
                  onClick={() => nudge(5)}
                >
                  +5
                </button>
              </div>
            </div>

            <div className={`tempo__transport ${docked ? "is-docked" : ""}`}>
              <button
                type="button"
                className="btn btn--primary"
                data-primary
                data-jtbd-action="start"
                onClick={toggle}
              >
                {running ? (
                  <svg className="btn__icon" viewBox="0 0 16 16" aria-hidden="true">
                    <rect x="3" y="3" width="10" height="10" rx="1.5" />
                  </svg>
                ) : (
                  <svg className="btn__icon" viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M4 2.6 13 8l-9 5.4z" />
                  </svg>
                )}
                {running ? ui["tool.stop"] : ui["tool.start"]}
              </button>
              <button
                type="button"
                className="tapbtn"
                data-tap-pad
                onClick={tap}
                autoFocus={tapFocus}
              >
                {ui["tool.tap"]}
              </button>
            </div>
          </div>

          <p className="readout__facts" data-bpm-readout>
            <span className="readout__mark">{marking}</span>
            <span>
              {msPerBeat} ms {ui["tool.perBeat"]}
            </span>
            <span>{hz} Hz</span>
            <span>
              {soundState === "on" ? ui["tool.soundOn"] : ui["tool.soundOff"]}
            </span>
            <span data-tap-count>{fill(ui["tool.taps"], { n: tapCount })}</span>
            {tapSpread !== null ? (
              <span>{fill(ui["tool.spread"], { n: tapSpread })}</span>
            ) : null}
          </p>

          <p className="transport__state" role="status">
            {stateText}
          </p>

          {warning ? (
            <p className="notice" data-bpm-warning role="alert">
              {warning}
            </p>
          ) : null}
'''

start = '          <h2 className="zone__title">{ui["tool.tempoZone"]}</h2>'
end = '        </section>\n\n        <section\n          className="zone zone--meter"'
i = src.index(start)
j = src.index(end)
src = src[:i] + NEW_TEMPO + src[j:]

rep(
    '''        <details className="more">
          <summary>{ui["tool.more"]}</summary>
          <div className="more__body">
            <section
              className="capability"
              data-capability="metronome-subdivision"''',
    '''        <section
          className="capability zone--subdivision"
          data-capability="metronome-subdivision"''',
)

rep(
    '''            </section>

            <section
              className="capability"
              data-capability="metronome-latency"''',
    '''            </section>

        <section
          className="capability zone--latency"
          data-capability="metronome-latency"''',
)

rep(
    '''            </section>

            <section
              className="capability"
              data-capability="metronome-share"''',
    '''            </section>

        <section
          className="capability zone--share"
          data-capability="metronome-share"''',
)

rep(
    '''            </section>

            <div className="more__row">''',
    '''            </section>

        <details className="more">
          <summary>{ui["tool.more"]}</summary>
          <div className="more__body">
            <div className="more__row">''',
)

rep('          <p className="lamps__hint">{ui["tool.lampsHint"]}</p>\n', '')

rep('''                y="16"
                textAnchor="middle"
                fontSize="11"''', '''                y="12"
                textAnchor="middle"
                fontSize="11"''')
rep('<polygon points="-6,14 6,14 0,26" fill="var(--accent)" />',
    '<polygon points="-6,22 6,22 0,34" fill="var(--accent)" />')
rep('<line x1="0" y1="14" x2="0" y2="56" stroke="var(--accent)" strokeWidth="2" />',
    '<line x1="0" y1="22" x2="0" y2="56" stroke="var(--accent)" strokeWidth="2" />')

rep('''  return (
    <div
      className="instrument"''', '''  return (
    <>
    <div
      className="instrument"''')
rep('''      <p className="keyhint">{ui["tool.keys"]}</p>
    </div>
  );''', '''    </div>
    <p className="keyhint">{ui["tool.keys"]}</p>
    </>
  );''')

open(path, "w", encoding="utf-8").write(src)
print("tsx patched")

upath = "lib/ui-strings.ts"
ustr = open(upath, encoding="utf-8").read()


def urep(pattern, replacement):
    global ustr
    ustr, n = re.subn(pattern, replacement, ustr, count=1)
    assert n == 1, pattern


urep(r'"tool\.copied":\s*"[^"]*"', '"tool.copied": "Copied the link to your clipboard."')
urep(r'"tool\.ready":\s*"[^"]*"', '"tool.ready": "Ready."')
urep(r'"tool\.running":\s*"[^"]*"', '"tool.running": "Playing."')
open(upath, "w", encoding="utf-8").write(ustr)
print("ui strings patched")

CSS = '''

/* ---------- instrument: one screen holds the whole loop ---------- */

.instrument {
  padding: 16px 18px 14px;
}

.instrument__grid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 14px 18px;
  align-items: start;
}

.zone {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  background: none;
  border: 0;
  padding: 0;
}

.zone--tempo { grid-column: 1 / -1; }
.zone--meter { grid-column: span 4; }
.zone--bars { grid-column: span 2; }
.zone--subdivision { grid-column: span 2; }
.zone--latency { grid-column: span 2; }
.zone--share { grid-column: span 2; }
.more { grid-column: 1 / -1; }

.zone__title {
  font-size: 15px;
  margin: 0;
}

.tempo {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 12px 20px;
  align-items: center;
}

.tempo__value {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.numfield--big {
  width: 116px;
  font-size: 32px;
  font-weight: 700;
  text-align: center;
  padding: 4px 8px;
  font-variant-numeric: tabular-nums;
}

.tempo__slider {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.tempo__transport {
  display: flex;
  gap: 10px;
  align-items: center;
  flex-wrap: wrap;
}

.readout__facts {
  display: flex;
  gap: 14px;
  flex-wrap: wrap;
  font-size: 15px;
  color: var(--ink-soft);
  margin: 0;
}

.readout__mark {
  color: var(--ink);
  font-weight: 600;
}

.transport__state {
  margin: 0;
  font-size: 15px;
  color: var(--ink-soft);
}

.btn__icon {
  width: 13px;
  height: 13px;
  fill: currentColor;
  vertical-align: -1px;
  margin-right: 7px;
}

.lamp {
  transition: transform 150ms ease, background-color 150ms ease, color 150ms ease;
}

.lamp.is-current {
  transform: scale(1.14);
}

.sharelink {
  display: block;
  overflow-wrap: anywhere;
}

.keyhint {
  max-width: 72ch;
  margin: 14px auto 0;
}

@media (max-width: 860px) {
  .instrument__grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }

  .zone--meter,
  .zone--bars,
  .zone--subdivision,
  .zone--latency,
  .zone--share {
    grid-column: 1 / -1;
  }

  .tempo {
    grid-template-columns: minmax(0, 1fr);
  }

  .numfield--big {
    width: 100%;
    font-size: 34px;
  }
}
'''

cpath = "app/globals.css"
css = open(cpath, encoding="utf-8").read()
if "instrument: one screen holds the whole loop" not in css:
    css = css.rstrip() + "\n" + CSS
    open(cpath, "w", encoding="utf-8").write(css)
print("css patched")
