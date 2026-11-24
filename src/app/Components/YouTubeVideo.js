"use client";

// A YouTube video that loads only when the visitor presses play.
//
// Until then it's just the video's thumbnail and a play button, so the page
// doesn't download YouTube's player (about 1 MB of script) for every visitor.
// The player comes from youtube-nocookie.com (no tracking cookies until play).
// Both hosts are allowed in src/lib/security/csp.js (img-src, frame-src).

import { useState } from "react";

export default function YouTubeVideo({ id, title }) {
  const [playing, setPlaying] = useState(false);

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-zinc-900 shadow-xl ring-1 ring-zinc-900/10">
      {playing ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1`}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          aria-label={`Play video: ${title}`}
          className="group absolute inset-0 h-full w-full cursor-pointer"
        >
          {/* plain <img>: the thumbnail is on YouTube's CDN and needs no resizing */}
          <img
            src={`https://i.ytimg.com/vi/${id}/maxresdefault.jpg`}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition-opacity group-hover:opacity-90"
          />
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg transition-transform group-hover:scale-110 group-focus-visible:scale-110 sm:h-20 sm:w-20">
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="ml-1 h-7 w-7 sm:h-9 sm:w-9">
                <path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l10.9-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14z" />
              </svg>
            </span>
          </span>
        </button>
      )}
    </div>
  );
}
