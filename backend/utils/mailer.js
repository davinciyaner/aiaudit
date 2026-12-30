import nodemailer from 'nodemailer';
import { BOOKING } from '../config/booking.js';
import { formatSlot, buildIcs } from './bookingTime.js';

const APP_URL = (process.env.APP_URL || process.env.ALLOWED_ORIGIN || 'https://www.scanora.ai').replace(/\/+$/, '');

// adminNotifyHtml() rendert Werte, die teils direkt aus User-Input stammen (z.B. die vom Nutzer
// eingegebene E-Mail-Adresse im Sample-Report-Formular), ungeprueft in das HTML der internen
// Admin-Benachrichtigung (CodeQL js/xss). Escaping vor der Interpolation verhindert, dass so ein
// Wert als HTML/Script im Admin-Postfach ausgefuehrt wird.
function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
}

const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
    },
});

export async function sendTicketStatusChanged(ticket, newStatus) {
    const language = ticket.language === 'en' ? 'en' : 'de'
    const statusUrl = `${APP_URL}/support/${ticket.ticketNumber}`
    const configs = language === 'en' ? {
        in_progress: {
            subject: `[${ticket.ticketNumber}] We're on it`,
            headline: "We're on it!",
            body: 'Sorry for the inconvenience — we\'ve received your ticket and are working on it as quickly as possible. A team member has already taken over your request and is working on a solution.',
            statusLabel: 'In progress',
            statusColor: '#3b82f6',
            dotColor: '#3b82f6',
        },
        closed: {
            subject: `[${ticket.ticketNumber}] Your ticket has been closed`,
            headline: 'Ticket closed ✓',
            body: 'Your support ticket has been successfully handled and closed. We hope we could help. If you have further questions, feel free to open a new ticket anytime.',
            statusLabel: 'Closed',
            statusColor: '#10b981',
            dotColor: '#10b981',
        },
    } : {
        in_progress: {
            subject: `[${ticket.ticketNumber}] Wir kümmern uns um dein Anliegen`,
            headline: 'Wir sind dran!',
            body: 'Bitte entschuldige die Unannehmlichkeiten — wir haben dein Ticket erhalten und kümmern uns so schnell wie möglich darum. Ein Mitarbeiter hat dein Anliegen bereits übernommen und arbeitet an einer Lösung für dich.',
            statusLabel: 'Wird bearbeitet',
            statusColor: '#3b82f6',
            dotColor: '#3b82f6',
        },
        closed: {
            subject: `[${ticket.ticketNumber}] Dein Ticket wurde geschlossen`,
            headline: 'Ticket geschlossen ✓',
            body: 'Dein Support-Ticket wurde erfolgreich bearbeitet und geschlossen. Wir hoffen, wir konnten dir weiterhelfen. Bei weiteren Fragen kannst du jederzeit ein neues Ticket erstellen.',
            statusLabel: 'Geschlossen',
            statusColor: '#10b981',
            dotColor: '#10b981',
        },
    }
    const cfg = configs[newStatus]
    if (!cfg) return
    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: ticket.email,
        subject: cfg.subject,
        text: language === 'en'
            ? `Hi ${ticket.name},\n\n${cfg.body}\n\nTicket number: ${ticket.ticketNumber}\nSubject: ${ticket.subject}\n\nTrack status: ${statusUrl}\n\nYour Scanora Team`
            : `Hallo ${ticket.name},\n\n${cfg.body}\n\nTicketnummer: ${ticket.ticketNumber}\nBetreff: ${ticket.subject}\n\nStatus verfolgen: ${statusUrl}\n\nDein Scanora Team`,
        html: ticketStatusChangedHtml(ticket, cfg, statusUrl, language),
    })
}

function ticketStatusChangedHtml(ticket, cfg, statusUrl, language = 'de') {
    if (language === 'en') {
        return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#05080f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#05080f;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr><td align="center" style="padding-bottom:32px;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="width:40px;height:40px;">
              <img src="${APP_URL}/icon.png" width="40" height="40" alt="Scanora" style="display:block;width:40px;height:40px;border-radius:12px;" />
            </td>
            <td style="padding-left:10px;vertical-align:middle;">
              <span style="color:#ffffff;font-size:20px;font-weight:700;">Scanora</span>
            </td>
          </tr></table>
        </td></tr>
        <tr><td style="background:#0d1117;border:1px solid rgba(255,255,255,0.07);border-radius:20px;padding:40px;">
          <p style="margin:0 0 6px;font-size:24px;font-weight:700;color:#ffffff;">${cfg.headline}</p>
          <p style="margin:0 0 28px;font-size:15px;color:#94a3b8;line-height:1.6;">Hi ${escapeHtml(ticket.name)}, ${cfg.body}</p>
          <table cellpadding="0" cellspacing="0" width="100%" style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:12px;padding:20px;margin-bottom:28px;">
            <tr><td>
              <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;">Ticket number</p>
              <p style="margin:0 0 16px;font-size:16px;font-weight:700;color:#a78bfa;letter-spacing:0.05em;">${ticket.ticketNumber}</p>
              <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;">Subject</p>
              <p style="margin:0 0 16px;font-size:14px;color:#e2e8f0;">${escapeHtml(ticket.subject)}</p>
              <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;">Status</p>
              <p style="margin:0;font-size:13px;color:${cfg.statusColor};font-weight:600;">&#x25CF; ${cfg.statusLabel}</p>
            </td></tr>
          </table>
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="background:linear-gradient(135deg,#7c3aed,#06b6d4);border-radius:12px;padding:1px;">
              <a href="${statusUrl}" style="display:block;background:#0d1117;border-radius:11px;padding:12px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">
                View ticket &rarr;
              </a>
            </td>
          </tr></table>
          <hr style="border:none;border-top:1px solid rgba(255,255,255,0.06);margin:28px 0;"/>
          <p style="margin:0;font-size:14px;color:#64748b;">Talk soon,<br/><strong style="color:#94a3b8;">Your Scanora Support Team</strong></p>
        </td></tr>
        <tr><td align="center" style="padding-top:24px;">
          <p style="margin:0;font-size:11px;color:#334155;">You're receiving this email because you opened a support ticket on <a href="${APP_URL}" style="color:#475569;text-decoration:none;">scanora.ai</a>.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
    }

    return `<!DOCTYPE html>
<html lang="de">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#05080f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#05080f;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr><td align="center" style="padding-bottom:32px;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="width:40px;height:40px;">
              <img src="${APP_URL}/icon.png" width="40" height="40" alt="Scanora" style="display:block;width:40px;height:40px;border-radius:12px;" />
            </td>
            <td style="padding-left:10px;vertical-align:middle;">
              <span style="color:#ffffff;font-size:20px;font-weight:700;">Scanora</span>
            </td>
          </tr></table>
        </td></tr>
        <tr><td style="background:#0d1117;border:1px solid rgba(255,255,255,0.07);border-radius:20px;padding:40px;">
          <p style="margin:0 0 6px;font-size:24px;font-weight:700;color:#ffffff;">${cfg.headline}</p>
          <p style="margin:0 0 28px;font-size:15px;color:#94a3b8;line-height:1.6;">Hallo ${escapeHtml(ticket.name)}, ${cfg.body}</p>
          <table cellpadding="0" cellspacing="0" width="100%" style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:12px;padding:20px;margin-bottom:28px;">
            <tr><td>
              <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;">Ticketnummer</p>
              <p style="margin:0 0 16px;font-size:16px;font-weight:700;color:#a78bfa;letter-spacing:0.05em;">${ticket.ticketNumber}</p>
              <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;">Betreff</p>
              <p style="margin:0 0 16px;font-size:14px;color:#e2e8f0;">${escapeHtml(ticket.subject)}</p>
              <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;">Status</p>
              <p style="margin:0;font-size:13px;color:${cfg.statusColor};font-weight:600;">&#x25CF; ${cfg.statusLabel}</p>
            </td></tr>
          </table>
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="background:linear-gradient(135deg,#7c3aed,#06b6d4);border-radius:12px;padding:1px;">
              <a href="${statusUrl}" style="display:block;background:#0d1117;border-radius:11px;padding:12px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">
                Ticket ansehen &rarr;
              </a>
            </td>
          </tr></table>
          <hr style="border:none;border-top:1px solid rgba(255,255,255,0.06);margin:28px 0;"/>
          <p style="margin:0;font-size:14px;color:#64748b;">Bis bald,<br/><strong style="color:#94a3b8;">Dein Scanora Support-Team</strong></p>
        </td></tr>
        <tr><td align="center" style="padding-top:24px;">
          <p style="margin:0;font-size:11px;color:#334155;">Du erhältst diese E-Mail, weil du ein Support-Ticket auf <a href="${APP_URL}" style="color:#475569;text-decoration:none;">scanora.ai</a> erstellt hast.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

export async function sendTicketCreatedUser(ticket) {
    const language = ticket.language === 'en' ? 'en' : 'de'
    const statusUrl = `${APP_URL}/support/${ticket.ticketNumber}`
    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: ticket.email,
        subject: language === 'en'
            ? `[${ticket.ticketNumber}] Your support ticket has been created`
            : `[${ticket.ticketNumber}] Dein Support-Ticket wurde erstellt`,
        text: language === 'en'
            ? `Hi ${ticket.name},\n\nyour ticket "${ticket.subject}" has been created successfully.\nTicket number: ${ticket.ticketNumber}\n\nCheck status: ${statusUrl}\n\nWe'll get back to you as soon as possible.\n\nYour Scanora Team`
            : `Hallo ${ticket.name},\n\ndein Ticket "${ticket.subject}" wurde erfolgreich erstellt.\nTicketnummer: ${ticket.ticketNumber}\n\nStatus prüfen: ${statusUrl}\n\nWir melden uns so schnell wie möglich.\n\nDein Scanora Team`,
        html: ticketUserHtml(ticket, statusUrl, language),
    })
}

export async function sendTicketCreatedAdmin(ticket) {
    const adminEmail = process.env.ADMIN_EMAIL || process.env.SMTP_USER
    const adminUrl = `${APP_URL}/support/admin`
    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: adminEmail,
        subject: `[${ticket.ticketNumber}] Neues Support-Ticket: ${ticket.subject}`,
        text: `Neues Ticket von ${ticket.name} (${ticket.email})\n\nBetreff: ${ticket.subject}\n\nNachricht:\n${ticket.message}\n\nAdmin-Panel: ${adminUrl}`,
        html: ticketAdminHtml(ticket, adminUrl),
    })
}

function ticketUserHtml(ticket, statusUrl, language = 'de') {
    if (language === 'en') {
        return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#05080f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#05080f;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr><td align="center" style="padding-bottom:32px;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="width:40px;height:40px;">
              <img src="${APP_URL}/icon.png" width="40" height="40" alt="Scanora" style="display:block;width:40px;height:40px;border-radius:12px;" />
            </td>
            <td style="padding-left:10px;vertical-align:middle;">
              <span style="color:#ffffff;font-size:20px;font-weight:700;">Scanora</span>
            </td>
          </tr></table>
        </td></tr>
        <tr><td style="background:#0d1117;border:1px solid rgba(255,255,255,0.07);border-radius:20px;padding:40px;">
          <p style="margin:0 0 6px;font-size:24px;font-weight:700;color:#ffffff;">Ticket created &#x2713;</p>
          <p style="margin:0 0 28px;font-size:15px;color:#94a3b8;line-height:1.6;">Hi ${escapeHtml(ticket.name)}, we've received your request and will get back to you as soon as possible.</p>
          <table cellpadding="0" cellspacing="0" width="100%" style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:12px;padding:20px;margin-bottom:28px;">
            <tr><td>
              <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;">Ticket number</p>
              <p style="margin:0 0 16px;font-size:18px;font-weight:700;color:#a78bfa;letter-spacing:0.05em;">${ticket.ticketNumber}</p>
              <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;">Subject</p>
              <p style="margin:0 0 16px;font-size:14px;color:#e2e8f0;">${escapeHtml(ticket.subject)}</p>
              <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;">Status</p>
              <p style="margin:0;font-size:13px;color:#f59e0b;font-weight:600;">&#x25CF; Waiting for support</p>
            </td></tr>
          </table>
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="background:linear-gradient(135deg,#7c3aed,#06b6d4);border-radius:12px;padding:1px;">
              <a href="${statusUrl}" style="display:block;background:#0d1117;border-radius:11px;padding:12px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">
                Track status &rarr;
              </a>
            </td>
          </tr></table>
          <hr style="border:none;border-top:1px solid rgba(255,255,255,0.06);margin:28px 0;"/>
          <p style="margin:0;font-size:14px;color:#64748b;">Talk soon,<br/><strong style="color:#94a3b8;">Your Scanora Support Team</strong></p>
        </td></tr>
        <tr><td align="center" style="padding-top:24px;">
          <p style="margin:0;font-size:11px;color:#334155;">You're receiving this email because you opened a support ticket on <a href="${APP_URL}" style="color:#475569;text-decoration:none;">scanora.ai</a>.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
    }

    return `<!DOCTYPE html>
<html lang="de">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#05080f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#05080f;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr><td align="center" style="padding-bottom:32px;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="width:40px;height:40px;">
              <img src="${APP_URL}/icon.png" width="40" height="40" alt="Scanora" style="display:block;width:40px;height:40px;border-radius:12px;" />
            </td>
            <td style="padding-left:10px;vertical-align:middle;">
              <span style="color:#ffffff;font-size:20px;font-weight:700;">Scanora</span>
            </td>
          </tr></table>
        </td></tr>
        <tr><td style="background:#0d1117;border:1px solid rgba(255,255,255,0.07);border-radius:20px;padding:40px;">
          <p style="margin:0 0 6px;font-size:24px;font-weight:700;color:#ffffff;">Ticket erstellt &#x2713;</p>
          <p style="margin:0 0 28px;font-size:15px;color:#94a3b8;line-height:1.6;">Hallo ${escapeHtml(ticket.name)}, wir haben deine Anfrage erhalten und melden uns so schnell wie möglich.</p>
          <table cellpadding="0" cellspacing="0" width="100%" style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:12px;padding:20px;margin-bottom:28px;">
            <tr><td>
              <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;">Ticketnummer</p>
              <p style="margin:0 0 16px;font-size:18px;font-weight:700;color:#a78bfa;letter-spacing:0.05em;">${ticket.ticketNumber}</p>
              <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;">Betreff</p>
              <p style="margin:0 0 16px;font-size:14px;color:#e2e8f0;">${escapeHtml(ticket.subject)}</p>
              <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;">Status</p>
              <p style="margin:0;font-size:13px;color:#f59e0b;font-weight:600;">&#x25CF; Warten auf Support</p>
            </td></tr>
          </table>
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="background:linear-gradient(135deg,#7c3aed,#06b6d4);border-radius:12px;padding:1px;">
              <a href="${statusUrl}" style="display:block;background:#0d1117;border-radius:11px;padding:12px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">
                Status verfolgen &rarr;
              </a>
            </td>
          </tr></table>
          <hr style="border:none;border-top:1px solid rgba(255,255,255,0.06);margin:28px 0;"/>
          <p style="margin:0;font-size:14px;color:#64748b;">Bis bald,<br/><strong style="color:#94a3b8;">Dein Scanora Support-Team</strong></p>
        </td></tr>
        <tr><td align="center" style="padding-top:24px;">
          <p style="margin:0;font-size:11px;color:#334155;">Du erhältst diese E-Mail, weil du ein Support-Ticket auf <a href="${APP_URL}" style="color:#475569;text-decoration:none;">scanora.ai</a> erstellt hast.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

function ticketAdminHtml(ticket, adminUrl) {
    const created = new Date(ticket.createdAt).toLocaleString('de-DE', { timeZone: 'Europe/Berlin' })
    return `<!DOCTYPE html>
<html lang="de">
<head><meta charset="UTF-8"/></head>
<body style="margin:0;padding:0;background:#05080f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#05080f;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr><td style="background:#0d1117;border:1px solid rgba(255,255,255,0.07);border-radius:20px;padding:40px;">
          <p style="margin:0 0 6px;font-size:20px;font-weight:700;color:#ffffff;">Neues Support-Ticket</p>
          <p style="margin:0 0 28px;font-size:13px;color:#64748b;">${created}</p>
          <table cellpadding="0" cellspacing="0" width="100%" style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:12px;padding:20px;margin-bottom:24px;">
            <tr><td>
              <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;">Ticket</p>
              <p style="margin:0 0 16px;font-size:16px;font-weight:700;color:#a78bfa;">${ticket.ticketNumber}</p>
              <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;">Von</p>
              <p style="margin:0 0 4px;font-size:14px;color:#e2e8f0;font-weight:600;">${escapeHtml(ticket.name)}</p>
              <p style="margin:0 0 16px;font-size:13px;color:#64748b;">${escapeHtml(ticket.email)}</p>
              <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;">Betreff</p>
              <p style="margin:0 0 16px;font-size:14px;color:#e2e8f0;">${escapeHtml(ticket.subject)}</p>
              <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;">Nachricht</p>
              <p style="margin:0;font-size:14px;color:#94a3b8;line-height:1.6;white-space:pre-wrap;">${escapeHtml(ticket.message)}</p>
            </td></tr>
          </table>
          <a href="${adminUrl}" style="display:inline-block;background:linear-gradient(135deg,#7c3aed,#06b6d4);border-radius:12px;padding:12px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">
            Admin-Panel öffnen &rarr;
          </a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

export async function sendWelcome({ name, email, language = 'de' }) {
    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: language === 'en' ? 'Welcome to Scanora!' : 'Willkommen bei Scanora!',
        html: welcomeHtml(name, language),
    })
}

export async function sendSubscriptionConfirmation({ name, email, plan, language = 'de', invoicePdf = null, invoiceFilename = 'rechnung.pdf' }) {
    const planLabel = plan === 'agency' ? 'Agency' : 'Pro'
    const planPrice = language === 'en'
        ? (plan === 'agency' ? '€99/month' : '€29/month')
        : (plan === 'agency' ? '€99/Monat' : '€29/Monat')
    const auditLimit = language === 'en'
        ? (plan === 'agency' ? 'unlimited audits' : '10 audits per month')
        : (plan === 'agency' ? 'unbegrenzte Audits' : '10 Audits pro Monat')
    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: language === 'en'
            ? `Your Scanora ${planLabel} subscription is active`
            : `Dein Scanora ${planLabel}-Abo ist aktiv`,
        html: subscriptionConfirmHtml(name, planLabel, planPrice, auditLimit, language),
        attachments: invoicePdf ? [{ filename: invoiceFilename, content: invoicePdf, contentType: 'application/pdf' }] : undefined,
    })
}

export async function sendRecurringInvoice({ name, email, plan, language = 'de', invoicePdf, invoiceFilename }) {
    const planLabel = plan === 'agency' ? 'Agency' : 'Pro'
    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: language === 'en'
            ? `Your Scanora ${planLabel} invoice`
            : `Deine Scanora ${planLabel}-Rechnung`,
        html: recurringInvoiceHtml(name, planLabel, language),
        attachments: invoicePdf ? [{ filename: invoiceFilename, content: invoicePdf, contentType: 'application/pdf' }] : undefined,
    })
}

function recurringInvoiceHtml(name, planLabel, language = 'de') {
    const isEn = language === 'en'
    return `<!DOCTYPE html>
<html lang="${isEn ? 'en' : 'de'}">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#05080f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#05080f;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr><td align="center" style="padding-bottom:32px;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="width:40px;height:40px;">
              <img src="${APP_URL}/icon.png" width="40" height="40" alt="Scanora" style="display:block;width:40px;height:40px;border-radius:12px;" />
            </td>
            <td style="padding-left:10px;vertical-align:middle;">
              <span style="color:#ffffff;font-size:20px;font-weight:700;">Scanora</span>
            </td>
          </tr></table>
        </td></tr>
        <tr><td style="background:#0d1117;border:1px solid rgba(255,255,255,0.07);border-radius:20px;padding:40px;">
          <p style="margin:0 0 8px;font-size:22px;font-weight:700;color:#ffffff;">${isEn ? `Hi ${escapeHtml(name)},` : `Hallo ${escapeHtml(name)},`}</p>
          <p style="margin:0 0 24px;font-size:15px;color:#94a3b8;line-height:1.6;">
            ${isEn
                ? `your Scanora ${planLabel} subscription was renewed. The invoice for this billing period is attached as a PDF.`
                : `dein Scanora ${planLabel}-Abo wurde verlängert. Die Rechnung für diesen Abrechnungszeitraum findest du als PDF im Anhang.`}
          </p>
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="background:linear-gradient(135deg,#7c3aed,#06b6d4);border-radius:12px;padding:1px;">
              <a href="${APP_URL}/dashboard" style="display:block;background:#0d1117;border-radius:11px;padding:12px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">
                ${isEn ? 'Go to dashboard' : 'Zum Dashboard'} &rarr;
              </a>
            </td>
          </tr></table>
          <hr style="border:none;border-top:1px solid rgba(255,255,255,0.06);margin:28px 0;"/>
          <p style="margin:0;font-size:14px;color:#64748b;">${isEn ? 'Thanks for being with us,' : 'Danke, dass du dabei bist,'}<br/><strong style="color:#94a3b8;">${isEn ? 'Your Scanora Team' : 'Dein Scanora Team'}</strong></p>
        </td></tr>
        <tr><td align="center" style="padding-top:24px;">
          <p style="margin:0;font-size:11px;color:#334155;">${isEn ? `You're receiving this email because you have an active subscription at` : 'Du erhältst diese E-Mail, weil du ein aktives Abo bei'} <a href="${APP_URL}" style="color:#475569;text-decoration:none;">scanora.ai</a>${isEn ? '.' : ' hast.'}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

export async function sendPaymentFailedAlert({ name, email, plan, language = 'de' }) {
    const planLabel = plan === 'agency' ? 'Agency' : 'Pro'
    const isEn = language === 'en'
    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: isEn ? 'Your Scanora payment failed' : 'Deine Scanora-Zahlung ist fehlgeschlagen',
        html: `<!DOCTYPE html>
<html lang="${isEn ? 'en' : 'de'}">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#05080f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#05080f;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr><td align="center" style="padding-bottom:32px;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="width:40px;height:40px;">
              <img src="${APP_URL}/icon.png" width="40" height="40" alt="Scanora" style="display:block;width:40px;height:40px;border-radius:12px;" />
            </td>
            <td style="padding-left:10px;vertical-align:middle;">
              <span style="color:#ffffff;font-size:20px;font-weight:700;">Scanora</span>
            </td>
          </tr></table>
        </td></tr>
        <tr><td style="background:#0d1117;border:1px solid rgba(255,255,255,0.07);border-radius:20px;padding:40px;">
          <p style="margin:0 0 8px;font-size:22px;font-weight:700;color:#ffffff;">${isEn ? `Hi ${escapeHtml(name)},` : `Hallo ${escapeHtml(name)},`}</p>
          <p style="margin:0 0 24px;font-size:15px;color:#94a3b8;line-height:1.6;">
            ${isEn
                ? `the payment for your Scanora ${planLabel} subscription could not be processed. Please check your PayPal payment method so your subscription keeps running without interruption.`
                : `die Zahlung für dein Scanora ${planLabel}-Abo konnte nicht verarbeitet werden. Bitte prüfe deine PayPal-Zahlungsmethode, damit dein Abo ohne Unterbrechung weiterläuft.`}
          </p>
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="background:linear-gradient(135deg,#7c3aed,#06b6d4);border-radius:12px;padding:1px;">
              <a href="${APP_URL}/profile" style="display:block;background:#0d1117;border-radius:11px;padding:12px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">
                ${isEn ? 'Check payment method' : 'Zahlungsmethode prüfen'} &rarr;
              </a>
            </td>
          </tr></table>
          <hr style="border:none;border-top:1px solid rgba(255,255,255,0.06);margin:28px 0;"/>
          <p style="margin:0;font-size:14px;color:#64748b;">${isEn ? 'Your Scanora Team' : 'Dein Scanora Team'}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
    })
}

function welcomeHtml(name, language = 'de') {
    if (language === 'en') {
        return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#05080f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#05080f;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr><td align="center" style="padding-bottom:32px;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="width:40px;height:40px;">
              <img src="${APP_URL}/icon.png" width="40" height="40" alt="Scanora" style="display:block;width:40px;height:40px;border-radius:12px;" />
            </td>
            <td style="padding-left:10px;vertical-align:middle;">
              <span style="color:#ffffff;font-size:20px;font-weight:700;">Scanora</span>
            </td>
          </tr></table>
        </td></tr>
        <tr><td style="background:#0d1117;border:1px solid rgba(255,255,255,0.07);border-radius:20px;padding:40px;">
          <p style="margin:0 0 8px;font-size:24px;font-weight:700;color:#ffffff;">Welcome, ${escapeHtml(name)}!</p>
          <p style="margin:0 0 28px;font-size:15px;color:#94a3b8;line-height:1.6;">
            Glad to have you. With Scanora you can analyze your website for SEO, GEO, security, and performance &mdash; in seconds.
          </p>
          <table cellpadding="0" cellspacing="0" width="100%" style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:12px;padding:20px;margin-bottom:28px;">
            <tr><td>
              <p style="margin:0 0 12px;font-size:13px;color:#64748b;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;">What to expect</p>
              <p style="margin:0 0 8px;font-size:14px;color:#e2e8f0;">&#x26A1; &nbsp;SEO analysis &mdash; meta tags, structure, keywords</p>
              <p style="margin:0 0 8px;font-size:14px;color:#e2e8f0;">&#x1F680; &nbsp;Performance &mdash; load times and Core Web Vitals</p>
              <p style="margin:0 0 8px;font-size:14px;color:#e2e8f0;">&#x1F512; &nbsp;Security &mdash; headers, vulnerabilities</p>
              <p style="margin:0;font-size:14px;color:#e2e8f0;">&#x1F916; &nbsp;GEO &mdash; your website's AI visibility</p>
            </td></tr>
          </table>
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="background:linear-gradient(135deg,#7c3aed,#06b6d4);border-radius:12px;padding:1px;">
              <a href="${APP_URL}/dashboard" style="display:block;background:#0d1117;border-radius:11px;padding:12px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">
                Go to dashboard &rarr;
              </a>
            </td>
          </tr></table>
          <hr style="border:none;border-top:1px solid rgba(255,255,255,0.06);margin:28px 0;"/>
          <p style="margin:0;font-size:14px;color:#64748b;">Good luck,<br/><strong style="color:#94a3b8;">Your Scanora Team</strong></p>
        </td></tr>
        <tr><td align="center" style="padding-top:24px;">
          <p style="margin:0;font-size:11px;color:#334155;">You're receiving this email because you signed up at <a href="${APP_URL}" style="color:#475569;text-decoration:none;">scanora.ai</a>.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
    }

    return `<!DOCTYPE html>
<html lang="de">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#05080f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#05080f;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr><td align="center" style="padding-bottom:32px;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="width:40px;height:40px;">
              <img src="${APP_URL}/icon.png" width="40" height="40" alt="Scanora" style="display:block;width:40px;height:40px;border-radius:12px;" />
            </td>
            <td style="padding-left:10px;vertical-align:middle;">
              <span style="color:#ffffff;font-size:20px;font-weight:700;">Scanora</span>
            </td>
          </tr></table>
        </td></tr>
        <tr><td style="background:#0d1117;border:1px solid rgba(255,255,255,0.07);border-radius:20px;padding:40px;">
          <p style="margin:0 0 8px;font-size:24px;font-weight:700;color:#ffffff;">Willkommen, ${escapeHtml(name)}!</p>
          <p style="margin:0 0 28px;font-size:15px;color:#94a3b8;line-height:1.6;">
            Schön, dass du dabei bist. Mit Scanora kannst du deine Website auf SEO, GEO, Sicherheit und Performance analysieren &mdash; in Sekunden.
          </p>
          <table cellpadding="0" cellspacing="0" width="100%" style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:12px;padding:20px;margin-bottom:28px;">
            <tr><td>
              <p style="margin:0 0 12px;font-size:13px;color:#64748b;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;">Was dich erwartet</p>
              <p style="margin:0 0 8px;font-size:14px;color:#e2e8f0;">&#x26A1; &nbsp;SEO-Analyse &mdash; Meta-Tags, Struktur, Keywords</p>
              <p style="margin:0 0 8px;font-size:14px;color:#e2e8f0;">&#x1F680; &nbsp;Performance &mdash; Ladezeiten und Core Web Vitals</p>
              <p style="margin:0 0 8px;font-size:14px;color:#e2e8f0;">&#x1F512; &nbsp;Sicherheit &mdash; Header, Schwachstellen</p>
              <p style="margin:0;font-size:14px;color:#e2e8f0;">&#x1F916; &nbsp;GEO &mdash; KI-Sichtbarkeit deiner Website</p>
            </td></tr>
          </table>
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="background:linear-gradient(135deg,#7c3aed,#06b6d4);border-radius:12px;padding:1px;">
              <a href="${APP_URL}/dashboard" style="display:block;background:#0d1117;border-radius:11px;padding:12px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">
                Zum Dashboard &rarr;
              </a>
            </td>
          </tr></table>
          <hr style="border:none;border-top:1px solid rgba(255,255,255,0.06);margin:28px 0;"/>
          <p style="margin:0;font-size:14px;color:#64748b;">Viel Erfolg,<br/><strong style="color:#94a3b8;">Dein Scanora Team</strong></p>
        </td></tr>
        <tr><td align="center" style="padding-top:24px;">
          <p style="margin:0;font-size:11px;color:#334155;">Du erhältst diese E-Mail, weil du dich auf <a href="${APP_URL}" style="color:#475569;text-decoration:none;">scanora.ai</a> registriert hast.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

function subscriptionConfirmHtml(name, planLabel, planPrice, auditLimit, language = 'de') {
    if (language === 'en') {
        return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#05080f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#05080f;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr><td align="center" style="padding-bottom:32px;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="width:40px;height:40px;">
              <img src="${APP_URL}/icon.png" width="40" height="40" alt="Scanora" style="display:block;width:40px;height:40px;border-radius:12px;" />
            </td>
            <td style="padding-left:10px;vertical-align:middle;">
              <span style="color:#ffffff;font-size:20px;font-weight:700;">Scanora</span>
            </td>
          </tr></table>
        </td></tr>
        <tr><td style="background:#0d1117;border:1px solid rgba(255,255,255,0.07);border-radius:20px;padding:40px;">
          <p style="margin:0 0 8px;font-size:24px;font-weight:700;color:#ffffff;">Thank you, ${escapeHtml(name)}!</p>
          <p style="margin:0 0 28px;font-size:15px;color:#94a3b8;line-height:1.6;">
            Your <strong style="color:#a78bfa;">${planLabel} subscription</strong> is now active. We're excited to welcome you as a ${planLabel} member.
          </p>
          <table cellpadding="0" cellspacing="0" width="100%" style="background:rgba(124,58,237,0.08);border:1px solid rgba(124,58,237,0.2);border-radius:12px;padding:20px;margin-bottom:28px;">
            <tr><td>
              <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;">Your plan</p>
              <p style="margin:0 0 16px;font-size:18px;font-weight:700;color:#a78bfa;">${planLabel} &middot; ${planPrice}</p>
              <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;">Included</p>
              <p style="margin:0 0 8px;font-size:14px;color:#e2e8f0;">&#x2713; &nbsp;${auditLimit}</p>
              <p style="margin:0 0 8px;font-size:14px;color:#e2e8f0;">&#x2713; &nbsp;AI analysis with a detailed report</p>
              <p style="margin:0;font-size:14px;color:#e2e8f0;">&#x2713; &nbsp;PDF export</p>
            </td></tr>
          </table>
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="background:linear-gradient(135deg,#7c3aed,#06b6d4);border-radius:12px;padding:1px;">
              <a href="${APP_URL}/dashboard" style="display:block;background:#0d1117;border-radius:11px;padding:12px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">
                Start an audit now &rarr;
              </a>
            </td>
          </tr></table>
          <hr style="border:none;border-top:1px solid rgba(255,255,255,0.06);margin:28px 0;"/>
          <p style="margin:0;font-size:14px;color:#64748b;">Congratulations and good luck,<br/><strong style="color:#94a3b8;">Your Scanora Team</strong></p>
        </td></tr>
        <tr><td align="center" style="padding-top:24px;">
          <p style="margin:0;font-size:11px;color:#334155;">You're receiving this email because you subscribed on <a href="${APP_URL}" style="color:#475569;text-decoration:none;">scanora.ai</a>.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
    }

    return `<!DOCTYPE html>
<html lang="de">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#05080f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#05080f;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr><td align="center" style="padding-bottom:32px;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="width:40px;height:40px;">
              <img src="${APP_URL}/icon.png" width="40" height="40" alt="Scanora" style="display:block;width:40px;height:40px;border-radius:12px;" />
            </td>
            <td style="padding-left:10px;vertical-align:middle;">
              <span style="color:#ffffff;font-size:20px;font-weight:700;">Scanora</span>
            </td>
          </tr></table>
        </td></tr>
        <tr><td style="background:#0d1117;border:1px solid rgba(255,255,255,0.07);border-radius:20px;padding:40px;">
          <p style="margin:0 0 8px;font-size:24px;font-weight:700;color:#ffffff;">Vielen Dank, ${escapeHtml(name)}!</p>
          <p style="margin:0 0 28px;font-size:15px;color:#94a3b8;line-height:1.6;">
            Dein <strong style="color:#a78bfa;">${planLabel}-Abo</strong> ist jetzt aktiv. Wir freuen uns sehr, dich als ${planLabel}-Mitglied begrüßen zu dürfen.
          </p>
          <table cellpadding="0" cellspacing="0" width="100%" style="background:rgba(124,58,237,0.08);border:1px solid rgba(124,58,237,0.2);border-radius:12px;padding:20px;margin-bottom:28px;">
            <tr><td>
              <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;">Dein Plan</p>
              <p style="margin:0 0 16px;font-size:18px;font-weight:700;color:#a78bfa;">${planLabel} &middot; ${planPrice}</p>
              <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;">Inbegriffen</p>
              <p style="margin:0 0 8px;font-size:14px;color:#e2e8f0;">&#x2713; &nbsp;${auditLimit}</p>
              <p style="margin:0 0 8px;font-size:14px;color:#e2e8f0;">&#x2713; &nbsp;KI-Analyse mit detailliertem Bericht</p>
              <p style="margin:0;font-size:14px;color:#e2e8f0;">&#x2713; &nbsp;PDF-Export</p>
            </td></tr>
          </table>
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="background:linear-gradient(135deg,#7c3aed,#06b6d4);border-radius:12px;padding:1px;">
              <a href="${APP_URL}/dashboard" style="display:block;background:#0d1117;border-radius:11px;padding:12px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">
                Jetzt Audit starten &rarr;
              </a>
            </td>
          </tr></table>
          <hr style="border:none;border-top:1px solid rgba(255,255,255,0.06);margin:28px 0;"/>
          <p style="margin:0;font-size:14px;color:#64748b;">Herzlichen Glückwunsch und viel Erfolg,<br/><strong style="color:#94a3b8;">Dein Scanora Team</strong></p>
        </td></tr>
        <tr><td align="center" style="padding-top:24px;">
          <p style="margin:0;font-size:11px;color:#334155;">Du erhältst diese E-Mail, weil du ein Abo auf <a href="${APP_URL}" style="color:#475569;text-decoration:none;">scanora.ai</a> abgeschlossen hast.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

export async function sendAdminNewUser({ name, email }) {
    const adminEmail = process.env.ADMIN_EMAIL || process.env.SMTP_USER
    const now = new Date().toLocaleString('de-DE', { timeZone: 'Europe/Berlin' })
    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: adminEmail,
        subject: `Neue Registrierung: ${name}`,
        html: adminNotifyHtml('Neue Registrierung', [
            ['Name', name],
            ['E-Mail', email],
            ['Zeitpunkt', now],
        ]),
    })
}

export async function sendAdminNewAudit({ url, plan, userEmail }) {
    const adminEmail = process.env.ADMIN_EMAIL || process.env.SMTP_USER
    const now = new Date().toLocaleString('de-DE', { timeZone: 'Europe/Berlin' })
    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: adminEmail,
        subject: `Neues Audit: ${url}`,
        html: adminNotifyHtml('Neues Audit durchgeführt', [
            ['URL', url],
            ['Plan', plan],
            ['Nutzer', userEmail || 'anonym'],
            ['Zeitpunkt', now],
        ]),
    })
}

export async function sendAdminNewSubscription({ name, email, plan }) {
    const adminEmail = process.env.ADMIN_EMAIL || process.env.SMTP_USER
    const now = new Date().toLocaleString('de-DE', { timeZone: 'Europe/Berlin' })
    const planLabel = plan === 'agency' ? 'Agency (€99/mo)' : 'Pro (€29/mo)'
    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: adminEmail,
        subject: `Neues Abo: ${planLabel} — ${name}`,
        html: adminNotifyHtml('Neues Abonnement', [
            ['Plan', planLabel],
            ['Name', name],
            ['E-Mail', email],
            ['Zeitpunkt', now],
        ]),
    })
}

export async function sendAdminSubscriptionCancelled({ name, email, plan, reason = 'User cancelled' }) {
    const adminEmail = process.env.ADMIN_EMAIL || process.env.SMTP_USER
    const now = new Date().toLocaleString('de-DE', { timeZone: 'Europe/Berlin' })
    const planLabel = plan === 'agency' ? 'Agency (€99/mo)' : 'Pro (€29/mo)'
    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: adminEmail,
        subject: `Abo gekündigt: ${planLabel} — ${name}`,
        html: adminNotifyHtml('Abonnement gekündigt', [
            ['Plan', planLabel],
            ['Name', name],
            ['E-Mail', email],
            ['Grund', reason],
            ['Zeitpunkt', now],
        ]),
    })
}

export async function sendAdminSampleReportDownload({ email, language }) {
    const adminEmail = process.env.ADMIN_EMAIL || process.env.SMTP_USER
    const now = new Date().toLocaleString('de-DE', { timeZone: 'Europe/Berlin' })
    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: adminEmail,
        subject: `Beispiel-Report heruntergeladen: ${email}`,
        html: adminNotifyHtml('Beispiel-Report heruntergeladen', [
            ['E-Mail', email],
            ['Sprache', language],
            ['Zeitpunkt', now],
        ]),
    })
}

export async function sendAdminSampleReportConfirmed({ email, language }) {
    const adminEmail = process.env.ADMIN_EMAIL || process.env.SMTP_USER
    const now = new Date().toLocaleString('de-DE', { timeZone: 'Europe/Berlin' })
    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: adminEmail,
        subject: `Opt-In bestätigt: ${email}`,
        html: adminNotifyHtml('Marketing-Opt-In bestätigt', [
            ['E-Mail', email],
            ['Sprache', language],
            ['Zeitpunkt', now],
        ]),
    })
}

export async function sendAdminSampleReportUnsubscribed({ email, language }) {
    const adminEmail = process.env.ADMIN_EMAIL || process.env.SMTP_USER
    const now = new Date().toLocaleString('de-DE', { timeZone: 'Europe/Berlin' })
    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: adminEmail,
        subject: `Abgemeldet: ${email}`,
        html: adminNotifyHtml('Von Nurture-Mails abgemeldet', [
            ['E-Mail', email],
            ['Sprache', language],
            ['Zeitpunkt', now],
        ]),
    })
}

function adminNotifyHtml(title, rows) {
    const rowsHtml = rows.map(([label, value]) => `
      <tr>
        <td style="padding:8px 0;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;width:100px;">${escapeHtml(label)}</td>
        <td style="padding:8px 0;font-size:14px;color:#e2e8f0;font-weight:500;white-space:pre-wrap;">${escapeHtml(value)}</td>
      </tr>`).join('')
    return `<!DOCTYPE html>
<html lang="de">
<head><meta charset="UTF-8"/></head>
<body style="margin:0;padding:0;background:#05080f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#05080f;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr><td style="background:#0d1117;border:1px solid rgba(255,255,255,0.07);border-radius:20px;padding:32px 40px;">
          <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.1em;">Scanora &middot; Admin</p>
          <p style="margin:0 0 24px;font-size:20px;font-weight:700;color:#ffffff;">${title}</p>
          <table cellpadding="0" cellspacing="0" width="100%" style="border-top:1px solid rgba(255,255,255,0.06);">
            ${rowsHtml}
          </table>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

export async function sendPasswordReset({ name, email, token, language = 'de' }) {
    const resetUrl = `${APP_URL}/reset-password?token=${token}`
    const isEn = language === 'en'
    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: isEn ? 'Reset your password — Scanora' : 'Passwort zurücksetzen — Scanora',
        text: isEn
            ? `Hi ${name},\n\nyou requested to reset your password.\n\nClick this link (valid for 1 hour):\n${resetUrl}\n\nIf you didn't request this, you can ignore this email.\n\nYour Scanora Team`
            : `Hallo ${name},\n\ndu hast angefordert, dein Passwort zurückzusetzen.\n\nKlicke auf diesen Link (gültig für 1 Stunde):\n${resetUrl}\n\nFalls du das nicht angefordert hast, kannst du diese E-Mail ignorieren.\n\nDein Scanora Team`,
        html: passwordResetHtml(name, resetUrl, language),
    })
}

// Double-Opt-In fuer den Beispiel-Report-Lead-Magneten (SS7 UWG/DSGVO) — der Download selbst
// lief schon transaktional durch, diese Mail entscheidet nur, ob die Adresse spaeter fuer
// Marketing (Produkt-Updates etc.) genutzt werden darf. Abmeldelink ist von Anfang an dabei,
// nicht erst in spaeteren Marketing-Mails.
export async function sendSampleReportOptIn({ email, language = 'de', confirmToken }) {
    const confirmUrl = language === 'en'
        ? `${APP_URL}/en/newsletter-confirm?token=${confirmToken}`
        : `${APP_URL}/newsletter-bestaetigen?token=${confirmToken}`
    const unsubscribeUrl = language === 'en'
        ? `${APP_URL}/en/newsletter-unsubscribe?token=${confirmToken}`
        : `${APP_URL}/newsletter-abmelden?token=${confirmToken}`
    const isEn = language === 'en'

    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: isEn ? 'Please confirm your email — Scanora' : 'Bitte bestätige deine E-Mail — Scanora',
        text: isEn
            ? `Hi,\n\nthanks for downloading the Scanora example report. If you'd also like occasional tips and reminders to help you keep an eye on your AI visibility, please confirm your email:\n${confirmUrl}\n\nIf you didn't request this, you can ignore this email — no confirmation, no further emails.\n\nUnsubscribe at any time: ${unsubscribeUrl}\n\nYour Scanora Team`
            : `Hallo,\n\ndanke fürs Herunterladen des Scanora-Beispiel-Reports. Wenn du außerdem gelegentlich Tipps und Erinnerungen bekommen möchtest, die dir helfen, deine KI-Sichtbarkeit im Blick zu behalten, bestätige bitte deine E-Mail:\n${confirmUrl}\n\nFalls du das nicht angefordert hast, kannst du diese E-Mail ignorieren — ohne Bestätigung bekommst du keine weiteren Mails.\n\nJederzeit abmelden: ${unsubscribeUrl}\n\nDein Scanora Team`,
        html: sampleReportOptInHtml(confirmUrl, unsubscribeUrl, language),
    })
}

function sampleReportOptInHtml(confirmUrl, unsubscribeUrl, language = 'de') {
    const isEn = language === 'en'
    return `<!DOCTYPE html>
<html lang="${isEn ? 'en' : 'de'}">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#05080f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#05080f;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr><td align="center" style="padding-bottom:32px;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="width:40px;height:40px;">
              <img src="${APP_URL}/icon.png" width="40" height="40" alt="Scanora" style="display:block;width:40px;height:40px;border-radius:12px;" />
            </td>
            <td style="padding-left:10px;vertical-align:middle;">
              <span style="color:#ffffff;font-size:20px;font-weight:700;">Scanora</span>
            </td>
          </tr></table>
        </td></tr>
        <tr><td style="background:#0d1117;border:1px solid rgba(255,255,255,0.07);border-radius:20px;padding:40px;">
          <p style="margin:0 0 8px;font-size:22px;font-weight:700;color:#ffffff;">${isEn ? 'One more step' : 'Noch ein Schritt'}</p>
          <p style="margin:0 0 28px;font-size:15px;color:#94a3b8;line-height:1.6;">
            ${isEn
                ? "Thanks for downloading the Scanora example report. If you'd also like occasional tips and reminders to help you keep an eye on your AI visibility, please confirm your email address."
                : 'Danke fürs Herunterladen des Scanora-Beispiel-Reports. Wenn du außerdem gelegentlich Tipps und Erinnerungen bekommen möchtest, die dir helfen, deine KI-Sichtbarkeit im Blick zu behalten, bestätige bitte deine E-Mail-Adresse.'}
          </p>
          <table cellpadding="0" cellspacing="0" style="margin-bottom:28px;"><tr>
            <td style="background:linear-gradient(135deg,#7c3aed,#06b6d4);border-radius:12px;padding:1px;">
              <a href="${confirmUrl}" style="display:block;background:#0d1117;border-radius:11px;padding:14px 32px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;">
                ${isEn ? 'Confirm email' : 'E-Mail bestätigen'} &rarr;
              </a>
            </td>
          </tr></table>
          <p style="margin:0;font-size:13px;color:#64748b;">
            ${isEn
                ? "If you didn't request this, simply ignore this email — without confirmation you won't receive any further emails."
                : 'Falls du das nicht angefordert hast, ignoriere diese E-Mail einfach — ohne Bestätigung bekommst du keine weiteren E-Mails.'}
          </p>
        </td></tr>
        <tr><td align="center" style="padding-top:24px;">
          <a href="${unsubscribeUrl}" style="display:inline-block;padding:10px 20px;border:1px solid rgba(255,255,255,0.16);border-radius:10px;font-size:13px;font-weight:600;color:#cbd5e1;text-decoration:none;">${isEn ? 'Unsubscribe' : 'Abmelden'}</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

// Nurture-Mails fuer den Beispiel-Report-Lead-Magneten — werden NUR fuer confirmed:true UND
// unsubscribed:false Adressen aufgerufen (Filter + atomares Setzen von nurtureSentAt lebt in
// jobs/sampleReportNurtureJob.js, nicht hier). Jede Variante bekommt trotzdem ihren eigenen
// Abmeldelink, falls diese Funktion je unabhaengig vom Job aufgerufen wird.
export async function sendSampleReportNurtureNoAudit({ email, language = 'de', confirmToken }) {
    const isEn = language === 'en'
    const auditUrl = isEn ? `${APP_URL}/en` : APP_URL
    const unsubscribeUrl = isEn
        ? `${APP_URL}/en/newsletter-unsubscribe?token=${confirmToken}`
        : `${APP_URL}/newsletter-abmelden?token=${confirmToken}`

    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: isEn ? "You haven't run your free audit yet" : 'Du hast noch kein kostenloses Audit durchgeführt',
        text: isEn
            ? `Hi,\n\na few days ago you downloaded our example report. Curious how your own website performs on Google and with ChatGPT, Claude & co.? Run your free audit in about a minute:\n${auditUrl}\n\nUnsubscribe at any time: ${unsubscribeUrl}\n\nYour Scanora Team`
            : `Hallo,\n\nvor ein paar Tagen hast du unseren Beispiel-Report heruntergeladen. Neugierig, wie deine eigene Website bei Google und bei ChatGPT, Claude & Co. abschneidet? Starte dein kostenloses Audit in etwa einer Minute:\n${auditUrl}\n\nJederzeit abmelden: ${unsubscribeUrl}\n\nDein Scanora Team`,
        html: nurtureHtml({
            isEn,
            headline: isEn ? "Still curious how you'd score?" : 'Neugierig, wie du abschneidest?',
            body: isEn
                ? "A few days ago you downloaded our example report. Running the same check on your own website only takes about a minute — and shows you exactly what to fix for Google, ChatGPT, Claude, and Perplexity."
                : 'Vor ein paar Tagen hast du unseren Beispiel-Report heruntergeladen. Der gleiche Check auf deiner eigenen Website dauert nur etwa eine Minute — und zeigt dir genau, was du für Google, ChatGPT, Claude und Perplexity verbessern kannst.',
            ctaLabel: isEn ? 'Run my free audit' : 'Mein kostenloses Audit starten',
            ctaUrl: auditUrl,
            unsubscribeUrl,
        }),
    })
}

export async function sendSampleReportNurtureHasAudit({ email, language = 'de', confirmToken }) {
    const isEn = language === 'en'
    const geoUrl = isEn ? `${APP_URL}/en/geo/pricing` : `${APP_URL}/geo/pricing`
    const unsubscribeUrl = isEn
        ? `${APP_URL}/en/newsletter-unsubscribe?token=${confirmToken}`
        : `${APP_URL}/newsletter-abmelden?token=${confirmToken}`

    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: isEn ? 'Keep an eye on your AI visibility' : 'Behalte deine KI-Sichtbarkeit im Auge',
        text: isEn
            ? `Hi,\n\nnice that you've already run an audit with Scanora. Your AI visibility on ChatGPT, Claude, Perplexity, and Google AI Overview can shift week to week — with automated GEO tracking you'll see changes as they happen instead of finding out too late:\n${geoUrl}\n\nUnsubscribe at any time: ${unsubscribeUrl}\n\nYour Scanora Team`
            : `Hallo,\n\nschön, dass du bereits ein Audit mit Scanora durchgeführt hast. Deine KI-Sichtbarkeit bei ChatGPT, Claude, Perplexity und Google AI Overview kann sich von Woche zu Woche verändern — mit automatisiertem GEO-Tracking siehst du Veränderungen sofort, statt sie zu spät zu bemerken:\n${geoUrl}\n\nJederzeit abmelden: ${unsubscribeUrl}\n\nDein Scanora Team`,
        html: nurtureHtml({
            isEn,
            headline: isEn ? 'Your AI visibility keeps moving' : 'Deine KI-Sichtbarkeit bleibt in Bewegung',
            body: isEn
                ? 'Nice that you already ran an audit with Scanora. ChatGPT, Claude, Perplexity, and Google AI Overview can change how they mention you week to week — automated GEO tracking keeps watch so you catch changes early instead of finding out too late.'
                : 'Schön, dass du bereits ein Audit mit Scanora durchgeführt hast. Wie dich ChatGPT, Claude, Perplexity und Google AI Overview erwähnen, kann sich von Woche zu Woche ändern — automatisiertes GEO-Tracking behält das für dich im Blick, damit du Veränderungen früh erkennst statt zu spät.',
            ctaLabel: isEn ? 'See GEO tracking' : 'GEO-Tracking ansehen',
            ctaUrl: geoUrl,
            unsubscribeUrl,
        }),
    })
}

// Free-Nutzer-Nurture: nur fuer registrierte Nutzer mit marketingConsent === true (siehe
// freeUserNurtureJob.js). unsubscribeUrl fuehrt auf einen eigenen Endpoint, der marketingConsent
// direkt auf false setzt — unabhaengig vom Sample-Report-Unsubscribe (andere Zielgruppe, anderer Token).
export async function sendFreeNurtureStep1({ email, name, language = 'de', topFinding, unsubscribeUrl }) {
    const isEn = language === 'en'
    const dashboardUrl = isEn ? `${APP_URL}/en/dashboard` : `${APP_URL}/dashboard`
    const safeFinding = topFinding ? escapeHtml(topFinding) : null

    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: isEn ? 'Your audit found something worth fixing' : 'Dein Audit hat etwas gefunden, das sich lohnt zu fixen',
        text: isEn
            ? `Hi ${name},\n\nyour free Scanora audit is done.${safeFinding ? ` One concrete finding: ${safeFinding}` : ''}\n\nSee the full report and all fixes here:\n${dashboardUrl}\n\nUnsubscribe from these emails at any time: ${unsubscribeUrl}\n\nYour Scanora Team`
            : `Hallo ${name},\n\ndein kostenloses Scanora-Audit ist fertig.${safeFinding ? ` Ein konkreter Fund: ${safeFinding}` : ''}\n\nDen vollständigen Report und alle Fixes siehst du hier:\n${dashboardUrl}\n\nDu kannst dich jederzeit von diesen E-Mails abmelden: ${unsubscribeUrl}\n\nDein Scanora Team`,
        html: nurtureHtml({
            isEn,
            headline: isEn ? 'Your audit found something worth fixing' : 'Dein Audit hat etwas gefunden, das sich lohnt',
            body: isEn
                ? `Your free Scanora audit is done.${safeFinding ? ` One concrete finding: <strong style="color:#e2e8f0;">${safeFinding}</strong>.` : ''} See the full report and every fix in your dashboard.`
                : `Dein kostenloses Scanora-Audit ist fertig.${safeFinding ? ` Ein konkreter Fund: <strong style="color:#e2e8f0;">${safeFinding}</strong>.` : ''} Den vollständigen Report und alle Fixes siehst du in deinem Dashboard.`,
            ctaLabel: isEn ? 'See my report' : 'Meinen Report ansehen',
            ctaUrl: dashboardUrl,
            unsubscribeUrl,
        }),
    })
}

export async function sendFreeNurtureStep2({ email, name, language = 'de', unsubscribeUrl }) {
    const isEn = language === 'en'
    const geoUrl = isEn ? `${APP_URL}/en/geo/pricing` : `${APP_URL}/geo/pricing`

    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: isEn ? 'Your score from last week is already outdated' : 'Dein Score von letzter Woche ist schon wieder veraltet',
        text: isEn
            ? `Hi ${name},\n\nGoogle rankings and AI mentions on ChatGPT, Claude, Perplexity & co. shift constantly - a one-off audit only shows a snapshot. With automated tracking you see changes as they happen instead of finding out weeks later:\n${geoUrl}\n\nUnsubscribe at any time: ${unsubscribeUrl}\n\nYour Scanora Team`
            : `Hallo ${name},\n\nGoogle-Rankings und KI-Erwähnungen bei ChatGPT, Claude, Perplexity & Co. verändern sich laufend - ein einmaliges Audit zeigt nur eine Momentaufnahme. Mit automatisiertem Tracking siehst du Veränderungen sofort, statt Wochen später davon zu erfahren:\n${geoUrl}\n\nJederzeit abmelden: ${unsubscribeUrl}\n\nDein Scanora Team`,
        html: nurtureHtml({
            isEn,
            headline: isEn ? 'Your score is already a snapshot of the past' : 'Dein Score ist schon wieder Vergangenheit',
            body: isEn
                ? 'Google rankings and AI mentions shift constantly. A one-off audit only shows a snapshot - automated weekly tracking shows you the trend instead, so you catch drops early.'
                : 'Google-Rankings und KI-Erwähnungen verändern sich laufend. Ein einmaliges Audit zeigt nur eine Momentaufnahme - automatisiertes wöchentliches Tracking zeigt dir stattdessen den Trend, damit du Einbrüche früh siehst.',
            ctaLabel: isEn ? 'See tracking plans' : 'Tracking-Pläne ansehen',
            ctaUrl: geoUrl,
            unsubscribeUrl,
        }),
    })
}

export async function sendFreeNurtureStep3({ email, name, language = 'de', unsubscribeUrl }) {
    const isEn = language === 'en'
    const pricingUrl = isEn ? `${APP_URL}/en/pricing` : `${APP_URL}/pricing`

    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: isEn ? 'Ready for ongoing SEO & GEO tracking?' : 'Bereit für laufendes SEO- & GEO-Tracking?',
        text: isEn
            ? `Hi ${name},\n\nif you want to keep watching your Google rankings and AI visibility instead of manually re-checking, SEO and GEO tracking start at €29.99 and €4.99 per month:\n${pricingUrl}\n\nUnsubscribe at any time: ${unsubscribeUrl}\n\nYour Scanora Team`
            : `Hallo ${name},\n\nfalls du deine Google-Rankings und KI-Sichtbarkeit laufend im Blick behalten willst statt manuell nachzuprüfen: SEO- und GEO-Tracking starten ab 29,99€ bzw. 4,99€ pro Monat:\n${pricingUrl}\n\nJederzeit abmelden: ${unsubscribeUrl}\n\nDein Scanora Team`,
        html: nurtureHtml({
            isEn,
            headline: isEn ? 'Ready for ongoing tracking?' : 'Bereit für laufendes Tracking?',
            body: isEn
                ? 'SEO tracking starts at €29.99/month, GEO tracking at €4.99/month - or combine both. No manual re-checking, automated weekly updates and alerts when something changes.'
                : 'SEO-Tracking startet ab 29,99€/Monat, GEO-Tracking ab 4,99€/Monat - oder beides kombiniert. Kein manuelles Nachprüfen mehr, automatisierte wöchentliche Updates und Alerts bei Veränderungen.',
            ctaLabel: isEn ? 'See all plans' : 'Alle Pläne ansehen',
            ctaUrl: pricingUrl,
            unsubscribeUrl,
        }),
    })
}

// Einmalige Re-Permission-Mail fuer Bestandsnutzer ohne dokumentierte marketingConsent (siehe
// scripts/send-marketing-repermission.js). Enthaelt bewusst KEINE Werbung/kein Produkt-Pitch,
// nur die Frage nach Einwilligung — das ist selbst keine "Werbung" im Sinne des UWG und braucht
// deshalb keine vorherige Einwilligung, um verschickt zu werden.
export async function sendMarketingRepermission({ email, name, language = 'de', confirmUrl, declineUrl }) {
    const isEn = language === 'en'

    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: isEn ? 'Want occasional emails from Scanora?' : 'Möchtest du gelegentlich von Scanora hören?',
        text: isEn
            ? `Hi ${name},\n\nyou registered with Scanora a while ago. We'd like to occasionally send you tips and updates about your website's SEO and AI visibility - but only if you actually want that.\n\nIf yes, confirm here:\n${confirmUrl}\n\nIf you don't confirm, we simply won't email you again beyond this one message.\n\nYour Scanora Team`
            : `Hallo ${name},\n\ndu hast dich vor einer Weile bei Scanora registriert. Wir würden dir gerne gelegentlich Tipps und Updates zu SEO und KI-Sichtbarkeit deiner Website schicken - aber nur, wenn du das wirklich willst.\n\nWenn ja, bestätige das hier:\n${confirmUrl}\n\nBestätigst du nicht, schreiben wir dir über diese eine Nachricht hinaus einfach nicht mehr.\n\nDein Scanora Team`,
        html: nurtureHtml({
            isEn,
            headline: isEn ? 'Want to hear from us occasionally?' : 'Willst du gelegentlich von uns hören?',
            body: isEn
                ? "You registered with Scanora a while ago. We'd like to occasionally send tips and updates about your website's SEO and AI visibility - only if you actually want that. If you don't confirm, we won't email you again beyond this message."
                : 'Du hast dich vor einer Weile bei Scanora registriert. Wir würden dir gerne gelegentlich Tipps und Updates zu SEO und KI-Sichtbarkeit deiner Website schicken - nur wenn du das wirklich willst. Bestätigst du nicht, schreiben wir dir über diese Nachricht hinaus nicht mehr.',
            ctaLabel: isEn ? 'Yes, keep me posted' : 'Ja, halte mich auf dem Laufenden',
            ctaUrl: confirmUrl,
            unsubscribeUrl: declineUrl,
        }),
    })
}

function nurtureHtml({ isEn, headline, body, ctaLabel, ctaUrl, unsubscribeUrl }) {
    return `<!DOCTYPE html>
<html lang="${isEn ? 'en' : 'de'}">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#05080f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#05080f;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr><td align="center" style="padding-bottom:32px;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="width:40px;height:40px;">
              <img src="${APP_URL}/icon.png" width="40" height="40" alt="Scanora" style="display:block;width:40px;height:40px;border-radius:12px;" />
            </td>
            <td style="padding-left:10px;vertical-align:middle;">
              <span style="color:#ffffff;font-size:20px;font-weight:700;">Scanora</span>
            </td>
          </tr></table>
        </td></tr>
        <tr><td style="background:#0d1117;border:1px solid rgba(255,255,255,0.07);border-radius:20px;padding:40px;">
          <p style="margin:0 0 8px;font-size:22px;font-weight:700;color:#ffffff;">${headline}</p>
          <p style="margin:0 0 28px;font-size:15px;color:#94a3b8;line-height:1.6;">${body}</p>
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="background:linear-gradient(135deg,#7c3aed,#06b6d4);border-radius:12px;padding:1px;">
              <a href="${ctaUrl}" style="display:block;background:#0d1117;border-radius:11px;padding:14px 32px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;">
                ${ctaLabel} &rarr;
              </a>
            </td>
          </tr></table>
        </td></tr>
        <tr><td align="center" style="padding-top:24px;">
          <a href="${unsubscribeUrl}" style="display:inline-block;padding:10px 20px;border:1px solid rgba(255,255,255,0.16);border-radius:10px;font-size:13px;font-weight:600;color:#cbd5e1;text-decoration:none;">${isEn ? 'Unsubscribe' : 'Abmelden'}</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

function passwordResetHtml(name, resetUrl, language = 'de') {
    if (language === 'en') {
        return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#05080f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#05080f;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr><td align="center" style="padding-bottom:32px;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="width:40px;height:40px;">
              <img src="${APP_URL}/icon.png" width="40" height="40" alt="Scanora" style="display:block;width:40px;height:40px;border-radius:12px;" />
            </td>
            <td style="padding-left:10px;vertical-align:middle;">
              <span style="color:#ffffff;font-size:20px;font-weight:700;">Scanora</span>
            </td>
          </tr></table>
        </td></tr>
        <tr><td style="background:#0d1117;border:1px solid rgba(255,255,255,0.07);border-radius:20px;padding:40px;">
          <p style="margin:0 0 8px;font-size:24px;font-weight:700;color:#ffffff;">Reset your password</p>
          <p style="margin:0 0 28px;font-size:15px;color:#94a3b8;line-height:1.6;">
            Hi ${escapeHtml(name)}, you requested to reset your password. Click the button below &mdash; the link is <strong style="color:#ffffff;">valid for 1 hour</strong>.
          </p>
          <table cellpadding="0" cellspacing="0" style="margin-bottom:28px;"><tr>
            <td style="background:linear-gradient(135deg,#7c3aed,#06b6d4);border-radius:12px;padding:1px;">
              <a href="${resetUrl}" style="display:block;background:#0d1117;border-radius:11px;padding:14px 32px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;">
                Set new password &rarr;
              </a>
            </td>
          </tr></table>
          <table cellpadding="0" cellspacing="0" width="100%" style="background:rgba(255,255,255,0.02);border:1px solid rgba(255,255,255,0.05);border-radius:12px;padding:16px;margin-bottom:24px;">
            <tr><td>
              <p style="margin:0 0 6px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;">If the button doesn't work</p>
              <p style="margin:0;font-size:12px;color:#475569;word-break:break-all;">${resetUrl}</p>
            </td></tr>
          </table>
          <hr style="border:none;border-top:1px solid rgba(255,255,255,0.06);margin:24px 0;"/>
          <p style="margin:0;font-size:13px;color:#64748b;">If you didn't request a password reset, you can ignore this email &mdash; your password stays unchanged.</p>
          <hr style="border:none;border-top:1px solid rgba(255,255,255,0.06);margin:24px 0;"/>
          <p style="margin:0;font-size:14px;color:#64748b;">Your Scanora Team</p>
        </td></tr>
        <tr><td align="center" style="padding-top:24px;">
          <p style="margin:0;font-size:11px;color:#334155;">You're receiving this email because a password reset was requested for your account on <a href="${APP_URL}" style="color:#475569;text-decoration:none;">scanora.ai</a>.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
    }

    return `<!DOCTYPE html>
<html lang="de">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#05080f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#05080f;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr><td align="center" style="padding-bottom:32px;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="width:40px;height:40px;">
              <img src="${APP_URL}/icon.png" width="40" height="40" alt="Scanora" style="display:block;width:40px;height:40px;border-radius:12px;" />
            </td>
            <td style="padding-left:10px;vertical-align:middle;">
              <span style="color:#ffffff;font-size:20px;font-weight:700;">Scanora</span>
            </td>
          </tr></table>
        </td></tr>
        <tr><td style="background:#0d1117;border:1px solid rgba(255,255,255,0.07);border-radius:20px;padding:40px;">
          <p style="margin:0 0 8px;font-size:24px;font-weight:700;color:#ffffff;">Passwort zurücksetzen</p>
          <p style="margin:0 0 28px;font-size:15px;color:#94a3b8;line-height:1.6;">
            Hallo ${escapeHtml(name)}, du hast angefordert, dein Passwort zurückzusetzen. Klicke auf den Button unten &mdash; der Link ist <strong style="color:#ffffff;">1 Stunde gültig</strong>.
          </p>
          <table cellpadding="0" cellspacing="0" style="margin-bottom:28px;"><tr>
            <td style="background:linear-gradient(135deg,#7c3aed,#06b6d4);border-radius:12px;padding:1px;">
              <a href="${resetUrl}" style="display:block;background:#0d1117;border-radius:11px;padding:14px 32px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;">
                Neues Passwort setzen &rarr;
              </a>
            </td>
          </tr></table>
          <table cellpadding="0" cellspacing="0" width="100%" style="background:rgba(255,255,255,0.02);border:1px solid rgba(255,255,255,0.05);border-radius:12px;padding:16px;margin-bottom:24px;">
            <tr><td>
              <p style="margin:0 0 6px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;">Falls der Button nicht funktioniert</p>
              <p style="margin:0;font-size:12px;color:#475569;word-break:break-all;">${resetUrl}</p>
            </td></tr>
          </table>
          <hr style="border:none;border-top:1px solid rgba(255,255,255,0.06);margin:24px 0;"/>
          <p style="margin:0;font-size:13px;color:#64748b;">Falls du kein neues Passwort angefordert hast, kannst du diese E-Mail ignorieren &mdash; dein Passwort bleibt unverändert.</p>
          <hr style="border:none;border-top:1px solid rgba(255,255,255,0.06);margin:24px 0;"/>
          <p style="margin:0;font-size:14px;color:#64748b;">Dein Scanora Team</p>
        </td></tr>
        <tr><td align="center" style="padding-top:24px;">
          <p style="margin:0;font-size:11px;color:#334155;">Du erhältst diese E-Mail, weil ein Passwort-Reset für deinen Account auf <a href="${APP_URL}" style="color:#475569;text-decoration:none;">scanora.ai</a> angefordert wurde.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

export async function sendSeoRankingAlert({ email, domain, gains, losses, contentGap, language = 'de' }) {
    const en = language === 'en'
    const dashboardUrl = `${APP_URL}/seo/dashboard`
    const hasLosses = losses.length > 0
    const hasGains  = gains.length > 0
    const gapKeywords = contentGap?.gap?.slice(0, 5) || []

    const T = en ? {
        worse: 'Dropped', better: 'Improved', keyword: 'Keyword', before: 'Before', now: 'Now',
        gapHeading: (d) => `${d} ranks for these keywords, you don't`, volume: 'Search Volume',
        mixed: (d) => `Mixed ranking signals for ${d}`, dropped: (d) => `Ranking drops for ${d}`, newTop: (d) => `New top positions for ${d}`,
        subjWarn: (d) => `Heads up: ranking changes for ${d}`, subjGood: (d) => `Good news: ranking improvements for ${d}`,
        alertLabel: 'SEO Ranking Alert', weeklyCheck: 'Weekly check', viewRankings: 'View rankings',
        footer1: 'Your Scanora SEO Automation', footer2: 'This email was triggered automatically by your weekly SEO check.',
    } : {
        worse: 'Verschlechtert', better: 'Verbessert', keyword: 'Keyword', before: 'Vorher', now: 'Jetzt',
        gapHeading: (d) => `Diese Keywords rankt ${d}, du nicht`, volume: 'Suchvolumen',
        mixed: (d) => `Gemischte Ranking-Signale für ${d}`, dropped: (d) => `Ranking-Verluste bei ${d}`, newTop: (d) => `Neue Top-Positionen bei ${d}`,
        subjWarn: (d) => `Achtung: Ranking-Änderungen bei ${d}`, subjGood: (d) => `Gute Nachrichten: Ranking-Verbesserungen bei ${d}`,
        alertLabel: 'SEO Ranking-Alert', weeklyCheck: 'Wöchentlicher Check', viewRankings: 'Rankings ansehen',
        footer1: 'Dein Scanora SEO-Automatisierung', footer2: 'Diese E-Mail wurde automatisch von deinem wöchentlichen SEO-Check ausgelöst.',
    }

    const lossRows = losses.map(({ keyword, from, to }) => `
      <tr>
        <td style="padding:6px 0;font-size:13px;color:#e2e8f0;">${keyword}</td>
        <td style="padding:6px 0;font-size:13px;color:#94a3b8;text-align:center;">#${from}</td>
        <td style="padding:6px 0;font-size:13px;color:#f87171;text-align:center;font-weight:700;">#${to} &darr;</td>
      </tr>`).join('')

    const gainRows = gains.map(({ keyword, from, to }) => `
      <tr>
        <td style="padding:6px 0;font-size:13px;color:#e2e8f0;">${keyword}</td>
        <td style="padding:6px 0;font-size:13px;color:#94a3b8;text-align:center;">${from != null ? `#${from}` : '&mdash;'}</td>
        <td style="padding:6px 0;font-size:13px;color:#34d399;text-align:center;font-weight:700;">#${to} &uarr;</td>
      </tr>`).join('')

    const lossBlock = hasLosses ? `
      <p style="margin:0 0 6px;font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:0.08em;font-weight:600;">${T.worse}</p>
      <table cellpadding="0" cellspacing="0" width="100%" style="background:rgba(239,68,68,0.05);border:1px solid rgba(239,68,68,0.15);border-radius:10px;padding:12px 16px;margin-bottom:${hasGains ? '16px' : '0'};">
        <thead><tr>
          <th style="text-align:left;font-size:10px;color:#64748b;padding-bottom:6px;font-weight:600;text-transform:uppercase;">${T.keyword}</th>
          <th style="text-align:center;font-size:10px;color:#64748b;padding-bottom:6px;font-weight:600;text-transform:uppercase;">${T.before}</th>
          <th style="text-align:center;font-size:10px;color:#64748b;padding-bottom:6px;font-weight:600;text-transform:uppercase;">${T.now}</th>
        </tr></thead>
        <tbody>${lossRows}</tbody>
      </table>` : ''

    const gainBlock = hasGains ? `
      <p style="margin:0 0 6px;font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:0.08em;font-weight:600;">${T.better}</p>
      <table cellpadding="0" cellspacing="0" width="100%" style="background:rgba(16,185,129,0.05);border:1px solid rgba(16,185,129,0.15);border-radius:10px;padding:12px 16px;">
        <thead><tr>
          <th style="text-align:left;font-size:10px;color:#64748b;padding-bottom:6px;font-weight:600;text-transform:uppercase;">${T.keyword}</th>
          <th style="text-align:center;font-size:10px;color:#64748b;padding-bottom:6px;font-weight:600;text-transform:uppercase;">${T.before}</th>
          <th style="text-align:center;font-size:10px;color:#64748b;padding-bottom:6px;font-weight:600;text-transform:uppercase;">${T.now}</th>
        </tr></thead>
        <tbody>${gainRows}</tbody>
      </table>` : ''

    const gapRows = gapKeywords.map(({ keyword, searchVolume }) => `
      <tr>
        <td style="padding:6px 0;font-size:13px;color:#e2e8f0;">${keyword}</td>
        <td style="padding:6px 0;font-size:13px;color:#94a3b8;text-align:right;">${searchVolume != null ? searchVolume.toLocaleString(en ? 'en-US' : 'de-DE') : '—'}</td>
      </tr>`).join('')

    const gapBlock = gapKeywords.length ? `
      <p style="margin:${hasLosses || hasGains ? '20px' : '0'} 0 6px;font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:0.08em;font-weight:600;">${T.gapHeading(contentGap.competitorDomain)}</p>
      <table cellpadding="0" cellspacing="0" width="100%" style="background:rgba(96,165,250,0.05);border:1px solid rgba(96,165,250,0.15);border-radius:10px;padding:12px 16px;">
        <thead><tr>
          <th style="text-align:left;font-size:10px;color:#64748b;padding-bottom:6px;font-weight:600;text-transform:uppercase;">${T.keyword}</th>
          <th style="text-align:right;font-size:10px;color:#64748b;padding-bottom:6px;font-weight:600;text-transform:uppercase;">${T.volume}</th>
        </tr></thead>
        <tbody>${gapRows}</tbody>
      </table>` : ''

    const headline = hasLosses && hasGains ? T.mixed(domain) : hasLosses ? T.dropped(domain) : T.newTop(domain)

    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: hasLosses ? T.subjWarn(domain) : T.subjGood(domain),
        html: `<!DOCTYPE html>
<html lang="${en ? 'en' : 'de'}">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#05080f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#05080f;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr><td align="center" style="padding-bottom:32px;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="width:40px;height:40px;">
              <img src="${APP_URL}/icon.png" width="40" height="40" alt="Scanora" style="display:block;width:40px;height:40px;border-radius:12px;" />
            </td>
            <td style="padding-left:10px;vertical-align:middle;">
              <span style="color:#ffffff;font-size:20px;font-weight:700;">Scanora</span>
            </td>
          </tr></table>
        </td></tr>
        <tr><td style="background:#0d1117;border:1px solid rgba(255,255,255,0.07);border-radius:20px;padding:36px 40px;">
          <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.1em;">${T.alertLabel}</p>
          <p style="margin:0 0 6px;font-size:22px;font-weight:700;color:#ffffff;">${headline}</p>
          <p style="margin:0 0 28px;font-size:14px;color:#64748b;">${domain} &middot; ${T.weeklyCheck}</p>
          <div style="margin-bottom:24px;">
            ${lossBlock}
            ${gainBlock}
            ${gapBlock}
          </div>
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="background:linear-gradient(135deg,#059669,#0d9488);border-radius:12px;padding:1px;">
              <a href="${dashboardUrl}" style="display:block;background:#0d1117;border-radius:11px;padding:12px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">
                ${T.viewRankings} &rarr;
              </a>
            </td>
          </tr></table>
          <hr style="border:none;border-top:1px solid rgba(255,255,255,0.06);margin:28px 0;"/>
          <p style="margin:0;font-size:13px;color:#64748b;">${T.footer1}</p>
        </td></tr>
        <tr><td align="center" style="padding-top:24px;">
          <p style="margin:0;font-size:11px;color:#334155;">${T.footer2}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
    })
}

const GEO_PLATFORM_LABELS = { claude: 'Claude', chatgpt: 'ChatGPT', perplexity: 'Perplexity', google_aio: 'Google AI Overview' }
const GEO_INTENT_LABELS_DE = { empfehlung: 'Empfehlung', vergleich: 'Vergleich' }
const GEO_INTENT_LABELS_EN = { empfehlung: 'Recommendation', vergleich: 'Comparison' }

const PRIORITY_LABELS_DE = { critical: 'Kritisch', high: 'Wichtig', medium: 'Mittel' }
const PRIORITY_LABELS_EN = { critical: 'Critical', high: 'Important', medium: 'Medium' }
const PRIORITY_COLORS = { critical: '#f87171', high: '#fbbf24', medium: '#94a3b8' }

export async function sendGeoRankingAlert({ email, domain, gains, losses, possibleCauses, language = 'de' }) {
    const en = language === 'en'
    const dashboardUrl = `${APP_URL}/geo/dashboard`
    const hasLosses = losses.length > 0
    const hasGains  = gains.length > 0
    const GEO_INTENT_LABELS = en ? GEO_INTENT_LABELS_EN : GEO_INTENT_LABELS_DE
    const PRIORITY_LABELS = en ? PRIORITY_LABELS_EN : PRIORITY_LABELS_DE

    const T = en ? {
        noLongerMentioned: 'No longer mentioned', newlyMentioned: 'Newly mentioned',
        causesHeading: 'Possible reasons (current technical state, not proof)',
        causesNote: 'These points come from a current technical check of your domain and were found at the same time as the mention loss. This is not proof of the actual cause — just a plausible starting point.',
        mixed: (d) => `Mixed AI visibility for ${d}`, down: (d) => `AI visibility dropped for ${d}`, newMentions: (d) => `New AI mentions for ${d}`,
        subjWarn: (d) => `Heads up: lost AI mentions for ${d}`, subjGood: (d) => `Good news: new AI mentions for ${d}`,
        alertLabel: 'GEO Visibility Alert', weeklyCheck: 'Weekly check', viewVisibility: 'View AI visibility',
        footer1: 'Your Scanora GEO Automation', footer2: 'This email was triggered automatically by your weekly GEO check.',
    } : {
        noLongerMentioned: 'Nicht mehr erwähnt', newlyMentioned: 'Neu erwähnt',
        causesHeading: 'Mögliche Gründe (aktueller technischer Zustand, kein Beweis)',
        causesNote: 'Diese Punkte stammen aus einem aktuellen technischen Check deiner Domain und wurden zeitgleich mit dem Erwähnungsverlust festgestellt. Das ist kein Beweis für den tatsächlichen Grund — nur ein plausibler Ansatzpunkt.',
        mixed: (d) => `Gemischte KI-Sichtbarkeit für ${d}`, down: (d) => `KI-Sichtbarkeit gesunken bei ${d}`, newMentions: (d) => `Neue KI-Erwähnungen für ${d}`,
        subjWarn: (d) => `Achtung: KI-Erwähnungen verloren bei ${d}`, subjGood: (d) => `Gute Nachrichten: Neue KI-Erwähnungen bei ${d}`,
        alertLabel: 'GEO Sichtbarkeits-Alert', weeklyCheck: 'Wöchentlicher Check', viewVisibility: 'KI-Sichtbarkeit ansehen',
        footer1: 'Deine Scanora GEO-Automatisierung', footer2: 'Diese E-Mail wurde automatisch von deinem wöchentlichen GEO-Check ausgelöst.',
    }

    const label = ({ keyword, platform, promptIntent }) => {
        const plat = GEO_PLATFORM_LABELS[platform] || platform
        const intent = GEO_INTENT_LABELS[promptIntent]
        return intent ? `${keyword} &middot; ${plat} (${intent})` : `${keyword} &middot; ${plat}`
    }

    const lossRows = losses.map(l => `
      <tr>
        <td style="padding:6px 0;font-size:13px;color:#e2e8f0;">${label(l)}</td>
        <td style="padding:6px 0;font-size:13px;color:#f87171;text-align:right;font-weight:700;">${T.noLongerMentioned}</td>
      </tr>`).join('')

    const gainRows = gains.map(g => `
      <tr>
        <td style="padding:6px 0;font-size:13px;color:#e2e8f0;">${label(g)}</td>
        <td style="padding:6px 0;font-size:13px;color:#34d399;text-align:right;font-weight:700;">${T.newlyMentioned}</td>
      </tr>`).join('')

    const lossBlock = hasLosses ? `
      <p style="margin:0 0 6px;font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:0.08em;font-weight:600;">${T.noLongerMentioned}</p>
      <table cellpadding="0" cellspacing="0" width="100%" style="background:rgba(239,68,68,0.05);border:1px solid rgba(239,68,68,0.15);border-radius:10px;padding:12px 16px;margin-bottom:${hasGains ? '16px' : '0'};">
        <tbody>${lossRows}</tbody>
      </table>` : ''

    const gainBlock = hasGains ? `
      <p style="margin:0 0 6px;font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:0.08em;font-weight:600;">${T.newlyMentioned}</p>
      <table cellpadding="0" cellspacing="0" width="100%" style="background:rgba(139,92,246,0.05);border:1px solid rgba(139,92,246,0.15);border-radius:10px;padding:12px 16px;">
        <tbody>${gainRows}</tbody>
      </table>` : ''

    // Deliberately phrased as "possible reason", not proven cause — the audit re-check runs at the
    // same time as the loss, but doesn't prove causality (see geoTrackingJob.js: getPossibleCauses).
    const causeRows = (possibleCauses?.findings || []).map(f => `
      <tr>
        <td style="padding:6px 0 6px 0;font-size:13px;color:#e2e8f0;vertical-align:top;">
          <span style="display:inline-block;font-size:10px;font-weight:700;color:${PRIORITY_COLORS[f.priority] || '#94a3b8'};text-transform:uppercase;letter-spacing:0.04em;margin-bottom:2px;">${PRIORITY_LABELS[f.priority] || f.priority}</span><br/>
          ${f.title}
        </td>
      </tr>`).join('')

    const causeBlock = possibleCauses?.findings?.length ? `
      <p style="margin:20px 0 6px;font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:0.08em;font-weight:600;">${T.causesHeading}</p>
      <table cellpadding="0" cellspacing="0" width="100%" style="background:rgba(255,255,255,0.02);border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:12px 16px;">
        <tbody>${causeRows}</tbody>
      </table>
      <p style="margin:8px 0 0;font-size:11px;color:#64748b;line-height:1.5;">
        ${T.causesNote}
      </p>` : ''

    const headline = hasLosses && hasGains ? T.mixed(domain) : hasLosses ? T.down(domain) : T.newMentions(domain)

    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: hasLosses ? T.subjWarn(domain) : T.subjGood(domain),
        html: `<!DOCTYPE html>
<html lang="${en ? 'en' : 'de'}">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#05080f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#05080f;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr><td align="center" style="padding-bottom:32px;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="width:40px;height:40px;">
              <img src="${APP_URL}/icon.png" width="40" height="40" alt="Scanora" style="display:block;width:40px;height:40px;border-radius:12px;" />
            </td>
            <td style="padding-left:10px;vertical-align:middle;">
              <span style="color:#ffffff;font-size:20px;font-weight:700;">Scanora</span>
            </td>
          </tr></table>
        </td></tr>
        <tr><td style="background:#0d1117;border:1px solid rgba(255,255,255,0.07);border-radius:20px;padding:36px 40px;">
          <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.1em;">${T.alertLabel}</p>
          <p style="margin:0 0 6px;font-size:22px;font-weight:700;color:#ffffff;">${headline}</p>
          <p style="margin:0 0 28px;font-size:14px;color:#64748b;">${domain} &middot; ${T.weeklyCheck}</p>
          <div style="margin-bottom:24px;">
            ${lossBlock}
            ${gainBlock}
            ${causeBlock}
          </div>
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="background:linear-gradient(135deg,#7c3aed,#9333ea);border-radius:12px;padding:1px;">
              <a href="${dashboardUrl}" style="display:block;background:#0d1117;border-radius:11px;padding:12px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">
                ${T.viewVisibility} &rarr;
              </a>
            </td>
          </tr></table>
          <hr style="border:none;border-top:1px solid rgba(255,255,255,0.06);margin:28px 0;"/>
          <p style="margin:0;font-size:13px;color:#64748b;">${T.footer1}</p>
        </td></tr>
        <tr><td align="center" style="padding-top:24px;">
          <p style="margin:0;font-size:11px;color:#334155;">${T.footer2}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
    })
}

export async function sendNewKeywordsAlert({ email, domain, keywords, language = 'de' }) {
    const dashboardUrl = `${APP_URL}/seo/dashboard`
    await transporter.sendMail({
        from:    process.env.SMTP_FROM || process.env.SMTP_USER,
        to:      email,
        subject: language === 'en'
            ? `${keywords.length} new keywords discovered for ${domain}`
            : `${keywords.length} neue Keywords entdeckt für ${domain}`,
        html:    newKeywordsAlertHtml(domain, keywords, dashboardUrl, language),
    })
}

function newKeywordsAlertHtml(domain, keywords, dashboardUrl, language = 'de') {
    const en = language === 'en'
    const trendLabel = en
        ? { rising: '↑ Rising', falling: '↓ Falling', neutral: '→ Stable' }
        : { rising: '↑ Steigend', falling: '↓ Fallend', neutral: '→ Stabil' }
    const trendColor = { rising: '#34d399', falling: '#f87171', neutral: '#94a3b8' }
    const compLabel  = en
        ? { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High' }
        : { LOW: 'Niedrig', MEDIUM: 'Mittel', HIGH: 'Hoch' }
    const compColor  = { LOW: '#34d399', MEDIUM: '#f59e0b', HIGH: '#f87171' }

    const rows = keywords.map(({ keyword, searchVolume, competition, cpc, trend }) => {
        const vol  = searchVolume != null ? searchVolume.toLocaleString(en ? 'en-US' : 'de-DE') : '—'
        const comp = competition ? (compLabel[competition] ?? competition) : '—'
        const cColor = competition ? (compColor[competition] ?? '#94a3b8') : '#94a3b8'
        const cpcStr = cpc != null ? `€${Number(cpc).toFixed(2)}` : '—'
        const tr    = trend || 'neutral'
        return `
      <tr>
        <td style="padding:8px 0;font-size:13px;color:#e2e8f0;border-bottom:1px solid rgba(255,255,255,0.04);">${keyword}</td>
        <td style="padding:8px 0;font-size:13px;color:#94a3b8;text-align:center;border-bottom:1px solid rgba(255,255,255,0.04);">${vol}</td>
        <td style="padding:8px 0;font-size:12px;font-weight:600;color:${cColor};text-align:center;border-bottom:1px solid rgba(255,255,255,0.04);">${comp}</td>
        <td style="padding:8px 0;font-size:13px;color:#94a3b8;text-align:center;border-bottom:1px solid rgba(255,255,255,0.04);">${cpcStr}</td>
        <td style="padding:8px 0;font-size:12px;font-weight:600;color:${trendColor[tr]};text-align:right;border-bottom:1px solid rgba(255,255,255,0.04);">${trendLabel[tr]}</td>
      </tr>`
    }).join('')

    if (en) {
        return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#05080f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#05080f;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr><td align="center" style="padding-bottom:32px;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="width:40px;height:40px;">
              <img src="${APP_URL}/icon.png" width="40" height="40" alt="Scanora" style="display:block;width:40px;height:40px;border-radius:12px;" />
            </td>
            <td style="padding-left:10px;vertical-align:middle;">
              <span style="color:#ffffff;font-size:20px;font-weight:700;">Scanora</span>
            </td>
          </tr></table>
        </td></tr>
        <tr><td style="background:#0d1117;border:1px solid rgba(255,255,255,0.07);border-radius:20px;padding:36px 40px;">
          <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.1em;">SEO Keyword Discovery</p>
          <p style="margin:0 0 6px;font-size:22px;font-weight:700;color:#ffffff;">${keywords.length} new keywords discovered</p>
          <p style="margin:0 0 28px;font-size:14px;color:#64748b;">${domain} &middot; New content detected</p>
          <p style="margin:0 0 16px;font-size:14px;color:#94a3b8;line-height:1.6;">
            New pages or blog posts were found on your website. These keywords were automatically added to tracking. You can remove them anytime in the dashboard.
          </p>
          <table cellpadding="0" cellspacing="0" width="100%" style="background:rgba(255,255,255,0.02);border:1px solid rgba(255,255,255,0.06);border-radius:12px;padding:16px 20px;margin-bottom:28px;">
            <thead>
              <tr>
                <th style="text-align:left;font-size:10px;color:#64748b;padding-bottom:10px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;">Keyword</th>
                <th style="text-align:center;font-size:10px;color:#64748b;padding-bottom:10px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;">Volume</th>
                <th style="text-align:center;font-size:10px;color:#64748b;padding-bottom:10px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;">Competition</th>
                <th style="text-align:center;font-size:10px;color:#64748b;padding-bottom:10px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;">CPC</th>
                <th style="text-align:right;font-size:10px;color:#64748b;padding-bottom:10px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;">Trend</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="background:linear-gradient(135deg,#059669,#0d9488);border-radius:12px;padding:1px;">
              <a href="${dashboardUrl}" style="display:block;background:#0d1117;border-radius:11px;padding:12px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">
                View keywords in dashboard &rarr;
              </a>
            </td>
          </tr></table>
          <hr style="border:none;border-top:1px solid rgba(255,255,255,0.06);margin:28px 0;"/>
          <p style="margin:0;font-size:13px;color:#64748b;">Your Scanora SEO Automation</p>
        </td></tr>
        <tr><td align="center" style="padding-top:24px;">
          <p style="margin:0;font-size:11px;color:#334155;">This email was triggered automatically by new content on your website.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
    }

    return `<!DOCTYPE html>
<html lang="de">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#05080f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#05080f;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr><td align="center" style="padding-bottom:32px;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="width:40px;height:40px;">
              <img src="${APP_URL}/icon.png" width="40" height="40" alt="Scanora" style="display:block;width:40px;height:40px;border-radius:12px;" />
            </td>
            <td style="padding-left:10px;vertical-align:middle;">
              <span style="color:#ffffff;font-size:20px;font-weight:700;">Scanora</span>
            </td>
          </tr></table>
        </td></tr>
        <tr><td style="background:#0d1117;border:1px solid rgba(255,255,255,0.07);border-radius:20px;padding:36px 40px;">
          <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.1em;">SEO Keyword-Discovery</p>
          <p style="margin:0 0 6px;font-size:22px;font-weight:700;color:#ffffff;">${keywords.length} neue Keywords entdeckt</p>
          <p style="margin:0 0 28px;font-size:14px;color:#64748b;">${domain} &middot; Neue Inhalte erkannt</p>
          <p style="margin:0 0 16px;font-size:14px;color:#94a3b8;line-height:1.6;">
            Auf deiner Website wurden neue Seiten oder Blog-Posts gefunden. Diese Keywords wurden automatisch zum Tracking hinzugef&uuml;gt. Du kannst sie jederzeit im Dashboard l&ouml;schen.
          </p>
          <table cellpadding="0" cellspacing="0" width="100%" style="background:rgba(255,255,255,0.02);border:1px solid rgba(255,255,255,0.06);border-radius:12px;padding:16px 20px;margin-bottom:28px;">
            <thead>
              <tr>
                <th style="text-align:left;font-size:10px;color:#64748b;padding-bottom:10px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;">Keyword</th>
                <th style="text-align:center;font-size:10px;color:#64748b;padding-bottom:10px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;">Volumen</th>
                <th style="text-align:center;font-size:10px;color:#64748b;padding-bottom:10px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;">Wettbewerb</th>
                <th style="text-align:center;font-size:10px;color:#64748b;padding-bottom:10px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;">CPC</th>
                <th style="text-align:right;font-size:10px;color:#64748b;padding-bottom:10px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;">Tendenz</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="background:linear-gradient(135deg,#059669,#0d9488);border-radius:12px;padding:1px;">
              <a href="${dashboardUrl}" style="display:block;background:#0d1117;border-radius:11px;padding:12px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">
                Keywords im Dashboard ansehen &rarr;
              </a>
            </td>
          </tr></table>
          <hr style="border:none;border-top:1px solid rgba(255,255,255,0.06);margin:28px 0;"/>
          <p style="margin:0;font-size:13px;color:#64748b;">Dein Scanora SEO-Automatisierung</p>
        </td></tr>
        <tr><td align="center" style="padding-top:24px;">
          <p style="margin:0;font-size:11px;color:#334155;">Diese E-Mail wurde automatisch durch neue Inhalte auf deiner Website ausgel&ouml;st.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

export async function sendTicketReplyUser(ticket, body) {
    const language = ticket.language === 'en' ? 'en' : 'de'
    const statusUrl = `${APP_URL}/support/${ticket.ticketNumber}`
    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: ticket.email,
        subject: language === 'en'
            ? `[${ticket.ticketNumber}] New reply to your support ticket`
            : `[${ticket.ticketNumber}] Neue Antwort auf dein Support-Ticket`,
        text: language === 'en'
            ? `Hi ${ticket.name},\n\nour support team replied to your ticket "${ticket.subject}":\n\n${body}\n\nView and reply: ${statusUrl}\n\nYour Scanora Team`
            : `Hallo ${ticket.name},\n\nunser Support-Team hat auf dein Ticket "${ticket.subject}" geantwortet:\n\n${body}\n\nAnsehen und antworten: ${statusUrl}\n\nDein Scanora Team`,
        html: ticketReplyHtml({ heading: language === 'en' ? 'Support replied' : 'Support hat geantwortet', body, url: statusUrl, ctaLabel: language === 'en' ? 'View & reply' : 'Ansehen & antworten', language }),
    })
}

export async function sendTicketReplyAdmin(ticket, body) {
    const adminEmail = process.env.ADMIN_EMAIL || process.env.SMTP_USER
    const adminUrl = `${APP_URL}/support/admin`
    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: adminEmail,
        subject: `[${ticket.ticketNumber}] Neue Antwort von ${ticket.name}`,
        text: `${ticket.name} (${ticket.email}) hat auf Ticket "${ticket.subject}" geantwortet:\n\n${body}\n\nAdmin-Panel: ${adminUrl}`,
        html: ticketReplyHtml({ heading: 'Neue Kundenantwort', body, url: adminUrl, ctaLabel: 'Im Admin-Panel ansehen', language: 'de' }),
    })
}

function ticketReplyHtml({ heading, body, url, ctaLabel, language }) {
    const footer = language === 'en' ? 'Your Scanora Team' : 'Dein Scanora Team'
    return `<!DOCTYPE html>
<html lang="${language}">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#05080f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#05080f;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr><td align="center" style="padding-bottom:32px;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="width:40px;height:40px;">
              <img src="${APP_URL}/icon.png" width="40" height="40" alt="Scanora" style="display:block;width:40px;height:40px;border-radius:12px;" />
            </td>
            <td style="padding-left:10px;vertical-align:middle;">
              <span style="color:#ffffff;font-size:20px;font-weight:700;">Scanora</span>
            </td>
          </tr></table>
        </td></tr>
        <tr><td style="background:#0d1117;border:1px solid rgba(255,255,255,0.07);border-radius:20px;padding:36px 40px;">
          <p style="margin:0 0 20px;font-size:20px;font-weight:700;color:#ffffff;">${heading}</p>
          <table cellpadding="0" cellspacing="0" width="100%" style="background:rgba(255,255,255,0.02);border:1px solid rgba(255,255,255,0.06);border-radius:12px;padding:16px 20px;margin-bottom:28px;">
            <tr><td style="font-size:14px;color:#cbd5e1;line-height:1.6;white-space:pre-wrap;">${escapeHtml(body)}</td></tr>
          </table>
          <table cellpadding="0" cellspacing="0"><tr>
            <td style="background:linear-gradient(135deg,#7c3aed,#06b6d4);border-radius:12px;padding:1px;">
              <a href="${url}" style="display:block;background:#0d1117;border-radius:11px;padding:12px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">
                ${ctaLabel} &rarr;
              </a>
            </td>
          </tr></table>
          <hr style="border:none;border-top:1px solid rgba(255,255,255,0.06);margin:28px 0;"/>
          <p style="margin:0;font-size:13px;color:#64748b;">${footer}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

// ── Warteliste (SEO-Agent) ──────────────────────────────────────────────────────────────────

const WAITLIST_INTEREST_LABELS = {
    'keyword-cleanup': 'Keywords ohne passenden Content erkennen',
    'keyword-discovery': 'Rankende, nicht getrackte Keywords finden',
    'content-compare': 'Content mit Top-Ergebnissen vergleichen und verbessern',
    'email-reports': 'Vergleich als PDF per E-Mail',
}
const WAITLIST_PRODUCT_LABELS = { 'seo-agent': 'SEO-Agent' }

// Double-Opt-In-Mail fuer die Warteliste: erklaert, was geplant ist, und holt die Einwilligung
// fuer die spaetere Launch-Mail ein. Abmeldelink ist von Anfang an dabei.
export async function sendWaitlistOptIn({ email, language = 'de', confirmToken }) {
    const isEn = language === 'en'
    const confirmUrl = isEn
        ? `${APP_URL}/en/seo-agent/confirm?token=${confirmToken}`
        : `${APP_URL}/seo-agent/bestaetigen?token=${confirmToken}`
    const unsubscribeUrl = isEn
        ? `${APP_URL}/en/seo-agent/unsubscribe?token=${confirmToken}`
        : `${APP_URL}/seo-agent/abmelden?token=${confirmToken}`

    const c = isEn ? {
        subject: 'Confirm your spot on the SEO agent waitlist | Scanora',
        heading: 'Confirm your spot on the waitlist',
        intro: 'Thanks for your interest in the Scanora SEO agent. We are building an agent that takes the repetitive SEO work off your plate:',
        points: [
            'It finds keywords you rank for but don’t track yet, and keywords you have no matching content for.',
            'For a keyword stuck on, say, position 40, it compares your page with the pages ranking above you and shows where you are weaker and where you are stronger.',
            'It drafts concrete improvements for the weak spots.',
            'You decide what it may do: only suggest, ask for your approval by email, or act automatically.',
        ],
        cta: 'Confirm waitlist spot',
        after: 'Once confirmed, we will email you when the agent is ready to test. Waitlist members get access first. Until then you won’t receive any other emails from us about it.',
        ignore: 'If you didn’t sign up, just ignore this email. Without confirmation you won’t hear from us again.',
        unsub: 'Unsubscribe',
        sign: 'Finn from Scanora',
    } : {
        subject: 'Bestätige deinen Platz auf der Warteliste für den SEO-Agenten | Scanora',
        heading: 'Bestätige deinen Platz auf der Warteliste',
        intro: 'Danke für dein Interesse am SEO-Agenten von Scanora. Wir bauen einen Agenten, der dir die wiederkehrende SEO-Arbeit abnimmt:',
        points: [
            'Er findet Keywords, für die du rankst, die du aber noch nicht trackst, und Keywords, für die du keinen passenden Content hast.',
            'Steht ein Keyword zum Beispiel auf Platz 40, vergleicht er deine Seite mit den Seiten, die vor dir ranken, und zeigt, wo du schwächer und wo du stärker bist.',
            'Für die Schwachstellen schreibt er konkrete Verbesserungen.',
            'Du legst fest, was er darf: nur vorschlagen, per E-Mail um Freigabe bitten oder automatisch handeln.',
        ],
        cta: 'Platz auf der Warteliste bestätigen',
        after: 'Nach der Bestätigung schreiben wir dir, sobald du den Agenten testen kannst. Wer auf der Warteliste steht, bekommt als Erstes Zugang. Bis dahin bekommst du dazu keine weiteren E-Mails.',
        ignore: 'Falls du dich nicht eingetragen hast, ignoriere diese E-Mail einfach. Ohne Bestätigung hörst du nichts mehr von uns.',
        unsub: 'Abmelden',
        sign: 'Finn von Scanora',
    }

    const text = `${c.heading}\n\n${c.intro}\n\n${c.points.map(p => `- ${p}`).join('\n')}\n\n${c.cta}: ${confirmUrl}\n\n${c.after}\n\n${c.ignore}\n\n${c.sign}\n\n${c.unsub}: ${unsubscribeUrl}`
    const html = `<!DOCTYPE html>
<html lang="${isEn ? 'en' : 'de'}">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#0f172a;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:40px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr><td style="padding-bottom:24px;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td><img src="${APP_URL}/icon.png" width="32" height="32" alt="Scanora" style="display:block;width:32px;height:32px;border-radius:8px;" /></td>
            <td style="padding-left:10px;font-size:18px;font-weight:700;color:#0f172a;">Scanora</td>
          </tr></table>
        </td></tr>
        <tr><td style="background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:36px;">
          <p style="margin:0 0 14px;font-size:22px;font-weight:700;letter-spacing:-0.02em;color:#0f172a;">${c.heading}</p>
          <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#334155;">${c.intro}</p>
          <ul style="margin:0 0 26px;padding-left:20px;font-size:15px;line-height:1.6;color:#334155;">
            ${c.points.map(p => `<li style="margin-bottom:8px;">${p}</li>`).join('')}
          </ul>
          <table cellpadding="0" cellspacing="0" style="margin-bottom:26px;"><tr>
            <td style="background:#1d4ed8;border-radius:10px;">
              <a href="${confirmUrl}" style="display:inline-block;padding:13px 26px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;">${c.cta} &rarr;</a>
            </td>
          </tr></table>
          <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#475569;">${c.after}</p>
          <p style="margin:0 0 20px;font-size:13px;line-height:1.6;color:#64748b;">${c.ignore}</p>
          <p style="margin:0;font-size:14px;color:#334155;">${c.sign}</p>
        </td></tr>
        <tr><td align="center" style="padding-top:20px;">
          <a href="${unsubscribeUrl}" style="font-size:12px;color:#64748b;text-decoration:underline;">${c.unsub}</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`

    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: c.subject,
        text,
        html,
    })
}

export async function sendAdminWaitlistSignup({ product, email, language, website, interests = [], totals }) {
    const adminEmail = process.env.ADMIN_EMAIL || process.env.SMTP_USER
    const now = new Date().toLocaleString('de-DE', { timeZone: 'Europe/Berlin' })
    const label = WAITLIST_PRODUCT_LABELS[product] || product
    const rows = [
        ['E-Mail', email],
        ['Website', website || '-'],
        ['Interessen', interests.length ? interests.map(i => WAITLIST_INTEREST_LABELS[i] || i).join(', ') : '-'],
        ['Sprache', language],
        ['Zeitpunkt', now],
    ]
    if (totals) rows.push(['Gesamt', `${totals.all} eingetragen, ${totals.confirmed} bestätigt`])
    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: adminEmail,
        subject: `Warteliste ${label}: ${email}`,
        html: adminNotifyHtml(`Neue Anmeldung: ${label}`, rows),
    })
}

export async function sendAdminWaitlistConfirmed({ product, email, language, totals }) {
    const adminEmail = process.env.ADMIN_EMAIL || process.env.SMTP_USER
    const now = new Date().toLocaleString('de-DE', { timeZone: 'Europe/Berlin' })
    const label = WAITLIST_PRODUCT_LABELS[product] || product
    const rows = [['E-Mail', email], ['Sprache', language], ['Zeitpunkt', now]]
    if (totals) rows.push(['Gesamt', `${totals.all} eingetragen, ${totals.confirmed} bestätigt`])
    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: adminEmail,
        subject: `Warteliste ${label} bestätigt: ${email}`,
        html: adminNotifyHtml(`Warteliste bestätigt: ${label}`, rows),
    })
}

export async function sendAdminWaitlistUnsubscribed({ product, email, language }) {
    const adminEmail = process.env.ADMIN_EMAIL || process.env.SMTP_USER
    const now = new Date().toLocaleString('de-DE', { timeZone: 'Europe/Berlin' })
    const label = WAITLIST_PRODUCT_LABELS[product] || product
    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: adminEmail,
        subject: `Warteliste ${label} abgemeldet: ${email}`,
        html: adminNotifyHtml(`Von der Warteliste abgemeldet: ${label}`, [['E-Mail', email], ['Sprache', language], ['Zeitpunkt', now]]),
    })
}

// ── Terminbuchung (Erstgespräch) ────────────────────────────────────────────────────────────

const BOOKING_LABELS = {
    topics: {
        'seo-audit': 'Technische SEO-Probleme meiner Website verstehen',
        'ai-visibility': 'Sichtbarkeit in KI-Suchen (ChatGPT, Perplexity, Gemini)',
        'rank-tracking': 'Google-Rankings tracken und verbessern',
        'monitoring': 'Regelmäßige Überwachung statt einmaliger Check',
        'agency': 'Mehrere Websites oder Kundenprojekte (Agentur)',
        'pricing': 'Welcher Plan passt und was er kostet',
        'other': 'Etwas anderes',
    },
    expectations: {
        'demo': 'Eine Live-Demo des Tools',
        'website-review': 'Einen konkreten Blick auf meine Website',
        'strategy': 'Eine Einschätzung, wo ich anfangen sollte',
        'offer': 'Ein konkretes Angebot und Preise',
        'questions': 'Antworten auf meine Fragen',
    },
    timeline: {
        'now': 'Sofort',
        '1-3-months': 'In 1–3 Monaten',
        'later': 'Später',
        'unsure': 'Weiß ich noch nicht',
    },
}

function bookingUrls(booking) {
    const isEn = booking.language === 'en'
    const manage = isEn
        ? `${APP_URL}/en/book-a-call/manage?token=${booking.manageToken}`
        : `${APP_URL}/termin/verwalten?token=${booking.manageToken}`
    return {
        manage,
        questions: `${manage}#${isEn ? 'questions' : 'fragen'}`,
        book: isEn ? `${APP_URL}/en/book-a-call` : `${APP_URL}/termin`,
    }
}

function bookingIcs(booking, { method, cancelled = false, forAdmin = false }) {
    const isEn = booking.language === 'en'
    const adminEmail = process.env.ADMIN_EMAIL || process.env.SMTP_USER
    const meetingUrl = process.env.BOOKING_MEETING_URL || ''
    const urls = bookingUrls(booking)
    return buildIcs({
        uid: `booking-${booking._id}@scanora.ai`,
        start: booking.start,
        end: booking.end,
        summary: forAdmin
            ? `Erstgespräch: ${booking.name}`
            : (isEn ? 'Intro call with Scanora' : 'Erstgespräch mit Scanora'),
        description: forAdmin
            ? `${booking.name} <${booking.email}>${booking.website ? `\nWebsite: ${booking.website}` : ''}${meetingUrl ? `\nVideocall: ${meetingUrl}` : ''}`
            : `${meetingUrl ? `${isEn ? 'Video call' : 'Videocall'}: ${meetingUrl}\n` : ''}${isEn ? 'Manage or cancel' : 'Termin verwalten oder absagen'}: ${urls.manage}`,
        location: meetingUrl || (isEn ? 'Video call' : 'Videocall'),
        url: meetingUrl || undefined,
        method,
        sequence: booking.icsSequence || 0,
        organizer: { name: 'Scanora', email: adminEmail },
        attendee: forAdmin ? undefined : { name: booking.name, email: booking.email },
        cancelled,
    })
}

// Gemeinsames Layout der Kunden-Mails (hell, wie die Warteliste). Alle Werte aus Nutzereingaben
// (Name, Website) werden hier escaped; Texte und URLs stammen aus dem Code.
function bookingCustomerHtml({ lang, heading, paragraphs = [], details = [], detailsMuted = false, cta, secondary, footnote }) {
    const detailRows = details.map(([label, value, href]) => `
            <tr>
              <td style="padding:7px 0;font-size:13px;color:#64748b;width:110px;vertical-align:top;">${escapeHtml(label)}</td>
              <td style="padding:7px 0;font-size:15px;color:${detailsMuted ? '#64748b' : '#0f172a'};font-weight:600;${detailsMuted ? 'text-decoration:line-through;' : ''}">${href ? `<a href="${href}" style="color:#1d4ed8;text-decoration:underline;">${escapeHtml(value)}</a>` : escapeHtml(value)}</td>
            </tr>`).join('')
    return `<!DOCTYPE html>
<html lang="${lang}">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#0f172a;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:40px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr><td style="padding-bottom:24px;">
          <table cellpadding="0" cellspacing="0"><tr>
            <td><img src="${APP_URL}/icon.png" width="32" height="32" alt="Scanora" style="display:block;width:32px;height:32px;border-radius:8px;" /></td>
            <td style="padding-left:10px;font-size:18px;font-weight:700;color:#0f172a;">Scanora</td>
          </tr></table>
        </td></tr>
        <tr><td style="background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:36px;">
          <p style="margin:0 0 14px;font-size:22px;font-weight:700;letter-spacing:-0.02em;color:#0f172a;">${heading}</p>
          ${paragraphs.map(p => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#334155;">${p}</p>`).join('')}
          ${detailRows ? `<table cellpadding="0" cellspacing="0" width="100%" style="margin:10px 0 24px;padding:14px 18px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;">${detailRows}</table>` : ''}
          ${cta ? `<p style="margin:0 0 10px;font-size:15px;line-height:1.6;color:#334155;">${cta.lead || ''}</p>
          <table cellpadding="0" cellspacing="0" style="margin-bottom:22px;"><tr>
            <td style="background:#1d4ed8;border-radius:10px;">
              <a href="${cta.url}" style="display:inline-block;padding:13px 26px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;">${cta.label} &rarr;</a>
            </td>
          </tr></table>` : ''}
          ${secondary ? `<p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#475569;">${secondary.lead} <a href="${secondary.url}" style="color:#1d4ed8;text-decoration:underline;">${secondary.label}</a></p>` : ''}
          <p style="margin:0;font-size:14px;color:#334155;">${lang === 'en' ? 'Finn from Scanora' : 'Finn von Scanora'}</p>
        </td></tr>
        ${footnote ? `<tr><td align="center" style="padding-top:20px;font-size:12px;line-height:1.6;color:#64748b;">${footnote}</td></tr>` : ''}
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

function customerSlot(booking) {
    return formatSlot(booking.start, booking.end, { language: booking.language, timeZone: booking.timeZone || BOOKING.timeZone })
}

export async function sendBookingConfirmation(booking) {
    const isEn = booking.language === 'en'
    const lang = isEn ? 'en' : 'de'
    const urls = bookingUrls(booking)
    const slot = customerSlot(booking)
    const meetingUrl = process.env.BOOKING_MEETING_URL || null
    const name = escapeHtml(booking.name)

    const c = isEn ? {
        subject: `Booked: intro call on ${slot.date}, ${slot.time}`,
        heading: 'Your appointment is booked',
        hello: `Hi ${name},`,
        intro: 'thanks for booking. Here are the details:',
        labels: ['Date', 'Time', 'Duration', 'Where'],
        time: `${slot.time} (${slot.timeZone})`,
        duration: `${BOOKING.slotMinutes} minutes`,
        where: meetingUrl ? 'Video call (join link)' : 'Video call, we will send you the link before the call',
        ctaLead: 'So I can prepare properly: what do you want to get out of the call? Answering takes about 2 minutes.',
        cta: 'Answer the questions',
        secLead: "Can't make it?",
        sec: 'Cancel the appointment',
        foot: 'The calendar invite is attached. You can cancel with one click until the appointment starts.',
    } : {
        subject: `Gebucht: Erstgespräch am ${slot.date}, ${slot.time} Uhr`,
        heading: 'Dein Termin ist gebucht',
        hello: `Hallo ${name},`,
        intro: 'danke für deine Buchung. Hier sind die Details:',
        labels: ['Datum', 'Uhrzeit', 'Dauer', 'Ort'],
        time: `${slot.time} Uhr (${slot.timeZone})`,
        duration: `${BOOKING.slotMinutes} Minuten`,
        where: meetingUrl ? 'Videocall (Link zum Beitreten)' : 'Videocall, den Link bekommst du vor dem Termin',
        ctaLead: 'Damit ich mich gezielt vorbereiten kann: Was möchtest du aus dem Gespräch mitnehmen? Das Beantworten dauert etwa 2 Minuten.',
        cta: 'Fragen beantworten',
        secLead: 'Du kannst doch nicht?',
        sec: 'Termin absagen',
        foot: 'Die Kalendereinladung hängt an. Absagen kannst du bis zum Beginn des Termins mit einem Klick.',
    }

    const details = [
        [c.labels[0], slot.date],
        [c.labels[1], c.time],
        [c.labels[2], c.duration],
        [c.labels[3], c.where, meetingUrl || undefined],
    ]
    const text = `${c.heading}\n\n${isEn ? `Hi ${booking.name},` : `Hallo ${booking.name},`}\n${c.intro}\n\n${details.map(([l, v, h]) => `${l}: ${v}${h ? ` – ${h}` : ''}`).join('\n')}\n\n${c.ctaLead}\n${c.cta}: ${urls.questions}\n\n${c.secLead} ${c.sec}: ${urls.manage}\n\n${isEn ? 'Finn from Scanora' : 'Finn von Scanora'}`

    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: booking.email,
        replyTo: process.env.ADMIN_EMAIL || undefined,
        subject: c.subject,
        text,
        html: bookingCustomerHtml({
            lang,
            heading: c.heading,
            paragraphs: [`${c.hello}<br/>${c.intro}`],
            details,
            cta: { lead: c.ctaLead, label: c.cta, url: urls.questions },
            secondary: { lead: c.secLead, label: c.sec, url: urls.manage },
            footnote: c.foot,
        }),
        icalEvent: { method: 'REQUEST', filename: 'termin.ics', content: bookingIcs(booking, { method: 'REQUEST' }) },
    })
}

export async function sendBookingCancelled(booking) {
    const isEn = booking.language === 'en'
    const lang = isEn ? 'en' : 'de'
    const urls = bookingUrls(booking)
    const slot = customerSlot(booking)
    const name = escapeHtml(booking.name)

    const c = isEn ? {
        subject: `Cancelled: intro call on ${slot.date}, ${slot.time}`,
        heading: 'Your appointment has been cancelled',
        body: `Hi ${name},<br/>your appointment has been cancelled. You don't need to do anything else.`,
        labels: ['Date', 'Time'],
        time: `${slot.time} (${slot.timeZone})`,
        ctaLead: 'Want to talk at a different time?',
        cta: 'Book a new appointment',
        foot: 'The calendar entry is removed automatically in most calendar apps.',
    } : {
        subject: `Abgesagt: Erstgespräch am ${slot.date}, ${slot.time} Uhr`,
        heading: 'Dein Termin wurde abgesagt',
        body: `Hallo ${name},<br/>dein Termin ist abgesagt. Du musst nichts weiter tun.`,
        labels: ['Datum', 'Uhrzeit'],
        time: `${slot.time} Uhr (${slot.timeZone})`,
        ctaLead: 'Du möchtest zu einer anderen Zeit sprechen?',
        cta: 'Neuen Termin buchen',
        foot: 'In den meisten Kalender-Apps verschwindet der Eintrag automatisch.',
    }
    const details = [[c.labels[0], slot.date], [c.labels[1], c.time]]

    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: booking.email,
        replyTo: process.env.ADMIN_EMAIL || undefined,
        subject: c.subject,
        text: `${c.heading}\n\n${details.map(([l, v]) => `${l}: ${v}`).join('\n')}\n\n${c.ctaLead}\n${c.cta}: ${urls.book}\n\n${isEn ? 'Finn from Scanora' : 'Finn von Scanora'}`,
        html: bookingCustomerHtml({
            lang,
            heading: c.heading,
            paragraphs: [c.body],
            details,
            detailsMuted: true,
            cta: { lead: c.ctaLead, label: c.cta, url: urls.book },
            footnote: c.foot,
        }),
        icalEvent: { method: 'CANCEL', filename: 'termin.ics', content: bookingIcs(booking, { method: 'CANCEL', cancelled: true }) },
    })
}

function adminSlotLabel(booking) {
    const slot = formatSlot(booking.start, booking.end, { language: 'de', timeZone: BOOKING.timeZone })
    return { slot, label: `${slot.date}, ${slot.time} Uhr` }
}

function adminBookingRows(booking) {
    const { label } = adminSlotLabel(booking)
    const rows = [
        ['Termin', label],
        ['Name', booking.name],
        ['E-Mail', booking.email],
        ['Website', booking.website || '-'],
        ['Sprache', booking.language],
    ]
    if (booking.timeZone && booking.timeZone !== BOOKING.timeZone) {
        const local = formatSlot(booking.start, booking.end, { language: 'de', timeZone: booking.timeZone })
        rows.push(['Kundenzeit', `${local.time} Uhr (${booking.timeZone})`])
    }
    return rows
}

// Fragebogen fuer die Admin-Mail: jede Frage im Wortlaut (wie der Kunde sie auf Deutsch sieht,
// siehe frontend/src/app/components/booking/copy.js), darunter seine Antwort.
function questionnaireItems(q) {
    const list = (keys, labels) => (keys || []).map(k => labels[k] || k)
    return [
        { question: 'Worum soll es gehen?', type: 'Auswahl, mehrere möglich', answer: list(q.topics, BOOKING_LABELS.topics) },
        { question: 'Was möchtest du im Gespräch konkret erfahren?', type: 'Freitext', answer: q.learn || '' },
        { question: 'Was erwartest du vom Gespräch?', type: 'Auswahl, mehrere möglich', answer: list(q.expectations, BOOKING_LABELS.expectations) },
        { question: 'Möchtest du das genauer beschreiben?', type: 'Freitext zur Erwartung', answer: q.expectationsNote || '' },
        { question: 'Was muss passieren, damit du nach dem Termin sagst: „Das passt, wir legen los“?', type: 'Freitext', answer: q.successCriteria || '' },
        { question: 'Wann möchtest du starten?', type: 'Auswahl, eine Antwort', answer: q.timeline ? [BOOKING_LABELS.timeline[q.timeline] || q.timeline] : [] },
    ]
}

function questionnaireText(items) {
    return items.map((item, i) => {
        const answer = Array.isArray(item.answer)
            ? (item.answer.length ? item.answer.map(a => `  ✓ ${a}`).join('\n') : '  (nichts ausgewählt)')
            : (item.answer ? item.answer.split('\n').map(l => `  ${l}`).join('\n') : '  (keine Angabe)')
        return `${i + 1}. ${item.question} [${item.type}]\n${answer}`
    }).join('\n\n')
}

function adminQuestionnaireHtml(title, rows, items) {
    const rowsHtml = rows.map(([label, value]) => `
      <tr>
        <td style="padding:6px 0;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;width:100px;vertical-align:top;">${escapeHtml(label)}</td>
        <td style="padding:6px 0;font-size:14px;color:#e2e8f0;font-weight:500;">${escapeHtml(value)}</td>
      </tr>`).join('')
    const empty = (text) => `<p style="margin:0;font-size:14px;color:#64748b;font-style:italic;">${text}</p>`
    const itemsHtml = items.map((item, i) => {
        let answer
        if (Array.isArray(item.answer)) {
            answer = item.answer.length
                ? item.answer.map(a => `<p style="margin:0 0 4px;font-size:15px;color:#ffffff;font-weight:600;">&#10003;&nbsp; ${escapeHtml(a)}</p>`).join('')
                : empty('nichts ausgewählt')
        } else {
            answer = item.answer
                ? `<p style="margin:0;font-size:15px;line-height:1.55;color:#ffffff;white-space:pre-wrap;">${escapeHtml(item.answer)}</p>`
                : empty('keine Angabe')
        }
        return `
        <tr><td style="padding:18px 0;border-top:1px solid rgba(255,255,255,0.06);">
          <p style="margin:0 0 2px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.08em;">Frage ${i + 1} &middot; ${escapeHtml(item.type)}</p>
          <p style="margin:0 0 10px;font-size:15px;line-height:1.45;color:#93c5fd;font-weight:600;">${escapeHtml(item.question)}</p>
          ${answer}
        </td></tr>`
    }).join('')
    return `<!DOCTYPE html>
<html lang="de">
<head><meta charset="UTF-8"/></head>
<body style="margin:0;padding:0;background:#05080f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#05080f;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <tr><td style="background:#0d1117;border:1px solid rgba(255,255,255,0.07);border-radius:20px;padding:32px 40px;">
          <p style="margin:0 0 4px;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:0.1em;">Scanora &middot; Admin</p>
          <p style="margin:0 0 20px;font-size:20px;font-weight:700;color:#ffffff;">${escapeHtml(title)}</p>
          <table cellpadding="0" cellspacing="0" width="100%" style="border-top:1px solid rgba(255,255,255,0.06);margin-bottom:28px;">
            ${rowsHtml}
          </table>
          <p style="margin:0 0 4px;font-size:13px;color:#e2e8f0;font-weight:700;">Antworten aus dem Fragebogen</p>
          <table cellpadding="0" cellspacing="0" width="100%">
            ${itemsHtml}
          </table>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}

export async function sendAdminBookingCreated(booking) {
    const adminEmail = process.env.ADMIN_EMAIL || process.env.SMTP_USER
    const { slot, label } = adminSlotLabel(booking)
    const rows = [...adminBookingRows(booking), ['Fragebogen', 'Noch nicht ausgefüllt. Du bekommst eine eigene Mail, sobald die Antworten da sind.']]
    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: adminEmail,
        replyTo: booking.email,
        subject: `Neuer Termin: ${booking.name}, ${label}`,
        text: rows.map(([l, v]) => `${l}: ${v}`).join('\n'),
        html: adminNotifyHtml(`Neuer Termin gebucht: ${slot.date}`, rows),
        attachments: [{ filename: 'termin.ics', content: bookingIcs(booking, { method: 'PUBLISH', forAdmin: true }), contentType: 'text/calendar; charset=utf-8; method=PUBLISH' }],
    })
}

export async function sendAdminBookingQuestionnaire(booking, { isUpdate = false } = {}) {
    const adminEmail = process.env.ADMIN_EMAIL || process.env.SMTP_USER
    const { label } = adminSlotLabel(booking)
    const rows = adminBookingRows(booking)
    const items = questionnaireItems(booking.questionnaire || {})
    const title = `${isUpdate ? 'Antworten aktualisiert' : 'Das erwartet der Kunde'}: ${booking.name}`
    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: adminEmail,
        replyTo: booking.email,
        subject: `${isUpdate ? 'Fragebogen aktualisiert' : 'Fragebogen ausgefüllt'}: ${booking.name}, ${label}`,
        text: `${title}\n\n${rows.map(([l, v]) => `${l}: ${v}`).join('\n')}\n\nANTWORTEN AUS DEM FRAGEBOGEN\n\n${questionnaireText(items)}`,
        html: adminQuestionnaireHtml(title, rows, items),
    })
}

export async function sendAdminBookingCancelled(booking) {
    const adminEmail = process.env.ADMIN_EMAIL || process.env.SMTP_USER
    const { label } = adminSlotLabel(booking)
    const rows = [...adminBookingRows(booking), ['Abgesagt am', new Date().toLocaleString('de-DE', { timeZone: BOOKING.timeZone })]]
    await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: adminEmail,
        replyTo: booking.email,
        subject: `Termin abgesagt: ${booking.name}, ${label}`,
        text: rows.map(([l, v]) => `${l}: ${v}`).join('\n'),
        html: adminNotifyHtml(`Termin abgesagt: ${booking.name}`, rows),
        attachments: [{ filename: 'absage.ics', content: bookingIcs(booking, { method: 'CANCEL', cancelled: true, forAdmin: true }), contentType: 'text/calendar; charset=utf-8; method=CANCEL' }],
    })
}
