interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
  text: string;
}

/**
 * Sends transactional email via Resend HTTP API if RESEND_API_KEY is set,
 * otherwise logs cleanly in development without throwing.
 */
export async function sendTransactionalEmail({
  to,
  subject,
  html,
  text,
}: SendEmailParams): Promise<{ sent: boolean; provider: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || "Iskolarium <noreply@iskolarium.ph>";

  if (!apiKey) {
    console.info(`[Email Preview -> ${to}] ${subject}\n${text}`);
    return { sent: false, provider: "console-fallback" };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [to], subject, html, text }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("Resend email error:", errText);
      return { sent: false, provider: "resend-error" };
    }

    return { sent: true, provider: "resend" };
  } catch (err) {
    console.error("Email dispatch exception:", err);
    return { sent: false, provider: "exception" };
  }
}
