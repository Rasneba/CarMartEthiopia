export type DealershipDocumentType = "trade_certificate" | "trade_license" | "tin_certificate" | "representative_authorization" | "additional";

export const dealershipDocumentTypes: { type: DealershipDocumentType; label: string; required: boolean; help: string }[] = [
  { type: "trade_certificate", label: "Trade certificate / business license", required: true, help: "Clear PDF, JPG, or PNG of the business registration certificate." },
  { type: "trade_license", label: "Current trade license", required: true, help: "The current license showing the business name, license number, and expiry date." },
  { type: "tin_certificate", label: "TIN certificate", required: true, help: "Business TIN certificate matching the registered TIN number." },
  { type: "representative_authorization", label: "Representative authorization", required: false, help: "Required when the authorized representative is not the account owner." },
  { type: "additional", label: "Additional supporting document", required: false, help: "Any other document requested by marketplace administrators." },
];

export const requiredDocumentTypes: DealershipDocumentType[] = ["trade_certificate", "trade_license", "tin_certificate"];

export function documentLabel(type: string) {
  return dealershipDocumentTypes.find((entry) => entry.type === type)?.label || "Supporting document";
}

export const dealershipStatusHelp: Record<string, string> = {
  Draft: "Registration is incomplete. Complete every required section and upload the business documents.",
  Submitted: "Your registration is queued for administrative review.",
  "Under Review": "An administrator is checking your business details and documents.",
  "More Information Required": "Documents or information need correction. Update the registration and resubmit.",
  Approved: "Your dealership is verified and can publish listings to the marketplace.",
  Rejected: "Verification failed. Review the reason, correct the details, and resubmit.",
  Suspended: "The dealership is temporarily restricted and cannot publish listings.",
  Expired: "The trade license requires renewal before the dealership can be verified again.",
};

export const dealershipStatuses = ["Draft", "Submitted", "Under Review", "More Information Required", "Approved", "Rejected", "Suspended", "Expired"] as const;
