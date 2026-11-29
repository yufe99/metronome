"""One layout pass for the metronome tool.

1. The three extra capability panels sit inside a closed <details>, so a visitor
   (and the QA press) cannot reach them: open the disclosure.
2. The Maelzel plate printed every tempo word on one linear scale, so the words
   collided: drop the words from the SVG and print them as a legend row under
   the plate, with the current marking lit.
3. The plate moves into the tempo panel, so the signature scale sits with the
   tempo it measures and the tempo panel becomes the dominant first-screen
   object.
"""
import re
import sys

TOOL = "components/native/metronome/MetronomeTool.tsx"
CSS = "app/globals.css"

tool = open(TOOL, encoding="utf-8").read()
notes = []


def need(cond, message):
    if not cond:
        sys.exit("patch aborted: " + message)


# ---------------------------------------------------------------- 1. details
need('<details className="more">' in tool, "details opener not found")
tool = tool.replace('<details className="more">', '<details className="more" open>', 1)
notes.append("more-options disclosure opens by default")

# ------------------------------------------------- 2. plate words -> legend
words = re.findall(r"<text[^>]*>\s*\{mark\.name\}\s*</text>", tool)
need(len(words) >= 5, "expected the tempo words in the plate svg, found %d" % len(words))
tool = re.sub(r"[ \t]*<text[^>]*>\s*\{mark\.name\}\s*</text>\s*\n", "", tool)

legend = """        <ul className="plate__legend">
          {TEMPO_MARKS.map((mark) => (
            <li
              key={mark.name}
              className={setup.bpm >= mark.min && setup.bpm <= mark.max ? "is-current" : undefined}
            >
              {mark.name}
            </li>
          ))}
        </ul>
"""
need('<p className="plate__caption">' in tool, "plate caption not found")
tool = tool.replace('        <p className="plate__caption">', legend + '        <p className="plate__caption">', 1)
notes.append("tempo words moved out of the svg into a legend row")

# ------------------------------------------------------- 3. plate -> tempo panel
m = re.search(r"\n      <div className=\"plate\">.*?\n      </div>\n", tool, re.S)
need(m is not None, "plate block not found")
plate = m.group(0)
tool = tool.replace(plate, "\n", 1)

i = tool.index('className="zone zone--tempo"')
j = tool.index("</section>", i)
indented = "".join(
    ("    " + line if line.strip() else line) for line in plate.splitlines(keepends=True)
)
tool = tool[:j] + indented.rstrip("\n") + "\n" + tool[j:]
notes.append("plate now sits inside the tempo panel")

open(TOOL, "w", encoding="utf-8").write(tool)

# ------------------------------------------------------------------- css pass
css = open(CSS, encoding="utf-8").read()
block = """
/* ---------- one layout pass: the tool leads the first screen ---------- */

@media (min-width: 1101px) {
  .band {
    padding: 18px 0 14px;
  }
  .band h1 {
    font-size: clamp(30px, 3.2vw, 44px);
    max-width: 20ch;
  }
  .band__lede {
    font-size: 17px;
    max-width: 62ch;
  }
  .band__photo {
    height: 150px;
  }
  .instrument__grid {
    grid-template-columns: minmax(0, 1.9fr) minmax(0, 1fr) minmax(0, 0.8fr);
    gap: 18px 22px;
  }
}

@media (max-width: 860px) {
  .band {
    padding: 12px 0 10px;
  }
  .band h1 {
    font-size: 26px;
  }
  .band__lede {
    font-size: 14.5px;
  }
  .band__photo {
    height: 108px;
  }
  .band__meta {
    display: none;
  }
  .instrument__grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
  }
}

/* the extra panels are a full-width row under the three main panels */
.more {
  grid-column: 1 / -1;
}
.more__body {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 16px;
  align-items: start;
}

/* the tempo words the plate used to print on top of each other */
.plate__legend {
  display: flex;
  flex-wrap: wrap;
  gap: 3px 16px;
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
  font-size: 13px;
  line-height: 1.35;
  color: var(--ink-soft);
}
.plate__legend .is-current {
  color: var(--accent);
  font-weight: 600;
}
"""
if "one layout pass: the tool leads" not in css:
    css = css.rstrip("\n") + "\n" + block
    open(CSS, "w", encoding="utf-8").write(css)
    notes.append("layout css pass appended")

for note in notes:
    print("ok:", note)
