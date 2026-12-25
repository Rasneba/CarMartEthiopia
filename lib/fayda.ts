/** Server only. Client components receive the result as a prop. */
export function faydaConfigured() {
  return Boolean(process.env.FAYDA_API_BASE_URL && process.env.FAYDA_API_KEY);
}

export type FaydaVerificationResult = {
  faydaId: string;
  fullName: string;
  dateOfBirth?: string;
  verified: boolean;
  evidenceUrl?: string;
};
