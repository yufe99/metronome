import re

TOOL = "components/native/metronome/MetronomeTool.tsx"
HOME = "components/native/HomePage.tsx"
CSS = "app/globals.css"
STR = "lib/ui-strings.ts"

tool = open(TOOL, encoding="utf-8").read()
tokens = set()
for m in re.finditer(r'className=(?:"([^"]*)"|\{`([^`]*)`\})', tool):
    for group in m.groups():
        if not group:
            continue
        for t in re.split(r"[\s{}$]+", group):
            if t and re.fullmatch(r"[a-zA-Z0-9_\-]+", t):
                tokens.add(t)


def pick(*subs, exclude=()):
    for t in sorted(tokens):
        if all(s in t for s in subs) and not any(e in t for e in exclude):
            return t
    return None


num = pick("num", exclude=("numfield", "numstep"))
facts = pick("facts")
zone_title = pick("title", "zone")
lamps_hint = pick("lamps", "hint")
lamps = pick("lamps", exclude=("hint",))
bpm_row = pick("bpm")
meter_row = pick("meter", exclude=("meter__",))
transport = pick("transport")
tapstrip = pick("tap")
slider = pick("slider")
plate = pick("plate")
more = pick("more")
readout = pick("readout")
zone = pick("zone", exclude=("title",))
print("tokens:", {k: v for k, v in dict(
    num=num, facts=facts, zone_title=zone_title, lamps_hint=lamps_hint,
    lamps=lamps, bpm_row=bpm_row, meter_row=meter_row, transport=transport,
    tapstrip=tapstrip, slider=slider, plate=plate, more=more,
    readout=readout, zone=zone).items()})

css = open(CSS, encoding="utf-8").read()
if "compact tool card" not in css:
    rules = []

    def rule(selector, body):
        rules.append("%s {\n%s\n}" % (selector, body))

    rule(".instrument__grid", "  gap: 16px 20px;")
    if zone:
        rule("." + zone, "  gap: 10px;")
    if zone_title:
        rule("." + zone_title, "  font-size: 13px;")
    if readout:
        rule("." + readout,
             "  flex-direction: row;\n  align-items: baseline;\n"
             "  gap: 14px;\n  flex-wrap: wrap;")
    if num:
        rule("." + num, "  font-size: 46px;\n  line-height: 1;")
    if facts:
        rule("." + facts, "  font-size: 14px;")
    if lamps_hint:
        rule("." + lamps_hint, "  margin: 2px 0 0;\n  font-size: 13px;")
    if transport:
        rule("." + transport, "  gap: 8px;")
    if tapstrip:
        rule("." + tapstrip, "  gap: 8px;")
    if bpm_row:
        rule("." + bpm_row, "  flex-wrap: nowrap;")
    if meter_row:
        rule("." + meter_row,
             "  display: grid;\n  grid-template-columns: repeat(3, minmax(0, 1fr));\n"
             "  gap: 10px;\n  align-items: end;")
    if more:
        rule("." + more, "  grid-column: 3;")
    if plate:
        rule("." + plate, "  margin-top: 12px;\n  padding-top: 8px;")
        rule("." + plate + " svg", "  max-height: 104px;")
    rules.append(""".numfield,
.select {
  height: 44px;
}

.tapbtn {
  min-height: 44px;
}""")
    rules.append("""@media (min-width: 1100px) {
  .band {
    padding: clamp(24px, 2.6vw, 36px) 0 clamp(30px, 3.4vw, 48px);
  }
  .band__photo {
    height: 150px;
  }
  .band h1 {
    font-size: clamp(30px, 3.4vw, 44px);
  }
  .band__lede {
    font-size: 17px;
  }
  .tool-section {
    padding-top: 22px;
  }
}""")
    phone = [""".band {
  padding: 20px 0 24px;
}
.band h1 {
  font-size: 30px;
}
.band__photo {
  display: none;
}
.readout {
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}
.readout__num {
  font-size: 40px;
}"""]
    if zone:
        phone.append("." + zone + " {\n  display: flex;\n  flex-direction: column;\n}")
    if zone_title:
        phone.append("." + zone_title + " { order: 1; }")
    if slider:
        phone.append("." + slider + " { order: 2; }")
    if bpm_row:
        phone.append("." + bpm_row + " { order: 3; }")
    if transport:
        phone.append("." + transport + " { order: 4; }")
    if readout:
        phone.append("." + readout + " { order: 5; }")
    if tapstrip:
        phone.append("." + tapstrip + " { order: 6; }")
    if more:
        phone.append("." + more + " { grid-column: auto; }")
    rules.append("@media (max-width: 860px) {\n" + "\n".join(phone) + "\n}")
    css = css + "\n\n/* ---------- compact tool card ---------- */\n" + "\n\n".join(rules) + "\n"
    open(CSS, "w", encoding="utf-8").write(css)
    print("css appended")
else:
    print("css already patched")

# ---- home page: one primary button only (the tool's Start); the band CTA
# becomes a quiet link that jumps to the tool.
home = open(HOME, encoding="utf-8").read()
if 'id="metronome"' not in home:
    if 'className="tool-section"' in home:
        home = home.replace('className="tool-section"',
                            'id="metronome" className="tool-section"', 1)
    else:
        home = home.replace("<MetronomeTool",
                            '<span id="metronome" className="anchor-target" />\n      <MetronomeTool', 1)
    print("home anchor added")
if 'primaryClass="btn btn--quiet"' not in home:
    home = home.replace(
        "ctas={page.ctas}",
        'ctas={page.ctas?.map((cta) => (cta.primary ? { ...cta, href: "#metronome" } : cta))}\n        primaryClass="btn btn--quiet"',
        1)
    print("home cta quieted")
open(HOME, "w", encoding="utf-8").write(home)

# ---- ui strings the tool needs
strings = open(STR, encoding="utf-8").read()
needed = {
    "tool.outOfRange": "BPM above 1000 is out of range \u2014 using 1000.",
    "tool.underRange": "BPM below 10 is out of range \u2014 using 10.",
    "tool.resetBars": "Reset the bar count",
    "tool.resetMeter": "Reset the meter to 4/4",
    "tool.resetSubdivision": "Reset the subdivision",
    "tool.copied": "Copied the link",
}
for key, value in needed.items():
    if '"%s"' % key not in strings:
        strings = strings.replace('  "tool.', '  "%s": "%s",\n  "tool.' % (key, value), 1)
        print("added", key)
open(STR, "w", encoding="utf-8").write(strings)
print("done")
