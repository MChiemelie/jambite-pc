import { describe, expect, it } from 'vitest';
import { formatDateTime, formatDuration, formatSpeed, getDisplaySubject, getGreetingLabel } from '@/helpers/format';

describe('formatSpeed', () => {
  it("uses mobile's em dash when there is no data", () => {
    expect(formatSpeed(0, 0)).toBe('—');
    expect(formatSpeed(10, 0)).toBe('—');
  });

  it('formats attempts per second to two decimals', () => {
    expect(formatSpeed(10, 4)).toBe('2.50/s');
  });
});

describe('formatDuration', () => {
  it("uses mobile's seconds, minutes and hours shapes", () => {
    expect(formatDuration(45)).toBe('45s');
    expect(formatDuration(125)).toBe('2m 5s');
    expect(formatDuration(3725)).toBe('1h 2m');
  });
});

describe('formatDateTime', () => {
  it("falls back to mobile's Unknown date", () => {
    expect(formatDateTime(null)).toBe('Unknown date');
    expect(formatDateTime('not-a-date')).toBe('Unknown date');
  });
});

describe('greeting and subject labels', () => {
  it("uses mobile's greeting strings with emojis", () => {
    expect(getGreetingLabel(new Date(2026, 0, 1, 5))).toBe('Good Morning🌥️');
    expect(getGreetingLabel(new Date(2026, 0, 1, 10))).toBe('Good Morning🌤️');
    expect(getGreetingLabel(new Date(2026, 0, 1, 15))).toBe('Good Afternoon☀️');
    expect(getGreetingLabel(new Date(2026, 0, 1, 20))).toBe('Good Evening🌙');
  });

  it("uses mobile's display names", () => {
    expect(getDisplaySubject('crk')).toBe('Chris. Rel. Know');
    expect(getDisplaySubject(' english ')).toBe('Use of English');
    expect(getDisplaySubject('custom')).toBe('custom');
  });
});