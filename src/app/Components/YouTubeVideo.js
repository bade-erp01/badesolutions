"use client";

// A YouTube video that loads only when the visitor presses play (a "facade").
//
// Before the click the page has no YouTube player at all: no iframe, no player
// script (about 1 MB), no cookies. It shows the video's thumbnail and a play
// button, both in the server-rendered HTML:
//   - the thumbnail is WebP from YouTube's image CDN (8-17 KB), sized by srcset
//     so phones get the small one; a JPG fallback covers old browsers;
//   - loading="lazy": a visitor who never scrolls to it doesn't download it;
//   - the box keeps a 16:9 shape (aspect-video) before and after the click, so
//     nothing moves when the image or the player arrives.
// Hovering or focusing the button warms up the connection to YouTube, so the
// player starts faster on click. The click only flips state and swaps in the
// iframe (youtube-nocookie.com, autoplay), which keeps it cheap for INP.
// Until React has loaded, the button is a plain link to the video on YouTube.
//
// The two YouTube hosts are allowed in src/lib/security/csp.js (img-src, frame-src).

import { useState } from "react";

const PLAYER_ORIGIN = "https://www.youtube-nocookie.com";

// YouTube's thumbnail sizes. hq and sd are 4:3 with black bars, which
// object-cover crops off inside the 16:9 box.
const THUMBS = [
  ["hqdefault", 480],
  ["sddefault", 640],
  ["maxresdefault", 1280],
];
const SIZES = "(min-width: 56rem) 56rem, 100vw"; // the box is at most max-w-4xl (56rem) wide

let warmed = false;
function warmUpPlayer() {
  if (warmed || typeof document === "undefined") return;
  warmed = true;
  for (const href of [PLAYER_ORIGIN, "https://www.google.com", "https://i.ytimg.com"]) {
    const link = document.createElement("link");
    link.rel = "preconnect";
    link.href = href;
    link.crossOrigin = "anonymous";
    document.head.append(link);
  }
}

/** `portrait`: a tall (9:16) video. `poster`: our own cover picture (YouTube's covers are wide, with bars at the sides of a tall video). */
export default function YouTubeVideo({ id, title, portrait = false, poster }) {
  const [playing, setPlaying] = useState(false);

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl bg-zinc-900 shadow-xl ring-1 ring-zinc-900/10 ${portrait ? "aspect-[9/16]" : "aspect-video"}`}>
      {playing ? (
        <iframe
          src={`${PLAYER_ORIGIN}/embed/${id}?autoplay=1&rel=0&modestbranding=1`}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      ) : (
        <a
          href={`https://www.youtube.com/watch?v=${id}`}
          role="button"
          onClick={(e) => {
            e.preventDefault();
            setPlaying(true);
          }}
          onKeyDown={(e) => {
            // role="button" promises Space works too (links only answer Enter)
            if (e.key === " ") {
              e.preventDefault();
              setPlaying(true);
            }
          }}
          onPointerEnter={warmUpPlayer}
          onFocus={warmUpPlayer}
          aria-label={`Play video: ${title}`}
          className="group absolute inset-0 block h-full w-full cursor-pointer"
        >
          {poster ? (
            <img
              src={poster}
              alt=""
              width={portrait ? 720 : 1280}
              height={portrait ? 1280 : 720}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition-opacity group-hover:opacity-90"
            />
          ) : (
          <picture>
            <source
              type="image/webp"
              srcSet={THUMBS.map(([name, w]) => `https://i.ytimg.com/vi_webp/${id}/${name}.webp ${w}w`).join(", ")}
              sizes={SIZES}
            />
            {/* plain <img>: the thumbnail is already sized on YouTube's CDN */}
            <img
              src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}
              srcSet={THUMBS.map(([name, w]) => `https://i.ytimg.com/vi/${id}/${name}.jpg ${w}w`).join(", ")}
              sizes={SIZES}
              alt=""
              width={1280}
              height={720}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition-opacity group-hover:opacity-90"
            />
          </picture>
          )}
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg transition-transform group-hover:scale-110 group-focus-visible:scale-110 sm:h-20 sm:w-20">
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="ml-1 h-7 w-7 sm:h-9 sm:w-9">
                <path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l10.9-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14z" />
              </svg>
            </span>
          </span>
        </a>
      )}
    </div>
  );
}
