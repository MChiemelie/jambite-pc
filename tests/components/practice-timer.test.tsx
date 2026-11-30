import { cleanup, render } from "@testing-library/react";
import { act as reactAct } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Mock only the Tauri window boundary. The store, provider and component are real.
const tauri = vi.hoisted(() => ({
  unlisten: vi.fn(),
  onCloseRequested: vi.fn(),
  destroy: vi.fn().mockResolvedValue(undefined),
  closeHandler: null as
    | null
    | ((event: { preventDefault: () => void }) => void),
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({
    onCloseRequested: (handler: any) => {
      tauri.closeHandler = handler;
      tauri.onCloseRequested();
      return Promise.resolve(tauri.unlisten);
    },
    destroy: tauri.destroy,
  }),
}));

import ExamTimer from "@/components/practice/custom/timer";
import {
  setRemainingSecondsProvider,
  usePracticeStore,
} from "@/stores/practice";

function displayText(): string {
  const spans = Array.from(document.querySelectorAll("span"));
  const match = spans
    .map((s) => s.textContent ?? "")
    .find((t) => /^\d\d:\d\d:\d\d$/.test(t));
  if (!match)
    throw new Error(`timer display not found in: ${document.body.innerHTML}`);
  return match;
}

function seed(seconds: number) {
  usePracticeStore.setState({
    countdown: seconds,
    initialCountdown: seconds,
    hasHydrated: true,
    submitted: false,
    timeEnd: false,
    loading: false,
    selectedAnswers: {},
    currentQuestion: 0,
    error: null,
  });
}

function setVisibility(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => state,
  });
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-27T12:00:00Z"));
  vi.clearAllMocks();
  tauri.closeHandler = null;
  usePracticeStore.persist.clearStorage();
  seed(10);
});

afterEach(() => {
  cleanup();
  setRemainingSecondsProvider(null);
  usePracticeStore.persist.clearStorage();
  vi.useRealTimers();
  vi.restoreAllMocks();
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => "visible",
  });
});

describe("ExamTimer hidden/minimized wall clock", () => {
  it("(a) hidden persists seconds but keeps the deadline and the single interval; visible does not re-arm", () => {
    const setIntervalSpy = vi.spyOn(window, "setInterval");
    seed(8);
    render(<ExamTimer />);
    expect(displayText()).toBe("00:00:08");
    expect(setIntervalSpy).toHaveBeenCalledTimes(1);

    reactAct(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(displayText()).toBe("00:00:05");

    setVisibility("hidden");
    // Crash-safety stamp only: the current seconds reach the store...
    expect(usePracticeStore.getState().countdown).toBe(5);
    // ...but nothing was cleared or re-armed — the same interval is live.
    expect(setIntervalSpy).toHaveBeenCalledTimes(1);

    reactAct(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(displayText()).toBe("00:00:04");
    expect(usePracticeStore.getState().countdown).toBe(5); // no per-second write

    // Returning to visible must NOT restart from the persisted 5s value.
    setVisibility("visible");
    expect(displayText()).toBe("00:00:04");
    expect(setIntervalSpy).toHaveBeenCalledTimes(1);

    reactAct(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(displayText()).toBe("00:00:03");
    expect(setIntervalSpy).toHaveBeenCalledTimes(1);
  });

  it("(b) keeps advancing while hidden and still auto-submits exactly once at zero", async () => {
    seed(3);
    const actions = usePracticeStore.getState().actions;
    const timeEnded = vi
      .spyOn(actions, "timeEnded")
      .mockResolvedValue(undefined);

    render(<ExamTimer />);
    setVisibility("hidden");

    await reactAct(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(displayText()).toBe("00:00:01");
    expect(timeEnded).not.toHaveBeenCalled();

    await reactAct(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(displayText()).toBe("00:00:00");
    expect(timeEnded).toHaveBeenCalledTimes(1);

    await reactAct(async () => {
      vi.advanceTimersByTime(6000);
    });
    expect(timeEnded).toHaveBeenCalledTimes(1);
  });

  it("(c1) pagehide pauses the clock and persists the remaining seconds", () => {
    seed(6);
    const actions = usePracticeStore.getState().actions;
    const timeEnded = vi
      .spyOn(actions, "timeEnded")
      .mockResolvedValue(undefined);

    render(<ExamTimer />);
    reactAct(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(displayText()).toBe("00:00:04");

    reactAct(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(usePracticeStore.getState().countdown).toBe(4);

    reactAct(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(displayText()).toBe("00:00:04"); // frozen after real exit
    expect(timeEnded).not.toHaveBeenCalled();
  });

  it("(c2) unmount pauses the clock and persists the remaining seconds", async () => {
    seed(6);
    const actions = usePracticeStore.getState().actions;
    const timeEnded = vi
      .spyOn(actions, "timeEnded")
      .mockResolvedValue(undefined);

    const { unmount } = render(<ExamTimer />);
    reactAct(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(displayText()).toBe("00:00:04");

    reactAct(() => {
      unmount();
    });
    expect(usePracticeStore.getState().countdown).toBe(4);

    await reactAct(async () => {
      vi.advanceTimersByTime(8000);
    });
    expect(timeEnded).not.toHaveBeenCalled(); // no live interval after unmount
  });

  it("(d) Tauri close request pauses, persists, unlistens and destroys the window", async () => {
    seed(4);
    const actions = usePracticeStore.getState().actions;
    const timeEnded = vi
      .spyOn(actions, "timeEnded")
      .mockResolvedValue(undefined);

    render(<ExamTimer />);
    expect(tauri.onCloseRequested).toHaveBeenCalledTimes(1);
    await reactAct(async () => {
      await Promise.resolve(); // let onCloseRequested's unlisten resolve
    });

    reactAct(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(displayText()).toBe("00:00:03");

    const preventDefault = vi.fn();
    expect(tauri.closeHandler).not.toBeNull();
    await reactAct(async () => {
      tauri.closeHandler?.({ preventDefault });
      await Promise.resolve();
    });

    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(usePracticeStore.getState().countdown).toBe(3);
    expect(tauri.unlisten).toHaveBeenCalledTimes(1);
    expect(tauri.destroy).toHaveBeenCalledTimes(1);

    await reactAct(async () => {
      vi.advanceTimersByTime(6000);
    });
    expect(displayText()).toBe("00:00:03"); // frozen after close
    expect(timeEnded).not.toHaveBeenCalled();
  });

  it("(e) has no drift after a long throttled/sleep jump", async () => {
    seed(10);
    const actions = usePracticeStore.getState().actions;
    const timeEnded = vi
      .spyOn(actions, "timeEnded")
      .mockResolvedValue(undefined);

    const start = Date.now();
    render(<ExamTimer />);
    expect(displayText()).toBe("00:00:10");

    // Advance the wall clock 6s with no interval callbacks, as a throttled /
    // sleeping window would do, then let a single repaint tick run.
    vi.setSystemTime(start + 6000);
    await reactAct(async () => {
      vi.advanceTimersByTime(1000);
    });
    // The deadline decides the value; missed ticks cannot accumulate drift.
    expect(displayText()).toBe("00:00:03");
    expect(timeEnded).not.toHaveBeenCalled();

    reactAct(() => {
      usePracticeStore.getState().actions.nextQuestion();
    });
    expect(usePracticeStore.getState().countdown).toBe(3);

    await reactAct(async () => {
      vi.advanceTimersByTime(3000);
    });
    expect(displayText()).toBe("00:00:00");
    expect(timeEnded).toHaveBeenCalledTimes(1);
  });
});
