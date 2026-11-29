"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import {
  parseStrategy,
  routeOf,
  ROUTES,
  STRATEGIES,
  STRATEGY_LIST,
  STRATEGY_PARAM,
  withStrategy,
  type Strategy,
} from "@/lib/strategy";

/**
 * Client only so it can mark the current page with aria-current. Pages render it with the
 * strategy they parsed from searchParams (layouts get none), so the server HTML already has
 * the right links and nothing depends on client JavaScript.
 */
export function SiteNav({ strategy }: { strategy: Strategy }) {
  return <NavBar strategy={strategy} path={usePathname()} />;
}

/**
 * For boundaries that get no searchParams (error). useSearchParams suspends during the server
 * render, so the Breakout nav is the fallback until the client resolves the real one.
 */
export function SiteNavFromUrl() {
  return (
    <Suspense fallback={<NavBar strategy="breakout" path={null} />}>
      <UrlNav />
    </Suspense>
  );
}

function UrlNav() {
  return <SiteNav strategy={parseStrategy(useSearchParams().get(STRATEGY_PARAM))} />;
}

function NavBar({ strategy, path }: { strategy: Strategy; path: string | null }) {
  return (
    <nav aria-label="Site" className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-1 gap-y-2 px-4 pt-4 text-sm">
      <Link href={withStrategy("/", strategy)} className="mr-3 font-semibold tracking-tight">
        Paper P&amp;L
      </Link>
      {ROUTES[strategy].map(({ href, label }) => {
        const current = path !== null && (href === "/" ? path === "/" : path.startsWith(href));
        return (
          <Link
            key={href}
            href={withStrategy(href, strategy)}
            aria-current={current ? "page" : undefined}
            className={`rounded-md px-2.5 py-1 ${current ? "bg-chip font-medium" : "text-muted hover:text-foreground"}`}
          >
            {label}
          </Link>
        );
      })}
      <StrategySwitch strategy={strategy} path={path} />
    </nav>
  );
}

/**
 * Two links, not a toggle: each keeps the current page when the other strategy has it, else goes home.
 * Plain anchors on purpose: Next's client router reuses a path's cached <head> across ?strategy=
 * values, which leaves the other book's title on screen. A full load starts with an empty cache.
 */
function StrategySwitch({ strategy, path }: { strategy: Strategy; path: string | null }) {
  return (
    <div
      role="group"
      aria-label="Strategy"
      data-strategy-switch
      className="ml-auto inline-flex rounded-lg border border-line bg-surface p-0.5"
    >
      {STRATEGY_LIST.map((s) => {
        const active = s === strategy;
        return (
          <a
            key={s}
            href={switchHref(s, path)}
            aria-current={active ? "true" : undefined}
            className={`rounded-md px-2.5 py-1 ${active ? "bg-chip font-medium" : "text-muted hover:text-foreground"}`}
          >
            {STRATEGIES[s].label}
          </a>
        );
      })}
    </div>
  );
}

function switchHref(target: Strategy, path: string | null): string {
  const route = path === null ? "/" : routeOf(path);
  const kept = path !== null && ROUTES[target].some((r) => r.href === route) ? path : "/";
  return withStrategy(kept, target);
}
