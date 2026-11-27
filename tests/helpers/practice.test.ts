import { describe, expect, it } from "vitest";
import { selectAnswer, setQuestions } from "@/helpers/practice";
import type { PracticeStore, Question } from "@/types";

const createStore = (overrides?: Partial<PracticeStore>): PracticeStore => ({
  initialCountdown: 7200,
  duration: 7200,
  currentQuestion: 0,
  selectedAnswers: {},
  aiReviews: {},
  attemptedQuestions: {},
  totalNumberAttempted: 0,
  totalQuestions: 0,
  numberAttempted: {},
  unattemptedQuestions: {},
  submitted: false,
  countdown: 7200,
  totalCorrect: 0,
  totalScore: 0,
  subjectScores: {},
  resultsFeedback: {},
  timeEnd: false,
  submitPopup: false,
  selectedSubjects: [],
  selectedSubjectsParameters: [],
  questions: {},
  loading: false,
  error: null,
  pendingReview: null,
  user: null,
  selectedSubject: "",
  hasHydrated: false,
  fetchData: false,
  fetchProgress: 0,
  ...overrides,
});

const makeQuestion = (id: number, subject = "math"): Question => ({
  id,
  question: `Question ${id}?`,
  options: ["A", "B", "C", "D"],
  answer: "A",
  subject,
  explanation: `Explanation ${id}`,
});

describe("selectAnswer", () => {
  it("records first attempt for a question", () => {
    const q = makeQuestion(1);
    const store = createStore({ questions: { math: [q] } });
    const result = selectAnswer(store, 1, "B", "math");
    expect(result).not.toBeNull();
    expect(result?.selectedAnswers[1]).toBe("B");
    expect(result?.attemptedQuestions[1]).toBe(true);
    expect(result?.totalNumberAttempted).toBe(1);
    expect(result?.numberAttempted.math).toBe(1);
  });

  it("does not increment attempt count on re-answer", () => {
    const q = makeQuestion(1);
    const store = createStore({
      questions: { math: [q] },
      attemptedQuestions: { 1: true },
      totalNumberAttempted: 1,
      numberAttempted: { math: 1 },
    });
    const result = selectAnswer(store, 1, "C", "math");
    expect(result).not.toBeNull();
    expect(result?.selectedAnswers[1]).toBe("C");
    expect(result?.totalNumberAttempted).toBe(1);
    expect(result?.numberAttempted.math).toBe(1);
  });

  it("returns null for non-existent question", () => {
    const store = createStore({ questions: { math: [makeQuestion(1)] } });
    const result = selectAnswer(store, 999, "A", "math");
    expect(result).toBeNull();
  });
});

describe("setQuestions", () => {
  it("merges questions and tracks unattempted IDs", () => {
    const store = createStore();
    const payload = { math: [makeQuestion(1), makeQuestion(2)] };
    const result = setQuestions(store, payload);
    expect(result.questions.math).toHaveLength(2);
    expect(result.unattemptedQuestions.math).toEqual([1, 2]);
  });

  it("warns on duplicate IDs across subjects", () => {
    const spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const store = createStore();
    const payload = {
      math: [makeQuestion(1)],
      english: [{ ...makeQuestion(1), subject: "english" }],
    };
    setQuestions(store, payload);
    expect(spy).toHaveBeenCalledWith("Duplicate Question IDs");
    spy.mockRestore();
  });
});
