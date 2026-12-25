import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Play } from 'lucide-react';
import type { Dictionary } from '@/i18n/locales/types';

interface Props {
  src: string;
  live: Dictionary['live'];
  sourceUrl: string;
}

/**
 * Direct Fnugg media only. Do not assign the video URL before user intent:
 * even metadata preloading can be expensive with phone-recorded MOV files.
 * Keep the original post text and a source link available on playback failure.
 */
export default function FnuggPostVideoPlayer({ src, live, sourceUrl }: Props) {
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const sourceLinkRef = useRef<HTMLAnchorElement>(null);

  const start = () => {
    // Attach the source during the user's actual click so mobile browsers
    // can allow playback with sound. No autoplay attribute or timer.
    flushSync(() => setStarted(true));
    const video = videoRef.current;
    if (!video) return;
    video.focus();
    // A policy-related play() rejection is not necessarily a media error.
    // Keep native controls available; onError handles genuine media failures.
    void video.play().catch(() => {});
  };

  return (
    <div className="space-y-2">
      <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-neutral-900">
        {!started && !failed && (
          <button
            type="button"
            onClick={start}
            className="absolute inset-0 flex min-h-11 w-full flex-col items-center justify-center gap-3 p-4 text-center font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-white"
          >
            <Play className="h-10 w-10" aria-hidden="true" />
            {live.videoPlay}
          </button>
        )}
        {started && !failed && (
          <video
            ref={videoRef}
            src={src}
            controls
            playsInline
            preload="none"
            aria-label={live.videoLabel}
            tabIndex={0}
            className="block h-full w-full object-contain focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-white"
            onError={() => {
              const hadFocus = document.activeElement === videoRef.current;
              setFailed(true);
              if (hadFocus) sourceLinkRef.current?.focus();
            }}
          />
        )}
        {failed && (
          <p role="status" className="absolute inset-0 flex items-center justify-center p-4 text-center text-white">
            {live.videoUnavailable}
          </p>
        )}
      </div>
      <a ref={sourceLinkRef} href={sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-base font-semibold text-secondary underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 rounded-sm">
        {live.videoOnFnugg}
      </a>
    </div>
  );
}
