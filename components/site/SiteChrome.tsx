import type { SiteConfig } from "../../lib/site-config";

interface NavLink {
  label: string;
  href: string;
}

interface FooterGroup {
  title?: string;
  label?: string;
  links?: { label: string; href: string }[];
}

function navLinks(config: SiteConfig): NavLink[] {
  return ((config as unknown as { nav?: NavLink[] }).nav ?? []) as NavLink[];
}

function footerGroups(config: SiteConfig): FooterGroup[] {
  return ((config as unknown as { footerGroups?: FooterGroup[] }).footerGroups ?? []) as FooterGroup[];
}

function brandLogo(config: SiteConfig): string {
  return ((config as unknown as { brandLogo?: string }).brandLogo ?? "") as string;
}

function footerNote(config: SiteConfig): string {
  return ((config as unknown as { footerNote?: string }).footerNote ?? "") as string;
}

function isCurrent(href: string, route: string): boolean {
  const clean = href.replace(/\/+$/, "");
  const current = route.replace(/\/+$/, "");
  if (clean === "") return current === "";
  return clean === current;
}

export function SiteHeader({ config, route = "/" }: { config: SiteConfig; route?: string }) {
  const links = navLinks(config);
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <a className="brand" href="/">
          {brandLogo(config) ? (
            <img className="brand__mark" src={brandLogo(config)} alt="" width={28} height={28} />
          ) : (
            <span className="brand__mark" aria-hidden="true" />
          )}
          <span className="brand__name">Metronome</span>
        </a>
        <nav className="nav" aria-label="Primary">
          {links.map((link) => (
            <a
              key={link.href}
              className="nav__link"
              href={link.href}
              aria-current={isCurrent(link.href, route) ? "page" : undefined}
            >
              {link.label}
            </a>
          ))}
        </nav>
        <a className="header-action" href="/tap-tempo/">
          Tap tempo
        </a>
        <details className="menu-toggle">
          <summary className="btn btn--small">Menu</summary>
          <div className="mobile-nav">
            {links.map((link) => (
              <a
                key={link.href}
                className="mobile-nav__link"
                href={link.href}
                aria-current={isCurrent(link.href, route) ? "page" : undefined}
              >
                {link.label}
              </a>
            ))}
          </div>
        </details>
      </div>
    </header>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  const groups = footerGroups(config);
  const note = footerNote(config);
  return (
    <footer className="site-footer">
      <div className="container footer__grid">
        <div className="footer__brand">
          <span className="brand__name">Metronome</span>
          <p className="footer__blurb">
            A metronome that runs in your browser. No account, no ads, and the click never leaves the page.
          </p>
        </div>
        {groups.map((group) => (
          <div className="footer__group" key={group.title ?? group.label ?? ""}>
            <h2 className="footer__title">{group.title ?? group.label}</h2>
            <ul className="footer__list">
              {(group.links ?? []).map((link) => (
                <li key={link.href}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="container footer__bottom">
        {note ? <p className="footer__note">{note}</p> : null}
        <p className="footer__note">
          Built with <a href="https://shipsite.ai">ShipSite</a>
        </p>
      </div>
    </footer>
  );
}

export function SkipLink() {
  return (
    <a className="skip-link" href="#main">
      Skip to the metronome
    </a>
  );
}
