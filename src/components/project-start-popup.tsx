"use client";

import { useEffect, useSyncExternalStore } from "react";
import { ProjectStartItems, type ProjectToStart } from "@/components/project-start-items";

const STORAGE_KEY = "mh-start-popup-dismissed";
const EVENT = "mh-start-popup";

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  return () => window.removeEventListener(EVENT, onChange);
}

/** Shows once per browser session when a project lead has approved projects waiting to be planned. */
export function ProjectStartPopup({ items }: { items: ProjectToStart[] }) {
  const ids = items.map((item) => item.id).join(",");
  // On the server this counts as dismissed, so the dialog only appears after hydration.
  const dismissed = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return sessionStorage.getItem(STORAGE_KEY) ?? "";
      } catch {
        return "";
      }
    },
    () => ids,
  );
  const open = ids !== "" && dismissed !== ids;

  function dismiss() {
    try {
      sessionStorage.setItem(STORAGE_KEY, ids);
    } catch {
      /* Private browsing can block storage; the dialog then returns on the next visit. */
    }
    window.dispatchEvent(new Event(EVENT));
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // dismiss only reads `ids`, which is already a dependency through `open`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, ids]);

  if (!open) return null;
  return (
    <div className="dialog-backdrop" onClick={dismiss}>
      <div className="dialog start-dialog" role="dialog" aria-modal="true" aria-labelledby="start-popup-title" onClick={(event) => event.stopPropagation()}>
        <div className="start-burst" aria-hidden="true">
          {Array.from({ length: 18 }, (_, i) => (
            <i key={i} style={{ "--a": `${i * 20}deg`, "--d": `${70 + (i % 4) * 22}px`, "--t": `${(i % 5) * 40}ms`, "--c": i % 3 } as React.CSSProperties} />
          ))}
        </div>
        <div className="start-head">
          <span className="start-badge" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" fill="currentColor" /></svg>
          </span>
          <div>
            <p className="kicker">You are the project lead</p>
            <h2 id="start-popup-title">{items.length === 1 ? "A new project is ready" : `${items.length} new projects are ready`}</h2>
          </div>
        </div>
        <ol className="start-steps" aria-label="What happens next">
          <li><span>1</span>Start project planning</li>
          <li><span>2</span>Set up the project</li>
        </ol>
        <ProjectStartItems items={items} />
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={dismiss}>Later</button>
        </div>
      </div>
    </div>
  );
}
