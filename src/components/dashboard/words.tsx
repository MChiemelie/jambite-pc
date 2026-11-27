import { BookOpen } from "lucide-react";
import { AppButton, SurfaceCard } from "@/components/jambite/ui";
import WordAudioPlayer from "./word-audio-player";

interface WordItem {
  word: string;
  pronunciation?: string | null;
  partOfSpeech?: string | null;
  nounType?: string | null;
  meaning?: string | null;
  example?: string | null;
  pubDate?: string | null;
  audioUrl?: string | null;
  link?: string | null;
}

export default function WordOfDayCard({
  words,
  currentIndex,
  onPrevious,
  onNext,
}: {
  words: WordItem[];
  currentIndex: number;
  onPrevious: () => void;
  onNext: () => void;
}) {
  const currentWord = words.length > 0 ? words[currentIndex] : null;

  if (!currentWord) {
    return (
      <SurfaceCard className="h-full flex flex-col items-center justify-center">
        <div className="flex flex-col items-center justify-center gap-1.5 py-6">
          <BookOpen size={32} style={{ color: "var(--color-muted)" }} />
          <p
            className="text-center text-sm"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            Word of the day is not available right now.
          </p>
        </div>
      </SurfaceCard>
    );
  }

  return (
    <SurfaceCard className="h-full">
      <div className="flex flex-col gap-4 justify-between h-full">
        <div className="flex flex-row items-start justify-between gap-3">
          <div className="flex-1">
            <h2
              className="text-[22px] font-bold"
              style={{ color: "var(--color-foreground)" }}
            >
              Word of the Day
            </h2>
            {currentWord.pubDate ? (
              <p
                className="mt-1 text-sm leading-5"
                style={{ color: "var(--color-muted-foreground)" }}
              >
                {currentWord.pubDate}
              </p>
            ) : null}
          </div>
          <div className="flex flex-row gap-2">
            <AppButton
              label="Prev"
              tone="ghost"
              size="short"
              onPress={onNext}
              disabled={currentIndex >= words.length - 1}
            />
            <AppButton
              label="Next"
              tone="ghost"
              size="short"
              onPress={onPrevious}
              disabled={currentIndex === 0}
            />
          </div>
        </div>

        <div className="space-y-1">
          <p
            className="text-center text-[32px] font-bold lowercase"
            style={{ color: "var(--color-foreground)" }}
          >
            {currentWord.word}
          </p>
          <p
            className="text-center text-sm"
            style={{ color: "var(--color-tint-text)" }}
          >
            {[
              currentWord.pronunciation,
              currentWord.partOfSpeech,
              currentWord.nounType,
            ]
              .filter(Boolean)
              .join(" - ")}
          </p>
        </div>

        <p
          className="font-medium leading-6 text-sm"
          style={{ color: "var(--color-muted-2)" }}
        >
          {currentWord.meaning ?? "No meaning available right now."}
        </p>
        <p
          className="leading-6 text-sm"
          style={{ color: "var(--color-muted-foreground)" }}
        >
          {currentWord.example ??
            "No example sentence was included in the current feed item."}
        </p>

        {currentWord.audioUrl ? (
          <WordAudioPlayer audioUrl={currentWord.audioUrl} />
        ) : null}
      </div>
    </SurfaceCard>
  );
}
