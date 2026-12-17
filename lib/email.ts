import { Resend } from "resend";

let resendClient: Resend | null = null;

function getResend(): Resend | null {
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  if (!resendClient) {
    resendClient = new Resend(key);
  }
  return resendClient;
}

const FROM_ADDRESS = "AI Receptionist <onboarding@resend.dev>";

export async function sendEmail(params: {
  to: string;
  subject: string;
  text: string;
}): Promise<void> {
  const resend = getResend();
  if (!resend) {
    console.info("[email:dev-noop]", {
      to: params.to,
      subject: params.subject,
    });
    return;
  }

  try {
    await resend.emails.send({
      from: FROM_ADDRESS,
      to: params.to,
      subject: params.subject,
      text: params.text,
    });
  } catch (err) {
    console.error("[email:send-failed]", err);
  }
}
