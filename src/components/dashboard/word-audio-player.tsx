import { Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { useEffect, useRef, useState } from "react";

function formatTime(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

/**
 * WordAudioPlayer — Inline play/pause + progress bar for a single audio URL.
 * Mirrors the mobile expo-audio player with HTML5 Audio.
 */
export default function WordAudioPlayer({ audioUrl }: { audioUrl: string }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    if (!audioRef.current || !audioUrl) return;

    const audio = audioRef.current;

    const handleLoadedMetadata = () => {
      setDuration(audio.duration || 0);
      setLoaded(true);
      setHasError(false);
    };
    const handleTimeUpdate = () => setCurrentTime(audio.currentTime);
    const handleEnded = () => setPlaying(false);
    const handleError = () => setHasError(true);

    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("error", handleError);

    audio.load();

    return () => {
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("error", handleError);
    };
  }, [audioUrl]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !loaded || hasError) return;

    if (playing) {
      audio.play().catch(() => setPlaying(false));
    } else {
      audio.pause();
    }
  }, [playing, loaded, hasError]);

  function handleToggle() {
    if (!audioUrl || hasError || !loaded) return;
    if (playing) {
      audioRef.current?.pause();
    } else {
      const audio = audioRef.current;
      if (audio && duration > 0 && currentTime >= duration) {
        audio.currentTime = 0;
      }
      audio?.play().catch(() => setHasError(true));
    }
    setPlaying(!playing);
  }

  function handleSeek(e: React.MouseEvent<HTMLDivElement>) {
    const audio = audioRef.current;
    if (!audio || !progressRef.current || duration <= 0) return;
    const rect = progressRef.current.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;
    const newTime = Math.max(0, Math.min(duration, percent * duration));
    audio.currentTime = newTime;
    setCurrentTime(newTime);
  }

  function handleSeekBy(offsetSec: number) {
    const audio = audioRef.current;
    if (!audio || duration <= 0) return;
    audio.currentTime = Math.max(
      0,
      Math.min(duration, audio.currentTime + offsetSec),
    );
  }

  const progress =
    duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;
  const isDisabled = !loaded || hasError;

  return (
    <div
      className="rounded-lg p-3 flex flex-col gap-3"
      style={{ backgroundColor: "var(--color-surface-alt)" }}
    >
      <audio ref={audioRef} src={audioUrl} preload="metadata">
        <track
          kind="captions"
          srcLang="en"
          label="English captions"
          default
          src="data:text/vtt;charset=utf-8,WEBVTT"
        />
      </audio>

      <div className="flex w-full flex-col items-center gap-2">
        <div
          ref={progressRef}
          onClick={handleSeek}
          className="relative h-1 w-full cursor-pointer rounded overflow-hidden"
          style={{
            backgroundColor: "var(--color-border)",
            opacity: isDisabled ? 0.5 : 1,
          }}
        >
          {!isDisabled && (
            <div
              className="absolute top-0 h-full rounded-full"
              style={{
                width: `${Math.round(progress * 100)}%`,
                backgroundColor: "var(--color-tint)",
              }}
            />
          )}
        </div>

        <div
          className="flex w-full justify-between text-[10px]"
          style={{ color: "var(--color-muted-foreground)" }}
        >
          <span>{formatTime(currentTime)}</span>
          <span>{duration > 0 ? formatTime(duration) : "--:--"}</span>
        </div>

        <div className="flex items-center justify-center gap-6">
          <button
            type="button"
            onClick={() => handleSeekBy(-5)}
            disabled={isDisabled}
            className="rounded-full p-2 transition-opacity hover:bg-black/10"
            style={{
              backgroundColor: "var(--color-surface)",
              opacity: isDisabled ? 0.5 : 1,
            }}
          >
            <SkipBack size={24} style={{ color: "var(--color-foreground)" }} />
          </button>

          <button
            type="button"
            onClick={handleToggle}
            disabled={isDisabled}
            className="flex h-14 w-14 items-center justify-center rounded-full transition-opacity"
            style={{
              backgroundColor: hasError
                ? "var(--color-danger-bg)"
                : "var(--color-tint)",
              opacity: isDisabled ? 0.5 : 1,
            }}
          >
            {playing ? (
              <Pause size={28} color="white" />
            ) : (
              <Play size={28} color="white" />
            )}
          </button>

          <button
            type="button"
            onClick={() => handleSeekBy(5)}
            disabled={isDisabled}
            className="rounded-full p-2 transition-opacity hover:bg-black/10"
            style={{
              backgroundColor: "var(--color-surface)",
              opacity: isDisabled ? 0.5 : 1,
            }}
          >
            <SkipForward
              size={24}
              style={{ color: "var(--color-foreground)" }}
            />
          </button>
        </div>
      </div>

      {hasError && (
        <p
          className="text-center text-xs"
          style={{ color: "var(--color-danger-text)" }}
        >
          Could not load audio. Check your connection and try again.
        </p>
      )}
    </div>
  );
}
