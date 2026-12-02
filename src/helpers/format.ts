const DATE_FORMATTER = new Intl.DateTimeFormat('en-NG', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });

const SUBJECT_DISPLAY_NAMES: Record<string, string> = {
  english: 'Use of English',
  mathematics: 'Mathematics',
  commerce: 'Commerce',
  accounting: 'Accounting',
  biology: 'Biology',
  physics: 'Physics',
  chemistry: 'Chemistry',
  englishlit: 'Lit. In English',
  government: 'Government',
  crk: 'Chris. Rel. Know',
  geography: 'Geography',
  economics: 'Economics',
  irk: 'Islamic Rel. Know',
  civiledu: 'Civic Education',
  history: 'History'
};

export function formatDuration(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const remainingSeconds = safeSeconds % 60;

  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${remainingSeconds}s`;
  return `${remainingSeconds}s`;
}

export function formatSpeed(attempts: number, seconds: number): string {
  if (seconds <= 0 || attempts <= 0) return '—';
  return `${(attempts / seconds).toFixed(2)}/s`;
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return 'Unknown date';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Unknown date';
  return DATE_FORMATTER.format(date);
}

export function toDateInputValue(value: string | null | undefined): string {
  if (!value) return '';
  const normalized = value.includes('T') ? value.split('T')[0] : value;
  return /^\d{4}-\d{2}-\d{2}$/.test(normalized) ? normalized : '';
}

export function getGreetingLabel(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 6) return 'Good Morning🌥️';
  if (hour < 9) return 'Good Morning⛅';
  if (hour < 12) return 'Good Morning🌤️';
  if (hour < 16) return 'Good Afternoon☀️';
  return 'Good Evening🌙';
}

export function getDisplaySubject(subject: string): string {
  const normalized = subject.trim();
  return SUBJECT_DISPLAY_NAMES[normalized.toLowerCase()] ?? normalized;
}