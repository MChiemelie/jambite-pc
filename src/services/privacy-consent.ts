const CONSENT_KEY = "jambite_privacy_consent";
const CONSENT_VERSION = 1;

type ConsentData = {
  version: number;
  acceptedAt: string;
  analytics: boolean;
  personalData: boolean;
  deviceId: boolean;
  aiProcessing: boolean;
};

export function hasGivenConsent(): boolean {
  try {
    const stored = localStorage.getItem(CONSENT_KEY);
    if (!stored) return false;
    const data = JSON.parse(stored) as ConsentData;
    return data.version >= CONSENT_VERSION;
  } catch {
    return false;
  }
}

export function saveConsent(
  consent: Omit<ConsentData, "version" | "acceptedAt">,
): void {
  const data: ConsentData = {
    version: CONSENT_VERSION,
    acceptedAt: new Date().toISOString(),
    ...consent,
  };
  localStorage.setItem(CONSENT_KEY, JSON.stringify(data));
}
