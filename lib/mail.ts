export async function sendPasswordResetEmail(input: { to: string; name: string; token: string }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  if (!apiKey || !from) {
    console.warn("Password reset email was not sent because RESEND_API_KEY or EMAIL_FROM is not configured.");
    return { sent: false, reason: "email_delivery_not_configured" as const };
  }
  const resetUrl = `${siteUrl}/reset-password?token=${encodeURIComponent(input.token)}`;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: "Reset your CarMart Ethiopia password",
        html: `<p>Hello ${input.name.replace(/[<>&]/g, "")},</p><p>Use this link within one hour to reset your CarMart Ethiopia password:</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>If you did not request this, you can ignore this email.</p>`,
      }),
    });
    if (!response.ok) throw new Error(`Email provider returned ${response.status}`);
    return { sent: true as const };
  } catch (error) {
    console.error("Password reset email delivery failed:", error instanceof Error ? error.message : "unknown error");
    return { sent: false, reason: "email_delivery_failed" as const };
  }
}
