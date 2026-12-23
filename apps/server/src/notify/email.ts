/**
 * Email via SMTP (ADR 0008). Without SMTP_URL, emails go to the log and the
 * development outbox (/dev/outbox).
 */
import nodemailer, { type Transporter } from 'nodemailer';
import type { AppContext } from '../context.js';
import { devOutbox } from '../db/schema.js';

let transport: Transporter | null = null;

export async function sendEmail(
  ctx: AppContext,
  to: string,
  subject: string,
  text: string,
  headers?: Record<string, string>,
  html?: string,
): Promise<void> {
  if (!ctx.config.smtp) {
    if (!ctx.config.isProduction) await ctx.db.insert(devOutbox).values({ to, subject, body: text });
    ctx.log.warn({ to, subject }, `No SMTP_URL configured – email not sent. Content:\n${text}`);
    return;
  }
  transport ??= nodemailer.createTransport(ctx.config.smtp.url);
  const { from, dkim } = ctx.config.smtp;
  // DKIM is signed here so mail stays signed for our domain whichever relay sends it.
  await transport.sendMail({
    from,
    to,
    subject,
    text,
    ...(html ? { html } : {}),
    ...(headers ? { headers } : {}),
    ...(dkim ? { dkim } : {}),
  });
}
