import { useCallback } from "react";
import useSWR from "swr";
import { resolvePracticeQuestions } from "@/services/questions";
import {
  usePracticeActions,
  usePracticeStore,
  useSelectedSubjectsParameters,
} from "../stores/practice";
import type { Question } from "../types";

export function useFetchQuestions(fetchData: boolean) {
  const subjects = useSelectedSubjectsParameters();
  const preferredYear = usePracticeStore((s) => s.selectedYear);
  const { setFetchProgress, setSelectedYear } = usePracticeActions();

  const key =
    subjects && subjects.length > 0
      ? ["questions", subjects.join(","), preferredYear ?? "adaptive"]
      : null;

  const fetcher = useCallback(async () => {
    if (!subjects || subjects.length === 0) return {};

    setFetchProgress(10);

    const { year: resolvedYear, bundle } = await resolvePracticeQuestions(
      subjects,
      preferredYear,
    );

    if (resolvedYear !== preferredYear) {
      setSelectedYear(resolvedYear);
    }

    return bundle;
  }, [subjects, preferredYear, setFetchProgress, setSelectedYear]);

  const { data, error, isLoading } = useSWR<Record<string, Question[]>>(
    fetchData ? key : null,
    fetcher,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 2000,
      onSuccess: () => {
        setFetchProgress(100);
        setTimeout(() => setFetchProgress(0), 500);
      },
      onError: (err) => {
        console.error("❌ Questions loading error:", err);
        setFetchProgress(0);
      },
      errorRetryInterval: 5000,
      errorRetryCount: 2,
      keepPreviousData: true,
    },
  );

  return {
    questions: data,
    questionsLoading: isLoading,
    questionsError: error,
    progress: 0,
  };
}
