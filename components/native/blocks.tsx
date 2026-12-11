import type { ReactNode } from "react";

export interface LocalItem {
  title?: string;
  body?: string;
}

export interface LocalTableRow {
  cells?: string[];
  status?: string;
  recordKey?: string;
  observedAt?: string;
  sourceUrl?: string;
}

export interface LocalTable {
  caption?: string;
  columns?: string[];
  rows?: LocalTableRow[];
}

export interface LocalSection {
  id?: string;
  title?: string;
  body?: string;
  items?: LocalItem[];
  steps?: LocalItem[];
  table?: LocalTable;
}

export interface LocalCta {
  label: string;
  href: string;
  primary?: boolean;
  action?: string;
  product?: string;
}

export interface LocalContent {
  title?: string;
  description?: string;
  h1?: string;
  heroText?: string;
  eyebrow?: string;
  ctas?: LocalCta[];
  sections?: LocalSection[];
  faq?: { question: string; answer: string }[];
  closing?: { line: string; action: string };
  lastCheckedAt?: string;
}

function linkParts(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let match = pattern.exec(text);
  let key = 0;
  while (match) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    nodes.push(
      <a key={`l${key}`} href={match[2]}>
        {match[1]}
      </a>,
    );
    key += 1;
    last = match.index + match[0].length;
    match = pattern.exec(text);
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

export function InlineText({ text }: { text?: string }) {
  if (!text) return null;
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, index) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return <strong key={index}>{part.slice(2, -2)}</strong>;
        }
        return <span key={index}>{linkParts(part)}</span>;
      })}
    </>
  );
}

export function SectionView({ section }: { section: LocalSection }) {
  const hasSources = (section.table?.rows ?? []).some((row) => Boolean(row.sourceUrl));
  const checkedOn =
    section.table?.rows?.map((row) => row.observedAt).filter(Boolean).sort().at(-1);

  return (
    <section className="section" id={section.id}>
      <div className="container">
        {section.title ? <h2 className="section__title">{section.title}</h2> : null}
        {section.body ? <p className="section__lede prose"><InlineText text={section.body} /></p> : null}

        {section.items ? (
          <ul className="cards">
            {section.items.map((item, index) => (
              <li className="card" key={`${section.id ?? "item"}-${index}`}>
                {item.title ? <h3 className="card__title">{item.title}</h3> : null}
                {item.body ? <p className="card__body"><InlineText text={item.body} /></p> : null}
              </li>
            ))}
          </ul>
        ) : null}

        {section.steps ? (
          <ol className="steps">
            {section.steps.map((step, index) => (
              <li className="steps__item" key={`${section.id ?? "step"}-${index}`}>
                <h3 className="steps__title">{step.title}</h3>
                {step.body ? <p className="steps__body"><InlineText text={step.body} /></p> : null}
              </li>
            ))}
          </ol>
        ) : null}

        {section.table ? (
          <div className="table-wrap">
            <table className="table">
              {section.table.caption ? <caption>{section.table.caption}</caption> : null}
              {section.table.columns && section.table.columns.length > 0 ? (
                <thead>
                  <tr>
                    {section.table.columns.map((column, index) => (
                      <th key={index} scope="col">
                        {column}
                      </th>
                    ))}
                    {hasSources ? (
                      <th scope="col">Source</th>
                    ) : null}
                  </tr>
                </thead>
              ) : null}
              <tbody>
                {(section.table.rows ?? []).map((row, index) => (
                  <tr key={index}>
                    {(row.cells ?? []).map((cell, cellIndex) => (
                      <td key={cellIndex}>
                        <InlineText text={cell} />
                      </td>
                    ))}
                    {hasSources ? (
                      <td>
                        {row.sourceUrl ? (
                          <a href={row.sourceUrl} rel="noreferrer noopener" target="_blank">
                            Source
                          </a>
                        ) : null}
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
            {hasSources && checkedOn ? (
              <p className="table__checked">
                Checked on <time dateTime={checkedOn}>{checkedOn}</time>.
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export function FaqView({ faq }: { faq?: { question: string; answer: string }[] }) {
  if (!faq || faq.length === 0) return null;
  return (
    <section className="section section--surface" id="faq">
      <div className="container">
        <h2 className="section__title">Questions</h2>
        <div className="faq">
          {faq.map((item, index) => (
            <details className="faq__item" key={index}>
              <summary className="faq__q">{item.question}</summary>
              <div className="faq__a">
                <p>
                  <InlineText text={item.answer} />
                </p>
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CtaRow({
  ctas,
  primaryClass = "btn btn--primary",
  quietClass = "btn btn--quiet",
}: {
  ctas?: LocalCta[];
  primaryClass?: string;
  quietClass?: string;
}) {
  if (!ctas || ctas.length === 0) return null;
  return (
    <div className="band__meta">
      {ctas.map((cta, index) => (
        <a
          key={`${cta.href}-${index}`}
          className={cta.primary ? primaryClass : quietClass}
          href={cta.href}
        >
          {cta.label}
        </a>
      ))}
    </div>
  );
}
