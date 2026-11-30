import { createRequire } from "node:module";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* Bridge the sibling workspace's @testing-library/react into this package;
 * its react/react-dom imports must resolve here or hooks see two Reacts. */
const bridgeRequire = createRequire("E:/jambite/jambite-pc/package.json");
const NodeModule = bridgeRequire("module") as any;
const originalResolveFilename = NodeModule._resolveFilename;
NodeModule._resolveFilename = function (
  request: string,
  parent: any,
  ...rest: any[]
) {
  const parentPath = String(parent?.filename ?? "").replace(/\\/g, "/");
  if (
    parentPath.includes("jambite-web") &&
    parentPath.includes("@testing-library") &&
    /^react(-dom)?(\/|$)/.test(request)
  ) {
    return bridgeRequire.resolve(request, { paths: ["E:/jambite/jambite-pc"] });
  }
  return originalResolveFilename.call(this, request, parent, ...rest);
};
const rtl = bridgeRequire(
  "E:/jambite/jambite-web/node_modules/@testing-library/react",
);
NodeModule._resolveFilename = originalResolveFilename;
const { act, cleanup, renderHook } = rtl as {
  act: (cb: () => unknown | Promise<unknown>) => Promise<void>;
  cleanup: () => void;
  renderHook: <T>(hook: () => T) => { result: { current: T } };
};

const m = vi.hoisted(() => ({ submitPractice: vi.fn() }));

vi.mock("@/helpers/practice", async (importOriginal) => {
  const actual = await importOriginal<any>();
  // Spy at the module boundary; the source helper is left untouched.
  return { ...actual, submitPractice: m.submitPractice };
});

import {
  isTypingTarget,
  setRemainingSecondsProvider,
  useHasUnfinishedSession,
  usePracticeStore,
} from "@/stores/practice";

const STORAGE_KEY = "practice-storage";

function resetStore() {
  usePracticeStore.setState({
    countdown: 7200,
    initialCountdown: 7200,
    currentQuestion: 0,
    selectedAnswers: {},
    attemptedQuestions: {},
    numberAttempted: {},
    totalNumberAttempted: 0,
    submitted: false,
    timeEnd: false,
    loading: false,
    hasHydrated: false,
    questions: {},
    error: null,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  setRemainingSecondsProvider(null);
  resetStore();
  m.submitPractice.mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
  setRemainingSecondsProvider(null);
  localStorage.clear();
});

describe("practice store guards and persistence", () => {
  it("blocks submit while a submit is in flight or already submitted", async () => {
    usePracticeStore.setState({ loading: true });
    await usePracticeStore.getState().actions.submitPractice();
    expect(m.submitPractice).not.toHaveBeenCalled();

    usePracticeStore.setState({ loading: false, submitted: true });
    await usePracticeStore.getState().actions.submitPractice();
    expect(m.submitPractice).not.toHaveBeenCalled();
  });

  it("timeEnded is one-shot and rejects a second call while already ending", async () => {
    await usePracticeStore.getState().actions.timeEnded();
    expect(m.submitPractice).toHaveBeenCalledTimes(1);
    expect(usePracticeStore.getState().timeEnd).toBe(true);

    await usePracticeStore.getState().actions.timeEnded();
    expect(m.submitPractice).toHaveBeenCalledTimes(1);
  });

  it("timeEnded also refuses to fire during an in-flight manual submit", async () => {
    usePracticeStore.setState({ loading: true });
    await usePracticeStore.getState().actions.timeEnded();
    expect(m.submitPractice).not.toHaveBeenCalled();
    expect(usePracticeStore.getState().timeEnd).toBe(false);
  });

  it("publishes seconds without writing; event actions persist the deadline value", () => {
    let remaining = 42;
    setRemainingSecondsProvider(() => remaining);
    const writesBefore = vi.spyOn(Storage.prototype, "setItem");
    for (let i = 0; i < 5; i++) remaining--; // simulated ticks repaint only
    expect(writesBefore).not.toHaveBeenCalled();
    expect(usePracticeStore.getState().countdown).toBe(7200);

    usePracticeStore.getState().actions.nextQuestion();
    expect(usePracticeStore.getState().countdown).toBe(37);
    expect(writesBefore).toHaveBeenCalled();
    writesBefore.mockRestore();

    usePracticeStore.getState().actions.persistSession(11);
    expect(usePracticeStore.getState().countdown).toBe(11);
    // Explicit seconds win over the provider.
    setRemainingSecondsProvider(() => 99);
    usePracticeStore.getState().actions.persistSession(undefined as any);
    expect(usePracticeStore.getState().countdown).toBe(99);
  });

  it("resume restores the saved paper; discard clears storage and state", async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        state: {
          countdown: 333,
          currentQuestion: 2,
          selectedAnswers: { 7: "B" },
          submitted: false,
        },
        version: 2,
      }),
    );
    await usePracticeStore.getState().actions.resumeSavedSession();
    expect(usePracticeStore.getState()).toMatchObject({
      countdown: 333,
      currentQuestion: 2,
      selectedAnswers: { 7: "B" },
      hasHydrated: true,
    });

    usePracticeStore.getState().actions.discardSavedSession();
    // clearStorage() removes the saved paper; the subsequent set() rewrites
    // the initial state, so the key exists but no unfinished paper remains.
    const persisted = JSON.parse(localStorage.getItem(STORAGE_KEY) as string);
    expect(persisted.state.countdown).toBe(7200);
    expect(persisted.state.selectedAnswers).toEqual({});
    expect(persisted.state.currentQuestion).toBe(0);
    expect(usePracticeStore.getState()).toMatchObject({
      countdown: 7200,
      currentQuestion: 0,
      selectedAnswers: {},
      submitted: false,
      timeEnd: false,
      hasHydrated: false,
    });
  });

  it("useHasUnfinishedSession is true only for an unsubmitted paper with answers", async () => {
    const { result } = renderHook(() => useHasUnfinishedSession());
    expect(result.current).toBe(false);

    await act(() => {
      usePracticeStore.setState({ selectedAnswers: { 1: "A" } });
    });
    expect(result.current).toBe(true);

    await act(() => {
      usePracticeStore.setState({ submitted: true });
    });
    expect(result.current).toBe(false);

    await act(() => {
      usePracticeStore.setState({ submitted: false, timeEnd: true });
    });
    expect(result.current).toBe(false);

    await act(() => {
      usePracticeStore.setState({ timeEnd: false, selectedAnswers: {} });
    });
    expect(result.current).toBe(false);
  });

  it("isTypingTarget recognizes form fields and contenteditable", () => {
    expect(isTypingTarget(null)).toBe(false);
    expect(isTypingTarget({} as EventTarget)).toBe(false);
    for (const tag of ["INPUT", "TEXTAREA", "SELECT"]) {
      expect(isTypingTarget({ tagName: tag } as EventTarget)).toBe(true);
    }
    expect(
      isTypingTarget({ tagName: "P", isContentEditable: true } as EventTarget),
    ).toBe(true);
    expect(
      isTypingTarget({
        tagName: "DIV",
        closest: (selector: string) =>
          selector === '[contenteditable="true"]' ? {} : null,
      } as unknown as EventTarget),
    ).toBe(true);
  });
});
