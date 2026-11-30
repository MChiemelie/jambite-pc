import { AppButton } from "@/components/jambite/ui";
import { APP_URL } from "@/libraries/config";
import { openExternalUrl } from "@/libraries/open-url";
import { saveConsent } from "@/services/privacy-consent";

export function PrivacyConsent({ onAccept }: { onAccept: () => void }) {
  const handleAccept = () => {
    saveConsent({
      analytics: true,
      personalData: true,
      deviceId: true,
      aiProcessing: true,
    });
    onAccept();
  };

  const handleLearnMore = () => {
    void openExternalUrl(`${APP_URL}/privacy`);
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-background p-4 text-foreground">
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-6 rounded-2xl border border-border bg-card p-8 shadow-lg text-center">
        <img src="/images/icons/shield.png" className="h-60 w-60" />

        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight">Privacy Policy</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Jambite collects profile details, device identifiers, and usage
            analytics to manage your account and keep the platform secure. We
            also process data using AI to provide personalized question
            explanations and improve overall app functionality.
          </p>
        </div>

        <div className="flex w-full flex-col sm:flex-row gap-3 pt-2">
          <div className="flex-1">
            <AppButton
              label="Learn More"
              tone="ghost"
              onPress={handleLearnMore}
            />
          </div>
          <div className="flex-1">
            <AppButton label="Continue" tone="primary" onPress={handleAccept} />
          </div>
        </div>
      </div>
    </div>
  );
}
