const faydaBaseUrl = process.env.FAYDA_API_BASE_URL;
const faydaApiKey = process.env.FAYDA_API_KEY;

export function faydaConfigured() {
  return Boolean(faydaBaseUrl && faydaApiKey);
}

export type FaydaVerificationResult = {
  faydaId: string;
  fullName: string;
  dateOfBirth?: string;
  verified: boolean;
  evidenceUrl?: string;
};
