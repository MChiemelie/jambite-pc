import type { Question as AppQuestion } from "@/types/question";

type RawQuestion = {
  id: number;
  question: string;
  answer: string;
  option?: Record<string, string>;
  option_a?: string;
  option_b?: string;
  option_c?: string;
  option_d?: string;
  solution?: string;
  examtype?: string;
  examyear: string;
  image?: string | null;
  subject: string;
  section?: string;
  questionNub?: number;
  hasPassage?: number;
  category?: string;
  topic?: string;
};

let questionBank: AppQuestion[] | null = null;
let loadPromise: Promise<AppQuestion[]> | null = null;

const SUPPORTED_PRACTICE_YEARS = Array.from({ length: 26 }, (_, index) =>
  String(2000 + index),
);

export function getSupportedPracticeYears(): string[] {
  return SUPPORTED_PRACTICE_YEARS;
}

function randomPracticeYear(): string {
  return (
    SUPPORTED_PRACTICE_YEARS[
      Math.floor(Math.random() * SUPPORTED_PRACTICE_YEARS.length)
    ] ?? "2024"
  );
}

async function loadQuestionBank(): Promise<AppQuestion[]> {
  if (questionBank) return questionBank;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    try {
      const res = await fetch("/data/questions.json");
      if (!res.ok) throw new Error(`Failed to load questions: ${res.status}`);
      const raw: RawQuestion[] = await res.json();
      questionBank = raw.map(normalizeQuestion);
      return questionBank;
    } catch (error) {
      loadPromise = null;
      throw error;
    }
  })();

  return loadPromise;
}

function normalizeQuestion(raw: RawQuestion): AppQuestion {
  return {
    id: Number(raw.id),
    question: String(raw.question ?? ""),
    answer: String(raw.answer ?? "")
      .trim()
      .toLowerCase(),
    option: raw.option ?? {
      a: raw.option_a ?? "",
      b: raw.option_b ?? "",
      c: raw.option_c ?? "",
      d: raw.option_d ?? "",
    },
    solution: raw.solution ? String(raw.solution) : "",
    examtype: raw.examtype ? String(raw.examtype) : "Utme",
    examyear: String(raw.examyear ?? ""),
    image: raw.image ? String(raw.image) : undefined,
    subject: String(raw.subject ?? "")
      .trim()
      .toLowerCase(),
    section: raw.section ? String(raw.section) : "",
    questionNub: Number(raw.questionNub ?? 0),
    hasPassage: Number(raw.hasPassage ?? 0),
    category: raw.category ? String(raw.category) : "",
  };
}

/** Parse once, at setup mount, so the first practice start has no parse cost. */
export async function warmQuestionBank(): Promise<number> {
  const bank = await loadQuestionBank();
  return bank.length;
}

async function getPracticeQuestions(
  subjects: string[],
  year: string,
): Promise<Record<string, AppQuestion[]>> {
  const bank = await loadQuestionBank();
  const safeYear = String(year);
  const wantedSubjects = new Set(subjects.map((s) => s.trim().toLowerCase()));
  const result: Record<string, AppQuestion[]> = {};

  for (const q of bank) {
    const subj = q.subject || "";
    if (!wantedSubjects.has(subj) || q.examyear !== safeYear) continue;
    if (!result[subj]) result[subj] = [];
    result[subj].push(q);
  }

  return result;
}

export async function resolvePracticeQuestions(
  subjects: string[],
  preferredYear?: string | null,
): Promise<{ year: string; bundle: Record<string, AppQuestion[]> }> {
  const normalizedSubjects = subjects.map((s) => s.trim().toLowerCase());

  const yearsToTry = preferredYear
    ? [
        preferredYear,
        ...SUPPORTED_PRACTICE_YEARS.filter((y) => y !== preferredYear),
      ]
    : [randomPracticeYear(), ...SUPPORTED_PRACTICE_YEARS];

  for (const year of yearsToTry) {
    const bundle = await getPracticeQuestions(normalizedSubjects, year);
    const hasAllSubjects = normalizedSubjects.every(
      (sub) => (bundle[sub]?.length ?? 0) > 0,
    );
    if (hasAllSubjects) {
      return { year, bundle };
    }
  }

  const fallbackYear = preferredYear || "2024";
  const bundle = await getPracticeQuestions(normalizedSubjects, fallbackYear);
  return { year: fallbackYear, bundle };
}
