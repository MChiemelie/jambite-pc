import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Status from "@/components/custom/status";
import { AppButton, LoadingBlock, SurfaceCard } from "@/components/custom/ui";
import { useFetchQuestions } from "@/hooks/use-questions";
import { usePracticeGate } from "@/stores/activation";
import type { User } from "@/types";
import { Practice } from "../components/practice";
import { useAuthStore } from "../stores/auth";
import {
  useFetchData,
  useHasUnfinishedSession,
  usePracticeActions,
  usePracticeStore,
  useQuestions,
  useSelectedSubjectsParameters,
} from "../stores/practice";

export function PracticePage() {
  const navigate = useNavigate();
  const hasStarted = useRef(false);
  const gateChecked = useRef(false);
  const gate = usePracticeGate();
  const selectedSubjectsParameters = useSelectedSubjectsParameters();
  const storedFetchData = useFetchData();
  const storedQuestions = useQuestions();
  const hasUnfinishedSession = useHasUnfinishedSession();

  const {
    setUser,
    setQuestions,
    setFetchData,
    resumeSavedSession,
    discardSavedSession,
  } = usePracticeActions();
  const user = useAuthStore((state) => state.user);

  const [started, setStarted] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [resumePromptResolved, setResumePromptResolved] = useState(false);

  const gateAllowed = !gate.isLoading && gate.allowed;
  const showResumeBanner =
    hydrated && hasUnfinishedSession && !resumePromptResolved;

  // Nothing fetches or starts until the gate has resolved and the resume
  // prompt has been answered.
  const fetchData = gateAllowed && !showResumeBanner && storedFetchData;

  const { questions, questionsLoading, questionsError, retry } =
    useFetchQuestions(fetchData);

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
    if (!gateAllowed || showResumeBanner) return;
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
    gateAllowed,
    showResumeBanner,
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

  // Read the gate once. No activation recheck once the session is underway.
  useEffect(() => {
    if (gate.isLoading || gateChecked.current) return;
    gateChecked.current = true;
    if (!gate.allowed) {
      navigate("/activate", { replace: true });
    }
  }, [gate.isLoading, gate.allowed, navigate]);

  useEffect(() => {
    if (!hydrated || !gateAllowed || showResumeBanner) return;
    if (selectedSubjectsParameters.length < 3) {
      navigate("/");
    }
  }, [
    hydrated,
    gateAllowed,
    showResumeBanner,
    selectedSubjectsParameters,
    navigate,
  ]);

  useEffect(() => {
    if (!gateAllowed || showResumeBanner) return;
    if (hasStoredQuestions) {
      if (storedFetchData) {
        setFetchData(false);
      }
    } else {
      if (!storedFetchData) {
        setFetchData(true);
      }
    }
  }, [
    gateAllowed,
    showResumeBanner,
    hasStoredQuestions,
    storedFetchData,
    setFetchData,
  ]);

  useEffect(() => {
    if (questionsReady && !started && gateAllowed && !showResumeBanner) {
      startPractice();
    }
  }, [questionsReady, started, gateAllowed, showResumeBanner, startPractice]);

  const handleResume = useCallback(async () => {
    await resumeSavedSession();
    setResumePromptResolved(true);
  }, [resumeSavedSession]);

  const handleDiscard = useCallback(() => {
    discardSavedSession();
    setResumePromptResolved(true);
  }, [discardSavedSession]);

  if (gate.isLoading) {
    return <LoadingBlock label="Checking access..." />;
  }

  if (!gate.allowed) {
    return <LoadingBlock label="Activation required to practice..." />;
  }

  if (showResumeBanner) {
    return (
      <SurfaceCard className="mx-auto mt-16 w-fit">
        <div className="flex flex-col gap-3">
          <p className="text-sm font-medium">
            You have an unfinished practice.
          </p>
          <div className="flex flex-row gap-2">
            <AppButton
              label="Resume"
              size="short"
              onPress={() => void handleResume()}
            />
            <AppButton
              label="Discard"
              tone="ghost"
              size="short"
              onPress={handleDiscard}
            />
          </div>
        </div>
      </SurfaceCard>
    );
  }

  if (questionsError) {
    return (
      <SurfaceCard className="mx-auto mt-16 w-fit">
        <div className="flex flex-col gap-3">
          <img
            src="/images/icons/wifi.png"
            alt=""
            width={48}
            height={48}
            className="mx-auto h-12 w-12 object-contain"
          />
          <p className="text-sm font-medium text-destructive">
            Could not load questions.
          </p>
          <AppButton label="Retry" size="short" onPress={retry} />
        </div>
      </SurfaceCard>
    );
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
