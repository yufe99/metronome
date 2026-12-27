"use client";

import { usePathname } from "next/navigation";
import type { SiteConfig } from "../../lib/site-config";
import AccountButton from "./AccountButton";

/**
 * The shared chrome of the site. The header renders `config.nav` as its one
 * visible strip, the footer renders `config.footerGroups` so every legal
 * route stays reachable. The active link comes from the router, so no page
 * has to pass its own path for `aria-current` to be right.
 */
export function SiteHeader({
  config,
  currentPath,
  route,
}: {
  config: SiteConfig;
  currentPath?: string;
  route?: string;
}) {
  const pathname = usePathname();
  const activePath = currentPath ?? pathname ?? route ?? "/";
  const links = config.nav ?? [];
  const groups = config.navGroups ?? [];
  // Pricing sits last in the nav strip, after the Guides group and right
  // before the Tap tempo CTA / account actions (Alexander, 2026-12-27:
  // second position looked odd). Config order stays untouched.
  const pricingLink = links.find((link) => link.href.replace(/\/+$/, "") === "/pricing");
  const mainLinks = pricingLink ? links.filter((link) => link !== pricingLink) : links;

  const isCurrent = (href: string) => {
    const clean = href.replace(/\/+$/, "");
    const current = activePath.replace(/\/+$/, "");
    return clean === current;
  };

  return (
    <header className="site-header">
      <div className="site-header__inner">
        <a className="brand" href="/">
          {config.brandLogo ? (
            <img
              className="brand-logo"
              src={config.brandLogo}
              alt=""
              width={28}
              height={28}
            />
          ) : (
            <span className="brand__mark" aria-hidden="true" />
          )}
          <span className="brand__name">Metronome</span>
        </a>
        <nav className="nav" aria-label="Primary">
          {mainLinks.map((link) => (
            <a
              key={link.href}
              className="nav__link"
              href={link.href}
              aria-current={isCurrent(link.href) ? "page" : undefined}
            >
              {link.label}
            </a>
          ))}
          {groups.map((group) => (
            <details className="nav-group" key={group.label}>
              <summary className="nav__link">{group.label}</summary>
              <div className="nav-group__menu">
                {group.items.map((item) => (
                  <a
                    key={item.href}
                    className="nav-group__link"
                    href={item.href}
                    aria-current={isCurrent(item.href) ? "page" : undefined}
                  >
                    {item.label}
                  </a>
                ))}
              </div>
            </details>
          ))}
          {pricingLink ? (
            <a
              className="nav__link"
              href={pricingLink.href}
              aria-current={isCurrent(pricingLink.href) ? "page" : undefined}
            >
              {pricingLink.label}
            </a>
          ) : null}
        </nav>
        <a className="header-action" href="/tap-tempo/">
          Tap tempo
        </a>
        <AccountButton />
        <details className="menu-toggle">
          <summary className="btn btn--small">Menu</summary>
          <div className="mobile-nav">
            {mainLinks.map((link) => (
              <a
                key={link.href}
                className="mobile-nav__link"
                href={link.href}
                aria-current={isCurrent(link.href) ? "page" : undefined}
              >
                {link.label}
              </a>
            ))}
            {groups.map((group) => (
              <div className="mobile-nav__group" key={group.label}>
                <span className="mobile-nav__group-label">{group.label}</span>
                {group.items.map((item) => (
                  <a
                    key={item.href}
                    className="mobile-nav__link"
                    href={item.href}
                    aria-current={isCurrent(item.href) ? "page" : undefined}
                  >
                    {item.label}
                  </a>
                ))}
              </div>
            ))}
            {pricingLink ? (
              <a
                className="mobile-nav__link"
                href={pricingLink.href}
                aria-current={isCurrent(pricingLink.href) ? "page" : undefined}
              >
                {pricingLink.label}
              </a>
            ) : null}
            <a
              className="mobile-nav__link"
              href={`/api/auth/google/start?returnTo=${encodeURIComponent(activePath)}`}
            >
              Sign in
            </a>
          </div>
        </details>
      </div>
    </header>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  const groups = config.footerGroups ?? [];
  const note = config.footerNote ?? "";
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
          <div className="footer__group" key={group.title}>
            <h2 className="footer__title">{group.title}</h2>
            <ul className="footer__list">
              {group.links.map((link) => (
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
