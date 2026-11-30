import { Download } from "lucide-react";
import { AppButton, SurfaceCard } from "./ui";

type UpdateAvailableModalProps = {
  visible: boolean;
  version: string;
  installing: boolean;
  error: string | null;
  onInstall: () => void;
  onDismiss: () => void;
};

export function UpdateAvailableModal({
  visible,
  version,
  installing,
  error,
  onInstall,
  onDismiss,
}: UpdateAvailableModalProps) {
  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <SurfaceCard className="w-full max-w-sm border border-border p-6 shadow-2xl">
        <div className="flex flex-col gap-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Download className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold tracking-tight text-foreground">
              Update available. Install and restart?
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Version {version} is ready. Your practice data stays on this
              device.
            </p>
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <div className="flex flex-col gap-2">
            <AppButton
              label="Install and restart"
              icon={Download}
              loading={installing}
              onPress={onInstall}
            />
            <AppButton
              label="Not now"
              tone="ghost"
              disabled={installing}
              onPress={onDismiss}
            />
          </div>
        </div>
      </SurfaceCard>
    </div>
  );
}
