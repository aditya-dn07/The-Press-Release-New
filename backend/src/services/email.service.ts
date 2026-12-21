import { env } from "../config/env.js";
import { publicReleasePath, releaseRef } from "./slug.js";

// One function per message (TRD section 10): verify email, reset password, release approved,
// release rejected, organisation verified and contact message.

export type Email = {
  to: { email: string; name?: string };
  replyTo?: { email: string; name?: string };
  subject: string;
  html: string;
  text: string;
};

const BREVO_URL = "https://api.brevo.com/v3/smtp/email";
const SEND_TIMEOUT_MS = 10_000;

export async function sendWithBrevo(email: Email): Promise<void> {
  const res = await fetch(BREVO_URL, {
    method: "POST",
    headers: {
      "api-key": env.BREVO_API_KEY ?? "",
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      sender: { email: env.MAIL_FROM_EMAIL, name: env.MAIL_FROM_NAME },
      to: [email.to],
      ...(email.replyTo && { replyTo: email.replyTo }),
      subject: email.subject,
      htmlContent: email.html,
      textContent: email.text,
    }),
    signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Brevo responded ${res.status}: ${detail.slice(0, 300)}`);
  }
}

function printToConsole(email: Email): void {
  console.log(
    [
      "",
      "──────── email (MAIL_TRANSPORT=console) ────────",
      `To:      ${email.to.name ? `${email.to.name} <${email.to.email}>` : email.to.email}`,
      `Subject: ${email.subject}`,
      "",
      email.text,
      "────────────────────────────────────────────────",
      "",
    ].join("\n"),
  );
}

/** The transport. An object (not a bare function) so tests can spy on `send`. */
export const emailTransport = {
  async send(email: Email): Promise<void> {
    if (env.MAIL_TRANSPORT === "brevo") await sendWithBrevo(email);
    else printToConsole(email);
  },
};

/** Sends and reports success instead of throwing; failures are logged (TRD section 10). */
async function deliver(email: Email): Promise<boolean> {
  try {
    await emailTransport.send(email);
    return true;
  } catch (err) {
    console.error(`Email "${email.subject}" to ${email.to.email} failed:`, err);
    return false;
  }
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function layout(heading: string, paragraphs: string[], button?: { label: string; url: string }) {
  const html = `<!doctype html><html><body style="margin:0;background:#f5f7fa;font-family:Arial,sans-serif;color:#393a3c">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border:1px solid #d9dee7;border-radius:8px">
<tr><td style="padding:32px">
<p style="margin:0 0 24px;font-family:Georgia,serif;font-size:20px;font-weight:bold;color:#001e50">The Press Release</p>
<h1 style="margin:0 0 16px;font-family:Georgia,serif;font-size:24px;color:#001e50">${escapeHtml(heading)}</h1>
${paragraphs.map((p) => `<p style="margin:0 0 16px;line-height:1.5">${escapeHtml(p)}</p>`).join("\n")}
${
  button
    ? `<p style="margin:24px 0"><a href="${escapeHtml(button.url)}" style="display:inline-block;background:#001e50;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:6px">${escapeHtml(button.label)}</a></p>
<p style="margin:0;font-size:13px;color:#5b5e63">If the button does not work, copy this link into your browser:<br><a href="${escapeHtml(button.url)}" style="color:#0046b6;word-break:break-all">${escapeHtml(button.url)}</a></p>`
    : ""
}
</td></tr></table></td></tr></table></body></html>`;
  const text = [
    heading,
    "",
    ...paragraphs,
    ...(button ? ["", `${button.label}: ${button.url}`] : []),
  ].join("\n");
  return { html, text };
}

/** Reader and publisher accounts log in through different pages (PRD 4.1). */
export type AccountPortal = "reader" | "publisher";
const portalLogin = (portal: AccountPortal) =>
  portal === "publisher"
    ? { name: "Publisher login", url: `${env.FRONTEND_URL}/publisher/login` }
    : { name: "Reader login", url: `${env.FRONTEND_URL}/login` };

export function sendVerifyEmail(
  to: { email: string; name: string },
  token: string,
  portal: AccountPortal = "reader",
) {
  const url = `${env.FRONTEND_URL}/verify-email?token=${encodeURIComponent(token)}&portal=${portal}`;
  const login = portalLogin(portal);
  const { html, text } = layout(
    "Confirm your email address",
    [
      `Hi ${to.name},`,
      "Please confirm your email address to finish setting up your account. The link is valid for 24 hours.",
      `When you come back, log in through ${login.name}: ${login.url}`,
      "If you did not create an account, you can ignore this email.",
    ],
    { label: "Confirm email address", url },
  );
  return deliver({ to, subject: "Confirm your email address", html, text });
}

export function sendResetPassword(
  to: { email: string; name: string },
  token: string,
  portal: AccountPortal = "reader",
) {
  const url = `${env.FRONTEND_URL}/reset-password?token=${encodeURIComponent(token)}&portal=${portal}`;
  const login = portalLogin(portal);
  const { html, text } = layout(
    "Reset your password",
    [
      `Hi ${to.name},`,
      "We received a request to reset your password. The link is valid for 1 hour and can be used once.",
      `After that, log in through ${login.name}: ${login.url}`,
      "If you did not ask for this, you can ignore this email; your password will not change.",
    ],
    { label: "Choose a new password", url },
  );
  return deliver({ to, subject: "Reset your password", html, text });
}

type Recipient = { email: string; name: string };

export function sendReleaseApproved(
  to: Recipient,
  release: { title: string; slug: string; organisationSlug: string },
) {
  const url = `${env.FRONTEND_URL}${publicReleasePath(release.organisationSlug, release.slug)}`;
  const { html, text } = layout(
    "Your release is published",
    [
      `Hi ${to.name},`,
      `Good news: our team has approved “${release.title}”. It is now live on The Press Release.`,
    ],
    { label: "View your release", url },
  );
  return deliver({ to, subject: `Published: ${release.title}`, html, text });
}

export function sendReleaseRejected(
  to: Recipient,
  release: { code: string; title: string },
  reason: string,
) {
  const url = `${env.FRONTEND_URL}/dashboard/releases/${releaseRef(release.title, release.code)}/edit`;
  const { html, text } = layout(
    "Your release needs changes",
    [
      `Hi ${to.name},`,
      `Our team has reviewed “${release.title}” and could not publish it yet. The reviewer wrote:`,
      reason,
      "You can edit the release and submit it again.",
    ],
    { label: "Edit your release", url },
  );
  return deliver({ to, subject: `Changes needed: ${release.title}`, html, text });
}

export function sendOrganisationVerified(to: Recipient, organisation: { name: string }) {
  const url = `${env.FRONTEND_URL}/dashboard`;
  const { html, text } = layout(
    "Your organisation is verified",
    [
      `Hi ${to.name},`,
      `${organisation.name} is now verified on The Press Release. You can submit releases for review.`,
      `Log in through Publisher login: ${env.FRONTEND_URL}/publisher/login`,
    ],
    { label: "Go to your dashboard", url },
  );
  return deliver({ to, subject: `${organisation.name} is verified`, html, text });
}

export function sendContactMessage(message: {
  name: string;
  email: string;
  subject: string;
  message: string;
}) {
  const { html, text } = layout(`Contact form: ${message.subject}`, [
    `From: ${message.name} <${message.email}>`,
    ...message.message.split(/\n{2,}/),
  ]);
  return deliver({
    to: { email: env.CONTACT_RECIPIENT },
    replyTo: { email: message.email, name: message.name },
    subject: `Contact form: ${message.subject}`,
    html,
    text,
  });
}
