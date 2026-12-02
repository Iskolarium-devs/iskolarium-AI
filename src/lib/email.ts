import nodemailer from "nodemailer";

interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
  text: string;
}

/**
 * Sends transactional email via:
 * 1. Gmail SMTP (if GMAIL_USER & GMAIL_APP_PASSWORD are set)
 * 2. Resend HTTP API (if RESEND_API_KEY is set)
 * 3. Console preview fallback in local development
 */
export async function sendTransactionalEmail({
  to,
  subject,
  html,
  text,
}: SendEmailParams): Promise<{ sent: boolean; provider: string }> {
  const gmailUser = process.env.GMAIL_USER || process.env.SMTP_USER;
  const gmailPass = process.env.GMAIL_APP_PASSWORD || process.env.SMTP_PASS;
  const resendKey = process.env.RESEND_API_KEY;
  const from =
    process.env.EMAIL_FROM ||
    (gmailUser ? `iSkolarium <${gmailUser}>` : "iSkolarium <noreply@iskolarium.ph>");

  if (gmailUser && gmailPass) {
    try {
      const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: { user: gmailUser, pass: gmailPass },
      });
      await transporter.sendMail({ from, to, subject, html, text });
      return { sent: true, provider: "gmail-smtp" };
    } catch (err) {
      console.error("Gmail SMTP email error:", err);
      return { sent: false, provider: "gmail-smtp-error" };
    }
  }

  if (resendKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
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
      console.error("Resend dispatch exception:", err);
      return { sent: false, provider: "exception" };
    }
  }

  console.info(`[Email Preview -> ${to}] ${subject}\n${text}`);
  return { sent: false, provider: "console-fallback" };
}
