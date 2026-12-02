const FLAME_PATH = 'M 23 47 C 17 43 10 48 10 56 L 10 111 C 10 151 41 181 83 181 C 125 181 156 151 156 112 C 156 98 151 86 142 74 L 101 21 C 96 14 88 14 82 21 L 52 55 C 43 52 34 46 27 46 C 25 46 24 46 23 47 Z';

function Flame({ size, color, label, fontSize, textY, accessibilityLabel }: { size: number; color: string; label: string | number; fontSize: number; textY: number; accessibilityLabel: string }) {
  return (
    <svg width={size} height={size * (184 / 168)} viewBox='0 0 168 184' role='img' aria-label={accessibilityLabel}>
      <path d={FLAME_PATH} fill={color} />
      <text x='84' y={textY} fontSize={fontSize} fill='#FFFFFF' textAnchor='middle' fontFamily='Outfit, sans-serif' fontWeight='bold'>
        {label}
      </text>
    </svg>
  );
}

export function StreakFlame({ count, size = 48 }: { count: number; size?: number }) {
  return <Flame size={size} color='#fc9117' label={count} fontSize={size > 60 ? 74 : 44} textY={size > 60 ? 126 : 116} accessibilityLabel={`${count} day streak`} />;
}

export function DayFlame({ day, done, size = 36 }: { day: string; done: boolean; size?: number }) {
  return <Flame size={size} color={done ? '#fc9117' : '#D9D6D0'} label={day} fontSize={44} textY={116} accessibilityLabel={`${day}: ${done ? 'complete' : 'not complete'}`} />;
}