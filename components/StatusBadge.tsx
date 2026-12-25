const tones: Record<string, "good" | "wait" | "bad"> = {
  Live: "good", Active: "good", Approved: "good", Verified: "good", Replied: "good", Resolved: "good", Uploaded: "good",
  "In review": "wait", Pending: "wait", Submitted: "wait", "Under Review": "wait", "More Information Required": "wait", Reserved: "wait", New: "wait", Open: "wait", Invited: "wait",
  "Needs changes": "bad", Rejected: "bad", Suspended: "bad", Expired: "bad", Flagged: "bad", Removed: "bad",
};

const labels: Record<string, string> = { "More Information Required": "Requires additional documents", "Under Review": "In review" };

export function StatusBadge({ status }: { status: string }) {
  return <span className={`status-badge ${tones[status] || ""}`}>{labels[status] || status}</span>;
}

/** One plain status for a listing, instead of separate moderation, lifecycle, and availability values. */
export function listingState(moderation: string, status: string) {
  if (moderation === "Rejected") return "Needs changes";
  if (moderation !== "Approved") return status === "Archived" ? "Archived" : "In review";
  return status === "Active" ? "Live" : status === "Unavailable" ? "Hidden" : status;
}
