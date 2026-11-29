import re

p = 'components/native/metronome/MetronomeTool.tsx'
s = open(p, encoding='utf-8').read()

# ---- 1. the three extra capability modules become visible (a closed details
#         hid their primary action, so a visitor could not press them).
assert '<details className="more">' in s
s = s.replace('<details className="more">', '<div className="modules">')
s = re.sub(r'\n\s*<summary>\{ui\["tool\.more"\]\}</summary>',
           '\n          <h2 className="modules__title">{ui["tool.more"]}</h2>', s)
assert s.count('</details>') == 1
s = s.replace('</details>', '</div>')

# ---- 2. plate: a log-scale Maelzel strip. The tempo words move out of the
#         drawing into a legend, so no two labels can cover each other.
m = re.search(r'const TEMPO_MARKS[^=]*=\s*\[(.*?)\];', s, re.S)
assert m, 'TEMPO_MARKS not found'
words = re.findall(r'"([A-Za-z]+)"', m.group(1))
assert len(words) >= 5, words
words_js = ', '.join('"%s"' % w for w in words)

constants = '''
const PLATE_MIN = 10;
const PLATE_MAX = 1000;
const PLATE_MAJORS = [10, 20, 30, 50, 70, 100, 140, 200, 280, 400, 600, 1000];
const PLATE_WORDS = [%s];

function plateX(bpm: number): number {
  const value = Math.min(Math.max(bpm, PLATE_MIN), PLATE_MAX);
  const ratio = Math.log(value / PLATE_MIN) / Math.log(PLATE_MAX / PLATE_MIN);
  return 42 + ratio * 816;
}

const PLATE_TICKS: { value: number; x: number; major: boolean }[] = (() => {
  const ticks: { value: number; x: number; major: boolean }[] = [];
  for (let index = 0; index < PLATE_MAJORS.length; index += 1) {
    const start = PLATE_MAJORS[index] ?? PLATE_MIN;
    ticks.push({ value: start, x: plateX(start), major: true });
    const next = PLATE_MAJORS[index + 1];
    if (next === undefined) continue;
    for (const fraction of [0.25, 0.5, 0.75]) {
      const value = start * Math.pow(next / start, fraction);
      ticks.push({ value: Math.round(value), x: plateX(value), major: false });
    }
  }
  return ticks;
})();
''' % words_js

s = s[:m.end()] + constants + s[m.end():]

plate_jsx = '''      <div className="plate">
        <div className="plate__svg">
          <svg
            viewBox="0 0 900 96"
            role="img"
            aria-label={ui["tool.plateCaption"]}
            className="plate__drawing"
          >
            <rect x="0" y="0" width="900" height="96" rx="10" className="plate__face" />
            {PLATE_TICKS.map((tick) => (
              <g key={tick.value}>
                <line
                  x1={tick.x}
                  y1={tick.major ? 22 : 30}
                  x2={tick.x}
                  y2={tick.major ? 62 : 50}
                  className={tick.major ? "plate__tick plate__tick--major" : "plate__tick"}
                />
                {tick.major ? (
                  <text x={tick.x} y="80" textAnchor="middle" className="plate__num">
                    {tick.value}
                  </text>
                ) : null}
              </g>
            ))}
            <line
              x1={plateX(setup.bpm)}
              y1="14"
              x2={plateX(setup.bpm)}
              y2="66"
              className="plate__needle"
            />
            <circle cx={plateX(setup.bpm)} cy="14" r="5" className="plate__needle" />
          </svg>
        </div>
        <ul className="plate__legend">
          {PLATE_WORDS.map((word) => (
            <li
              key={word}
              className={String(marking).includes(word) ? "plate__word is-current" : "plate__word"}
            >
              {word}
            </li>
          ))}
        </ul>
        <p className="plate__caption">{ui["tool.plateCaption"]}</p>
      </div>
'''

start = s.index('<div className="plate">')
cap = s.index('plate__caption', start)
end = s.index('</div>', cap) + len('</div>')
s = s[:start] + plate_jsx + s[end:]

open(p, 'w', encoding='utf-8').write(s)
print('component patched; plate words:', words)

css = '''
/* ---------- the console: three working zones, three always-open modules ---------- */

.modules {
  grid-column: 1 / -1;
  background: var(--sunken);
  border-radius: var(--radius);
  padding: var(--space-4) var(--space-5);
}

.modules__title {
  margin: 0 0 var(--space-3);
  font-size: 15px;
  font-weight: 700;
  color: var(--ink);
}

.more__body {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-4);
  align-items: start;
}

.capability {
  background: var(--surface);
  border: 0;
  border-radius: var(--radius-control);
  padding: var(--space-4);
}

/* ---------- the Maelzel strip and its legend ---------- */

.plate {
  margin-top: var(--space-4);
  background: var(--sunken);
  border-radius: var(--radius);
  padding: var(--space-4) var(--space-5) var(--space-3);
}

.plate__drawing {
  display: block;
  width: 100%;
  height: auto;
}

.plate__face {
  fill: var(--surface);
  stroke: var(--line-strong, var(--line));
  stroke-width: 1;
}

.plate__tick {
  stroke: var(--line-strong, var(--line));
  stroke-width: 1;
}

.plate__tick--major {
  stroke: var(--ink);
  stroke-width: 1.6;
}

.plate__num {
  fill: var(--ink-soft);
  font-size: 13px;
  font-family: var(--font-body);
}

.plate__needle {
  stroke: var(--accent);
  stroke-width: 3;
  stroke-linecap: round;
}

.plate__legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 18px;
  list-style: none;
  margin: var(--space-3) 0 0;
  padding: 0;
}

.plate__word {
  font-size: 13px;
  color: var(--ink-soft);
}

.plate__word.is-current {
  color: var(--accent);
  font-weight: 700;
}

.plate svg {
  max-height: 132px;
}

/* ---------- the opening band leaves the screen to the instrument ---------- */

@media (min-width: 861px) {
  .band { padding: 20px 0 16px; }
  .band__photo { height: 128px; }
  .band h1 { font-size: clamp(28px, 3.1vw, 40px); }
  .band__lede { font-size: 16px; max-width: 58ch; }
  .tool-section { padding-top: 14px; }
}

@media (max-width: 860px) {
  .more__body { grid-template-columns: minmax(0, 1fr); }
  .modules { padding: var(--space-3) var(--space-4); }
  .modules__title { font-size: 14px; }
  .plate { padding: var(--space-3) var(--space-4) var(--space-2); }
  .plate__legend { gap: 3px 14px; }
}
'''
with open('app/globals.css', 'a', encoding='utf-8') as handle:
    handle.write(css)
print('css appended')
