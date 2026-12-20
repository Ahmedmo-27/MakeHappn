"use client";

import { useEffect, useState } from "react";

const PLAYLIST_ID = "30TI3KL6mgjAHsE40w27cZ";
const EMBED_SRC = `https://open.spotify.com/embed/playlist/${PLAYLIST_ID}?utm_source=generator&theme=0`;

/** A sidebar button that opens a Spotify playlist player. Closing the panel only hides it, so the music keeps playing. */
export function MusicToggle() {
  const [open, setOpen] = useState(false);
  // The player loads on the first click, so Spotify is never contacted until someone asks for music.
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        className={`theme-toggle music-toggle${open ? " is-open" : ""}`}
        aria-expanded={open}
        aria-controls="music-panel"
        aria-label={open ? "Hide the music player" : "Open the music player"}
        title="Music"
        onClick={() => {
          setLoaded(true);
          setOpen((value) => !value);
        }}
      >
        <svg className="music-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 18V6l10-2v12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="6.5" cy="18" r="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="16.5" cy="16" r="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      </button>
      <div id="music-panel" className="music-panel" data-open={open} role="dialog" aria-label="Music player">
        <div className="music-panel-head">
          <span>Music</span>
          <button type="button" className="music-panel-close" aria-label="Hide the music player" onClick={() => setOpen(false)}>×</button>
        </div>
        {loaded ? (
          <iframe
            title="Spotify playlist"
            src={EMBED_SRC}
            width="100%"
            height="352"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
          />
        ) : null}
        <p className="music-panel-note">Log in to Spotify in this browser to hear full songs. Otherwise it plays 30-second previews.</p>
      </div>
    </>
  );
}
