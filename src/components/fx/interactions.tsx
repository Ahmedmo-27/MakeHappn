"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Site-wide interaction layer. Progressive enhancement only: every effect is
 * cosmetic, so pages render and work fully without it.
 *  - count-up: numeric KPIs roll up briefly when they scroll into view
 */
const COUNT = "[data-countup], .kpi-value, .stat";

// Streamed (Suspense) content is server HTML until React hydrates it; changing its
// text before then causes a hydration mismatch, so only touch nodes React owns.
const hydrated = (el: Element) => Object.keys(el).some((k) => k.startsWith("__reactFiber"));

export function Interactions() {
  const pathname = usePathname();

  // Count-up numbers (re-scanned on every navigation and DOM change)
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const seen = new WeakSet<Element>();

    const animate = (el: Element, tries = 0) => {
      if (!el.isConnected) return;
      if (!hydrated(el)) {
        if (tries < 120) setTimeout(() => animate(el, tries + 1), 50);
        return;
      }
      const node = [...el.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && /\d/.test(n.nodeValue ?? ""));
      if (!node) return;
      const original = node.nodeValue ?? "";
      const match = original.match(/-?[\d,]+(\.\d+)?/);
      if (!match) return;
      const target = parseFloat(match[0].replace(/,/g, ""));
      if (!Number.isFinite(target) || target === 0) return;
      const decimals = match[1] ? match[1].length - 1 : 0;
      const grouped = match[0].includes(",");
      const fmt = (v: number) =>
        grouped
          ? v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
          : v.toFixed(decimals);
      const start = performance.now();
      const duration = 800;
      const step = (now: number) => {
        // Stop if React has re-rendered this node with different text
        if (!node.isConnected) return;
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 4);
        node.nodeValue = original.replace(match[0], fmt(target * eased));
        if (t < 1) requestAnimationFrame(step);
        else node.nodeValue = original;
      };
      requestAnimationFrame(step);
    };

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            io.unobserve(entry.target);
            animate(entry.target);
          }
        }
      },
      { threshold: 0.4 },
    );

    const scan = () => {
      document.querySelectorAll(COUNT).forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        io.observe(el);
      });
    };
    scan();
    const mo = new MutationObserver(() => scan());
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [pathname]);

  return null;
}
