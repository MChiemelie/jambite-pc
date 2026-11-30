"use client";

import { create } from "zustand";
import { createJSONStorage, devtools, persist } from "zustand/middleware";
import {
  selectAnswer,
  setAIReview,
  setQuestions,
  setUnattemptedQuestions,
  submitPractice,
} from "@/helpers/practice";
import type { PracticeActions, PracticeStore } from "@/types";
import { useAuthStore } from "./auth";

const initialState: PracticeStore = {
  initialCountdown: 7200,
  countdown: 7200,
  totalQuestions: 0,
  duration: 0,
  unattemptedQuestions: {},
  currentQuestion: 0,
  selectedAnswers: {},
  aiReviews: {},
  totalNumberAttempted: 0,
  numberAttempted: {},
  attemptedQuestions: {},
  submitted: false,
  totalCorrect: 0,
  resultsFeedback: {},
  timeEnd: false,
  submitPopup: false,
  selectedSubjects: [],
  selectedSubjectsParameters: [],
  selectedDuration: 120,
  selectedYear: null,
  questions: {},
  subjectScores: {},
  totalScore: 0,
  loading: false,
  error: null,
  user: null,
  pendingReview: null,
  selectedSubject: "english",
  hasHydrated: false,
  fetchData: true,
  fetchProgress: 0,
};

/**
 * The timer component publishes a getter here so the store can stamp the
 * remaining seconds onto event-driven writes without a per-second set().
 * This is module state, never part of the persisted store shape.
 */
let remainingSecondsProvider: (() => number) | null = null;

export function setRemainingSecondsProvider(
  provider: (() => number) | null,
): void {
  remainingSecondsProvider = provider;
}

function normalizeSeconds(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.ceil(value)
    : null;
}

function readRemainingSeconds(state: PracticeStore): number {
  return (
    normalizeSeconds(remainingSecondsProvider?.()) ??
    normalizeSeconds(state.countdown) ??
    0
  );
}

export const usePracticeStore = create<
  PracticeStore & { actions: PracticeActions }
>()(
  devtools(
    persist(
      (set, get) => ({
        ...initialState,
        actions: {
          setHydrated: (v) => set({ hasHydrated: v }),
          setFetchData: (v) => set({ fetchData: v }),
          setFetchProgress: (progress) => set({ fetchProgress: progress }),
          setUser: (user) => set({ user }),
          setSelectedSubjects: (selectedSubjects) => set({ selectedSubjects }),
          setSelectedSubjectsParameters: (selectedSubjectsParameters) =>
            set({ selectedSubjectsParameters }),
          setSelectedDuration: (duration) => {
            const countdown = duration * 60;
            set({
              selectedDuration: duration,
              initialCountdown: countdown,
              countdown,
            });
          },
          setSelectedYear: (selectedYear) => set({ selectedYear }),
          setSelection: ({
            selectedSubjects,
            selectedSubjectSlugs,
            selectedYear,
            selectedDuration = 120,
          }) => {
            const countdown = selectedDuration * 60;
            set({
              selectedSubjects,
              selectedSubjectsParameters: selectedSubjectSlugs,
              selectedYear: selectedYear ?? null,
              selectedDuration,
              initialCountdown: countdown,
              countdown,
              duration: 0,
              currentQuestion: 0,
              selectedSubject: selectedSubjectSlugs[0] ?? "english",
            });
          },
          setTotalCorrect: (totalCorrect) => set({ totalCorrect }),
          setTotalQuestions: (totalQuestions) => set({ totalQuestions }),
          setTotalScore: (totalScore) => set({ totalScore }),
          setDuration: (duration) => set({ duration }),
          setSubjectScores: (subjectScores) => set({ subjectScores }),
          nextQuestion: () =>
            set((s) => ({
              currentQuestion: s.currentQuestion + 1,
              countdown: readRemainingSeconds(s),
            })),
          previousQuestion: () =>
            set((s) => ({
              currentQuestion: Math.max(0, s.currentQuestion - 1),
              countdown: readRemainingSeconds(s),
            })),
          setCurrentQuestion: (currentQuestion) =>
            set((s) => ({
              currentQuestion,
              countdown: readRemainingSeconds(s),
            })),
          setSubmitted: (submitted) => set({ submitted }),
          timeEnded: async () => {
            const state = get();
            if (state.submitted || state.timeEnd || state.loading) {
              return;
            }

            set({ timeEnd: true, countdown: readRemainingSeconds(state) });

            await get().actions.submitPractice();
          },
          setCountdown: (countdown) => {
            if (typeof countdown === "function") {
              set((state) => ({ countdown: countdown(state.countdown) }));
            } else {
              set({ countdown });
            }
          },
          setResultsFeedback: (resultsFeedback) => set({ resultsFeedback }),
          setSubmitPopup: (v) => set({ submitPopup: v }),
          selectAnswer: ({ questionId, selectedOption, subject }) =>
            set((s) => {
              const patch = selectAnswer(
                s,
                questionId,
                selectedOption,
                subject,
              );
              return patch
                ? { ...patch, countdown: readRemainingSeconds(s) }
                : {};
            }),
          setQuestions: (payload) => set((s) => setQuestions(s, payload)),
          submitPractice: async () => {
            const state = get();

            if (state.submitted || state.loading) {
              return;
            }

            const remaining = readRemainingSeconds(state);
            if (remaining !== state.countdown) {
              set({ countdown: remaining });
            }

            // Ensure we have a user
            let user = state.user;
            if (!user?.id) {
              const globalUser = useAuthStore.getState().user;
              if (globalUser) {
                user = globalUser;
                set({ user: globalUser });
              }
            }

            await submitPractice(get, set, user);
          },
          setAiReview: ({ subject, questionId, review }) =>
            set((s) => setAIReview(s, subject, questionId, review)),
          setUnattemptedQuestions: (subject, questionId) =>
            set((s) => setUnattemptedQuestions(s, subject, questionId)),
          setPendingReview: (pendingReview) => set({ pendingReview }),
          setSelectedSubject: (selectedSubject) => set({ selectedSubject }),
          persistSession: (seconds) =>
            set((s) => ({
              countdown: normalizeSeconds(seconds) ?? readRemainingSeconds(s),
            })),
          resumeSavedSession: async () => {
            await usePracticeStore.persist.rehydrate();
            set({ hasHydrated: true });
          },
          discardSavedSession: () => {
            usePracticeStore.persist.clearStorage();
            set({ ...initialState });
          },
          reset: () => {
            usePracticeStore.persist.clearStorage();
            set({ ...initialState });
          },
          setError: (error) => set({ error }),
          clearError: () => set({ error: null }),
        },
      }),
      {
        name: "practice-storage",
        storage: createJSONStorage(() => localStorage),
        version: 2,
        migrate: (persistedState: any, version: number) => {
          if (version === 1) {
            return {
              ...persistedState,
              isStreaming: false,
              streamProgress: 0,
              subjectCounts: {},
              streamErrors: [],
            };
          }
          return persistedState;
        },
        merge: (persistedState, currentState) => ({
          ...currentState,
          ...(persistedState as any),
          actions: currentState.actions,
        }),
        partialize: (state) => ({
          initialCountdown: state.initialCountdown,
          countdown: state.countdown,
          currentQuestion: state.currentQuestion,
          duration: state.duration,
          selectedAnswers: state.selectedAnswers,
          aiReviews: state.aiReviews,
          attemptedQuestions: state.attemptedQuestions,
          totalNumberAttempted: state.totalNumberAttempted,
          totalQuestions: state.totalQuestions,
          numberAttempted: state.numberAttempted,
          unattemptedQuestions: state.unattemptedQuestions,
          submitted: state.submitted,
          totalCorrect: state.totalCorrect,
          totalScore: state.totalScore,
          subjectScores: state.subjectScores,
          resultsFeedback: state.resultsFeedback,
          timeEnd: state.timeEnd,
          selectedSubjects: state.selectedSubjects,
          selectedSubjectsParameters: state.selectedSubjectsParameters,
          selectedDuration: state.selectedDuration,
          selectedYear: state.selectedYear,
          selectedSubject: state.selectedSubject,
          pendingReview: state.pendingReview,
        }),
        onRehydrateStorage: () => (state) => {
          state?.actions?.setHydrated(true);
        },
        skipHydration: true,
      },
    ),
    { name: "practice-store-devtools" },
  ),
);

export const usePracticeActions = () => usePracticeStore((s) => s.actions);
export const useHasHydrated = () => usePracticeStore((s) => s.hasHydrated);
export const useSubmitted = () => usePracticeStore((s) => s.submitted);
export const useQuestions = () => usePracticeStore((s) => s.questions);
export const useSelectedSubject = () =>
  usePracticeStore((s) => s.selectedSubject);
export const useCurrentQuestion = () =>
  usePracticeStore((s) => s.currentQuestion);
export const useSelectedAnswers = () =>
  usePracticeStore((s) => s.selectedAnswers);
export const useUnattemptedQuestions = () =>
  usePracticeStore((s) => s.unattemptedQuestions);
export const useAiReviews = () => usePracticeStore((s) => s.aiReviews);
export const useTotalNumberAttempted = () =>
  usePracticeStore((s) => s.totalNumberAttempted);
export const useNumberAttempted = () =>
  usePracticeStore((s) => s.numberAttempted);
export const useTotalQuestions = () =>
  usePracticeStore((s) => s.totalQuestions);
export const useCountdown = () => usePracticeStore((s) => s.countdown);
export const useDuration = () => usePracticeStore((s) => s.duration);
export const useTotalCorrect = () => usePracticeStore((s) => s.totalCorrect);
export const useTotalScore = () => usePracticeStore((s) => s.totalScore);
export const useResultsFeedback = () =>
  usePracticeStore((s) => s.resultsFeedback);
export const useTimeEnd = () => usePracticeStore((s) => s.timeEnd);
export const useSubmitPopup = () => usePracticeStore((s) => s.submitPopup);
export const useSelectedSubjects = () =>
  usePracticeStore((s) => s.selectedSubjects);
export const useSelectedSubjectsParameters = () =>
  usePracticeStore((s) => s.selectedSubjectsParameters);
export const useSelectedDuration = () =>
  usePracticeStore((s) => s.selectedDuration);
export const useSelectedYear = () => usePracticeStore((s) => s.selectedYear);
export const useSubjectScores = () => usePracticeStore((s) => s.subjectScores);
export const usePendingReview = () => usePracticeStore((s) => s.pendingReview);
export const useFetchData = () => usePracticeStore((s) => s.fetchData);
const _useFetchProgress = () => usePracticeStore((s) => s.fetchProgress);

/** True only for an in-progress, persisted paper with at least one answer. */
export const useHasUnfinishedSession = () =>
  usePracticeStore(
    (s) =>
      !s.submitted &&
      !s.timeEnd &&
      Object.keys(s.selectedAnswers ?? {}).length > 0,
  );

/** Store-level submit failure copy, surfaced in the submit dialog. */
export const usePracticeError = () => usePracticeStore((s) => s.error);

/**
 * Shared keyboard guard: shortcuts must never fire while the user is typing.
 * Accepts an EventTarget so it can be used directly as a useKey predicate.
 */
export function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.tagName !== "string") return false;
  if (
    el.tagName === "INPUT" ||
    el.tagName === "TEXTAREA" ||
    el.tagName === "SELECT"
  ) {
    return true;
  }
  return Boolean(
    el.isContentEditable || el.closest?.('[contenteditable="true"]'),
  );
}
