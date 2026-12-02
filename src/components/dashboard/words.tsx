import { ArrowLeft, ArrowRight } from 'lucide-react';
import WordAudioPlayer from './word-audio-player';
import { SurfaceCard } from '@/components/jambite/ui';

interface WordItem {
  word: string;
  pronunciation?: string | null;
  partOfSpeech?: string | null;
  nounType?: string | null;
  meaning?: string | null;
  example?: string | null;
  pubDate?: string | null;
  audioUrl?: string | null;
}

export default function WordOfDayCard({ words, currentIndex, onPrevious, onNext }: { words: WordItem[]; currentIndex: number; onPrevious: () => void; onNext: () => void }) {
  const currentWord = words.length > 0 ? words[currentIndex] : null;
  if (!currentWord) return null;

  const hasPrevious = currentIndex < words.length - 1;
  const hasNext = currentIndex > 0;

  return (
    <SurfaceCard className='h-full'>
      <div className='flex flex-col gap-4'>
        <div className='flex items-start justify-between gap-3'>
          <img src='/images/icons/mic.png' alt='' aria-hidden='true' className='size-10 object-contain' />
          <div className='flex-1'>
            <h2 className='text-[16px] font-bold' style={{ color: 'var(--color-foreground)' }}>
              Word of the Day
            </h2>
            <p className='mt-1 text-[10px] leading-5' style={{ color: 'var(--color-muted-foreground)' }}>
              {currentWord.pubDate}
            </p>
          </div>
          <div className='flex gap-2'>
            <button type='button' aria-label='Previous word' onClick={onPrevious} disabled={!hasPrevious} className='flex size-10 items-center justify-center rounded-full border-2 disabled:opacity-40' style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-alt)' }}>
              <ArrowLeft size={16} />
            </button>
            <button type='button' aria-label='Next word' onClick={onNext} disabled={!hasNext} className='flex size-10 items-center justify-center rounded-full border-2 disabled:opacity-40' style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface-alt)' }}>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>

        <div className='flex flex-col gap-0.5'>
          <p className='text-center text-2xl font-bold lowercase' style={{ color: 'var(--color-foreground)' }}>
            {currentWord.word}
          </p>
          <p className='text-center text-xs' style={{ color: 'var(--color-tint-text)' }}>
            {[currentWord.pronunciation, currentWord.partOfSpeech, currentWord.nounType].filter(Boolean).join(' - ')}
          </p>
        </div>

        <p className='text-sm leading-6 font-medium' style={{ color: 'var(--color-muted-2)' }}>
          {currentWord.meaning ?? 'No meaning yet.'}
        </p>
        <p className='text-sm leading-6' style={{ color: 'var(--color-muted-foreground)' }}>
          {currentWord.example ?? 'No example yet.'}
        </p>

        {currentWord.audioUrl ? <WordAudioPlayer audioUrl={currentWord.audioUrl} /> : null}
      </div>
    </SurfaceCard>
  );
}