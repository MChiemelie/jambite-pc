import type { Update } from "@tauri-apps/plugin-updater";
import { Award, RefreshCcw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import OfflineBanner from "@/components/custom/offline-banner";
import WhatsAppFloat from "@/components/custom/whatsapp-float";
import {
  DashboardGreeting,
  DashboardTrackerGrid,
  StreakCard,
  WordOfDayCard,
} from "@/components/dashboard";
import {
  AnnualEditionUpdateModal,
  AppButton,
  EmptyState,
  LoadingBlock,
  SurfaceCard,
  UpdateAvailableModal,
} from "@/components/jambite";
import { calculateAnalytics } from "@/helpers/analytics";
import { calculateStreaks } from "@/helpers/streak";
import { checkForAppUpdates } from "@/services/app-update";
import { getUserData } from "@/services/user";
import { getWordFeed } from "@/services/words";
import type { AnnualEditionInfo } from "@/types/update";
import { SelectSubjects } from "./Subjects";

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);
  const [analytics, setAnalytics] = useState<any>(null);
  const [streak, setStreak] = useState({
    currentStreak: 0,
    longestStreak: 0,
    practiceDates: [] as string[],
  });
  const [words, setWords] = useState<any[]>([]);
  const [wordIndex, setWordIndex] = useState(0);
  const [updateInfo, setUpdateInfo] = useState<AnnualEditionInfo | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [availableUpdate, setAvailableUpdate] = useState<{
    update: Update;
    version: string;
  } | null>(null);
  const [installing, setInstalling] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);

    const userResult = await getUserData().then(
      (v) => ({ status: "fulfilled" as const, value: v }),
      (e) => {
        console.error("User fetch failed", e);
        return { status: "rejected" as const, reason: e };
      },
    );

    if (userResult.status === "fulfilled") setUser(userResult.value);

    const [analyticsResult, streakResult, wordsResult] =
      await Promise.allSettled([
        calculateAnalytics(),
        calculateStreaks(),
        getWordFeed(5),
      ]);

    if (analyticsResult.status === "fulfilled")
      setAnalytics(analyticsResult.value);
    if (streakResult.status === "fulfilled") setStreak(streakResult.value);
    if (wordsResult.status === "fulfilled") {
      setWords(wordsResult.value);
      setWordIndex((current) =>
        wordsResult.value.length === 0
          ? 0
          : Math.min(current, wordsResult.value.length - 1),
      );
    }

    if (
      userResult.status === "rejected" &&
      analyticsResult.status === "rejected" &&
      streakResult.status === "rejected"
    ) {
      setError("We could not load your dashboard right now.");
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    loadDashboard();
    let cancelled = false;
    checkForAppUpdates()
      .then((result) => {
        if (cancelled) {
          if (result.status === "ready") void result.update.close();
          return;
        }
        if (result.status === "annual") {
          setUpdateInfo(result.info);
          setShowUpdateModal(true);
        } else if (result.status === "ready") {
          setAvailableUpdate({
            update: result.update,
            version: result.version,
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [loadDashboard]);

  const dismissUpdate = () => {
    if (availableUpdate) void availableUpdate.update.close();
    setAvailableUpdate(null);
    setUpdateError(null);
  };

  const installUpdate = async () => {
    if (!availableUpdate || installing) return;
    setInstalling(true);
    setUpdateError(null);
    try {
      // On Windows this exits the app and hands over to the NSIS installer.
      await availableUpdate.update.downloadAndInstall();
    } catch {
      setUpdateError("Update failed. Try again later.");
      setInstalling(false);
    }
  };

  if (loading && !analytics) {
    return <LoadingBlock label="Setting up dashboard..." />;
  }

  if (!analytics && error) {
    return (
      <div className="flex flex-1 px-4 py-10">
        <EmptyState
          icon={Award}
          title="Dashboard unavailable"
          description={error}
          action={
            <AppButton
              label="Try again"
              icon={RefreshCcw}
              onPress={() => loadDashboard()}
            />
          }
        />
      </div>
    );
  }

  const pa = analytics?.practiceAnalytics || {};
  const bestSubject = analytics?.subjectsScoreData?.[0]?.subject || "None";

  const accuracy =
    pa.totalAttempts > 0
      ? Math.round((pa.totalCorrect / pa.totalAttempts) * 100)
      : 0;

  const highestScore = analytics?.highestScore || { totalScore: 0 };
  const bestPractice = analytics?.bestPractice || { duration: 0 };
  const bestPerformance = analytics?.subjectsScoreData?.[0] || {
    subject: "None",
    score: 0,
  };

  return (
    <div className="relative mx-auto flex w-full flex-col gap-6 overflow-auto px-4 py-2">
      <OfflineBanner />
      <div className="flex flex-col lg:flex-row gap-4">
        <div className="flex flex-row lg:flex-col gap-4 lg:w-[40%] w-full bg-yellow-400 justify-center lg:justify-between">
          <SurfaceCard>
            <div className="flex flex-col gap-4 flex-1 bg-red-400">
              <DashboardGreeting
                fullname={user?.fullname || "Jambite"}
                practiceCount={pa.totalPractices ?? 0}
                currentStreak={streak.currentStreak}
                unsyncedCount={0}
                withCard={false}
              />
              <DashboardTrackerGrid
                analytics={{
                  accuracy,
                  totalCorrect: pa.totalCorrect ?? 0,
                  totalAttempts: pa.totalAttempts ?? 0,
                  totalQuestions: pa.totalQuestions ?? 0,
                  totalPractices: pa.totalPractices ?? 0,
                  totalScore: pa.totalScore ?? 0,
                  bestScore: highestScore.totalScore ?? 0,
                  bestDuration: bestPractice.duration ?? 0,
                  bestSubject,
                  bestSubjectScore: bestPerformance.score ?? 0,
                }}
                userRank={undefined}
                unsyncedCount={0}
              />
            </div>
          </SurfaceCard>
          <StreakCard
            currentStreak={streak.currentStreak}
            longestStreak={streak.longestStreak}
            practiceDates={streak.practiceDates}
          />
        </div>

        <div className="flex w-full flex-col gap-4 md:flex-row">
          <div className="flex-1">
            <SelectSubjects />
          </div>
          <div className="flex-1">
            <WordOfDayCard
              words={words}
              currentIndex={wordIndex}
              onPrevious={() =>
                setWordIndex((current) => Math.max(0, current - 1))
              }
              onNext={() =>
                setWordIndex((current) =>
                  Math.min(words.length - 1, current + 1),
                )
              }
            />
          </div>
        </div>
      </div>

      <WhatsAppFloat />
      <AnnualEditionUpdateModal
        visible={showUpdateModal}
        updateInfo={updateInfo}
        onDismiss={() => setShowUpdateModal(false)}
      />
      <UpdateAvailableModal
        visible={availableUpdate !== null}
        version={availableUpdate?.version ?? ""}
        installing={installing}
        error={updateError}
        onInstall={() => void installUpdate()}
        onDismiss={dismissUpdate}
      />
    </div>
  );
}
