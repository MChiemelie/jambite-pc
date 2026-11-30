import {
  BookOpen,
  Cpu,
  ExternalLink,
  History,
  Sparkles,
  X,
} from "lucide-react";
import { ACTIVATE_URL } from "@/libraries/config";
import { openExternalUrl } from "@/libraries/open-url";
import type { AnnualEditionInfo } from "@/types/update";
import { AppButton, SurfaceCard } from "./ui";

type AnnualEditionUpdateModalProps = {
  visible: boolean;
  updateInfo: AnnualEditionInfo | null;
  onDismiss: () => void;
};

export function AnnualEditionUpdateModal({
  visible,
  updateInfo,
  onDismiss,
}: AnnualEditionUpdateModalProps) {
  if (!visible || !updateInfo) {
    return null;
  }

  const isAnnualUpgrade = updateInfo.isNewAnnualEdition;
  const targetYear = updateInfo.latestMajorVersion;
  const currentYear = updateInfo.currentMajorVersion;

  const title = isAnnualUpgrade
    ? `Jambite ${targetYear} Edition is Here!`
    : `Update Available (v${updateInfo.latestVersion})`;

  const subtitle = isAnnualUpgrade
    ? `A new academic year edition has been released with updated syllabus and questions. A new code is needed for the new edition.`
    : `A new update is available with improvements and performance fixes.`;

  const handleOpenDownload = () => {
    void openExternalUrl(ACTIVATE_URL);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg animate-in fade-in zoom-in-95 duration-200">
        <SurfaceCard className="overflow-hidden border border-border p-6 shadow-2xl">
          <div className="flex flex-col gap-5">
            {/* Header with Icon and Close */}
            <div className="flex items-center justify-between">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Sparkles className="h-6 w-6" />
              </div>
              <button
                type="button"
                onClick={onDismiss}
                className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Title Section */}
            <div className="space-y-1">
              <h2 className="text-xl font-bold tracking-tight text-foreground">
                {title}
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {subtitle}
              </p>
            </div>

            {/* Features List */}
            <div className="flex flex-col gap-3 rounded-xl bg-muted/50 p-4">
              <div className="flex items-start gap-3">
                <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span className="text-sm text-foreground">
                  {isAnnualUpgrade
                    ? `Official ${targetYear} UTME/JAMB syllabus & curated past questions`
                    : "Updated past questions and verified solutions"}
                </span>
              </div>
              <div className="flex items-start gap-3">
                <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span className="text-sm text-foreground">
                  Enhanced AI tutor explanations for tricky questions
                </span>
              </div>
              <div className="flex items-start gap-3">
                <History className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span className="text-sm text-foreground">
                  Your existing practice history, streaks, and analytics stay
                  safe
                </span>
              </div>
            </div>

            {/* Annual Policy Notice */}
            {isAnnualUpgrade && (
              <div className="rounded-xl border border-border bg-card p-4 text-xs text-muted-foreground">
                <p>
                  <strong>Annual Activation Notice:</strong> As an annual
                  edition app, activations apply per examination year. Your{" "}
                  {currentYear} activation covered the {currentYear} syllabus.
                  Activating the {targetYear} edition unlocks all new past
                  questions and updates. A new activation code is needed for the
                  new edition.
                </p>
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-row items-center justify-end gap-3 pt-2">
              <AppButton label="Later" tone="ghost" onPress={onDismiss} />
              <AppButton
                label="Get New Edition"
                tone="primary"
                icon={ExternalLink}
                onPress={handleOpenDownload}
              />
            </div>
          </div>
        </SurfaceCard>
      </div>
    </div>
  );
}
