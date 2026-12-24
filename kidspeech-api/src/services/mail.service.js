import nodemailer from 'nodemailer'
import { config } from '../config.js'

let transporter = null
function getTransporter() {
  if (!config.smtp.host) return null
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
    })
  }
  return transporter
}

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

export async function sendResetEmail({ to, name, link }) {
  const minutes = config.resetMinutes
  const mailer = getTransporter()

  // No SMTP set (development): show the link here instead of emailing it
  if (!mailer) {
    console.log(`\n[email not configured] Password reset link for ${to}:\n${link}\n`)
    return
  }

  await mailer.sendMail({
    from: config.smtp.from,
    to,
    subject: 'Reset your KidSpeech password',
    text:
      `Hello ${name},\n\n` +
      `We received a request to reset your KidSpeech password. Open this link to choose a new one ` +
      `(it works for ${minutes} minutes and only once):\n\n${link}\n\n` +
      `If you did not ask for this, ignore this email. Your password will not change.\n\nKidSpeech`,
    html:
      `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#1F2937">` +
      `<h2 style="color:#7C5CFF">KidSpeech</h2>` +
      `<p>Hello ${escapeHtml(name)},</p>` +
      `<p>We received a request to reset your password. The link works for ${minutes} minutes and only once.</p>` +
      `<p><a href="${link}" style="display:inline-block;background:#7C5CFF;color:#fff;padding:12px 24px;border-radius:999px;text-decoration:none;font-weight:bold">Choose a new password</a></p>` +
      `<p style="font-size:13px;color:#6B7280">If the button does not work, copy this link into your browser:<br>${escapeHtml(link)}</p>` +
      `<p style="font-size:13px;color:#6B7280">If you did not ask for this, ignore this email. Your password will not change.</p></div>`,
  })
}
