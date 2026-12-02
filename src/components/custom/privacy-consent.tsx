import { NoticeShell } from './notice-shell';
import { AppButton } from '@/components/jambite/ui';
import { APP_URL } from '@/libraries/config';
import { openExternalUrl } from '@/libraries/open-url';
import { saveConsent } from '@/services/privacy-consent';

export function PrivacyConsent({ onAccept }: { onAccept: () => void }) {
  const handleAccept = () => {
    saveConsent({ analytics: true, personalData: true, deviceId: true, aiProcessing: true });
    onAccept();
  };

  const handleLearnMore = () => {
    void openExternalUrl(`${APP_URL}/privacy`);
  };

  return (
    <NoticeShell image='shield'>
      <div className='mx-auto flex w-full max-w-md flex-col items-center gap-6 rounded-2xl border border-border bg-card p-8 text-center shadow-lg'>
        <div className='space-y-2'>
          <h1 className='text-2xl font-bold tracking-tight'>Privacy Policy</h1>
          <p className='text-sm leading-relaxed text-muted-foreground'>We collect your profile details, device ID and usage data to run your account and keep it safe. We use AI to explain questions and improve the app.</p>
        </div>

        <div className='flex w-full flex-col gap-3 pt-2 sm:flex-row'>
          <div className='flex-1'>
            <AppButton label='Learn More' tone='ghost' onPress={handleLearnMore} />
          </div>
          <div className='flex-1'>
            <AppButton label='Continue' tone='primary' onPress={handleAccept} />
          </div>
        </div>
      </div>
    </NoticeShell>
  );
}