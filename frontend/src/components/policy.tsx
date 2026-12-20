import Link from "next/link";
import "./policy.css";

export function Policy({
  privacy = false,
  lead,
  sections,
}: {
  privacy?: boolean;
  lead: string;
  sections: string[][];
}) {
  const page = privacy ? "Privacy policy" : "Terms of use";
  return (
    <main className="policy">
      <header>
        <p className="eyebrow">OrbitCID · Legal</p>
        <h1>{page}</h1>
        <p>{lead}</p>
        <small>
          Updated <time dateTime="2026-12-20">20 December 2026</time>
        </small>
      </header>
      <div className="policy-layout">
        <aside>
          <nav aria-label="On this page">
            <strong>On this page</strong>
            {sections.map(([id, title], i) => (
              <a href={"#" + id} key={id}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                {title}
              </a>
            ))}
          </nav>
        </aside>
        <article>
          {sections.map(([id, title, ...paragraphs], i) => (
            <section id={id} key={id}>
              <h2>
                <span>{String(i + 1).padStart(2, "0")}</span>
                {title}
              </h2>
              {paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </section>
          ))}
          <div className="row-buttons">
            <Link href={privacy ? "/terms" : "/privacy"} className="ink-button">
              {privacy ? "Terms of use" : "Privacy policy"} →
            </Link>
            <Link href="/">Return home</Link>
          </div>
        </article>
      </div>
    </main>
  );
}
