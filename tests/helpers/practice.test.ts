import { describe, expect, it } from "vitest";
import {
  calculateScores,
  calculateTotalScore,
  selectAnswer,
  setQuestions,
} from "@/helpers/practice";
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

describe("calculateScores", () => {
  const bank = {
    math: [makeQuestion(1), makeQuestion(2), makeQuestion(3)],
    english: [makeQuestion(4, "english"), makeQuestion(5, "english")],
  };

  it("marks an empty paper as unattempted with zero scores", () => {
    const result = calculateScores(["math", "english"], bank, {});
    expect(result.subjectScores).toEqual({ math: 0, english: 0 });
    expect(result.totalCorrect).toBe(0);
    expect(result.totalQuestions).toBe(5);
    expect(result.feedback[1].type).toBe("unattempted");
  });

  it("scores a partial paper and rounds each subject percentage", () => {
    const result = calculateScores(["math", "english"], bank, {
      1: "a",
      2: "B",
      4: "a",
    });
    expect(result.subjectScores).toEqual({ math: 1, english: 1 });
    expect(result.totalCorrect).toBe(2);
    expect(result.feedback[2].type).toBe("incorrect");
    expect(calculateTotalScore(result.subjectScores, bank)).toBe(83); // 33 + 50
  });

  it("sums four fully correct subjects to 400", () => {
    const four = {
      math: [makeQuestion(1)],
      english: [makeQuestion(2, "english")],
      physics: [makeQuestion(3, "physics")],
      chemistry: [makeQuestion(4, "chemistry")],
    };
    const result = calculateScores(Object.keys(four), four, {
      1: "a",
      2: "a",
      3: "a",
      4: "a",
    });
    expect(calculateTotalScore(result.subjectScores, four)).toBe(400);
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
