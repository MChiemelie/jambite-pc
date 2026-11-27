import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Status from "@/components/custom/status";
import { LoadingBlock } from "@/components/custom/ui";
import { useFetchQuestions } from "@/hooks/use-questions";
import { useActivationStore } from "@/stores/activation";
import type { User } from "@/types";
import { Practice } from "../components/practice";
import { useAuthStore } from "../stores/auth";
import {
  useFetchData,
  usePracticeActions,
  usePracticeStore,
  useQuestions,
  useSelectedSubjectsParameters,
} from "../stores/practice";

export function PracticePage() {
  const navigate = useNavigate();
  const hasStarted = useRef(false);
  const selectedSubjectsParameters = useSelectedSubjectsParameters();
  const fetchData = useFetchData();
  const storedQuestions = useQuestions();

  const { setUser, setQuestions, setFetchData } = usePracticeActions();
  const user = useAuthStore((state) => state.user);
  const isActivated = useActivationStore((state) => state.isActivated);
  const isActivationLoading = useActivationStore((state) => state.isLoading);
  const { questions, questionsLoading } = useFetchQuestions(fetchData);

  const [started, setStarted] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const hasStoredQuestions =
    storedQuestions &&
    Object.keys(storedQuestions).length > 0 &&
    Object.values(storedQuestions).some(
      (arr) => Array.isArray(arr) && arr.length > 0,
    );

  const hasFetchedQuestions =
    questions &&
    Object.keys(questions).length > 0 &&
    Object.values(questions).some(
      (arr) => Array.isArray(arr) && arr.length > 0,
    );

  const hasQuestions = hasStoredQuestions || hasFetchedQuestions;
  const questionsReady = !questionsLoading && hasQuestions;

  useEffect(() => {
    if (user) {
      setUser(user as unknown as User);
    }
  }, [user, setUser]);

  const startPractice = useCallback(async () => {
    if (hasStarted.current) return;
    if (!questionsReady) return;

    hasStarted.current = true;

    if (user) setUser(user as unknown as User);

    if (hasStoredQuestions) {
      // Already in store
    } else if (questions) {
      setQuestions(questions);
    }

    setStarted(true);
  }, [
    questionsReady,
    user,
    questions,
    hasStoredQuestions,
    setUser,
    setQuestions,
  ]);

  useEffect(() => {
    Promise.resolve(usePracticeStore.persist.rehydrate()).then(() => {
      setHydrated(true);
    });
  }, []);

  // Activation gates CBT practice only — everything else stays available.
  useEffect(() => {
    if (isActivationLoading) return;
    if (!isActivated) {
      navigate("/activate", { replace: true });
    }
  }, [isActivationLoading, isActivated, navigate]);

  useEffect(() => {
    if (!hydrated) return;
    if (selectedSubjectsParameters.length < 3) {
      navigate("/");
    }
  }, [hydrated, selectedSubjectsParameters, navigate]);

  useEffect(() => {
    if (hasStoredQuestions) {
      if (fetchData) {
        setFetchData(false);
      }
    } else {
      if (!fetchData) {
        setFetchData(true);
      }
    }
  }, [hasStoredQuestions, fetchData, setFetchData]);

  useEffect(() => {
    if (questionsReady && !started) {
      startPractice();
    }
  }, [questionsReady, started, startPractice]);

  if (!isActivationLoading && !isActivated) {
    return <LoadingBlock label="Activation required to practice..." />;
  }

  if (!started) {
    return (
      <Status
        image="/assets/questions.svg"
        desc1="Preparing Questions..."
        desc2="Please wait while we prepare your practice session."
      />
    );
  }

  return <Practice />;
}
