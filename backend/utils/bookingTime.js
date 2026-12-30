import { BOOKING } from '../config/booking.js'

// Zeitzonen-Rechnung ohne Zusatzbibliothek: Intl liefert die Wanduhrzeit in einer Zone,
// daraus ergibt sich der Offset zu UTC (inkl. Sommerzeit).
function zonedParts(date, timeZone) {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone, hourCycle: 'h23',
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(date)
    const m = Object.fromEntries(parts.map(p => [p.type, p.value]))
    return { y: +m.year, mo: +m.month, d: +m.day, h: +m.hour, mi: +m.minute, s: +m.second }
}

function offsetMs(date, timeZone) {
    const p = zonedParts(date, timeZone)
    return Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - Math.floor(date.getTime() / 1000) * 1000
}

// Wanduhrzeit in timeZone -> UTC-Date. Zweiter Durchlauf korrigiert Tage mit Zeitumstellung.
export function zonedToUtc(y, mo, d, h, mi, timeZone) {
    const guess = Date.UTC(y, mo - 1, d, h, mi)
    const first = offsetMs(new Date(guess), timeZone)
    let utc = guess - first
    const second = offsetMs(new Date(utc), timeZone)
    if (second !== first) utc = guess - second
    return new Date(utc)
}

function parseHm(value) {
    const [h, m] = value.split(':').map(Number)
    return h * 60 + m
}

const pad = (n) => String(n).padStart(2, '0')

// Alle grundsaetzlich buchbaren Slot-Startzeiten (UTC), ohne Abgleich mit Buchungen.
export function generateSlots(now = new Date(), cfg = BOOKING) {
    const earliest = now.getTime() + cfg.minNoticeHours * 3600 * 1000
    const today = zonedParts(now, cfg.timeZone)
    const startMin = parseHm(cfg.dayStart)
    const endMin = parseHm(cfg.dayEnd)
    const blocked = new Set(cfg.blockedDates)
    const slots = []

    for (let i = 0; i <= cfg.maxDaysAhead; i++) {
        const day = new Date(Date.UTC(today.y, today.mo - 1, today.d + i))
        const y = day.getUTCFullYear(), mo = day.getUTCMonth() + 1, d = day.getUTCDate()
        if (!cfg.weekdays.includes(day.getUTCDay())) continue
        if (blocked.has(`${y}-${pad(mo)}-${pad(d)}`)) continue
        for (let t = startMin; t + cfg.slotMinutes <= endMin; t += cfg.slotMinutes) {
            const start = zonedToUtc(y, mo, d, Math.floor(t / 60), t % 60, cfg.timeZone)
            if (start.getTime() >= earliest) slots.push(start)
        }
    }
    return slots
}

export function isBookableSlot(start, now = new Date(), cfg = BOOKING) {
    const iso = start.toISOString()
    return generateSlots(now, cfg).some(s => s.toISOString() === iso)
}

export function isValidTimeZone(tz) {
    if (typeof tz !== 'string' || !tz || tz.length > 64) return false
    try {
        new Intl.DateTimeFormat('en-US', { timeZone: tz })
        return true
    } catch {
        return false
    }
}

// "Montag, 12. Januar 2027" und "14:30–15:00" in der Zone des Empfaengers.
export function formatSlot(start, end, { language = 'de', timeZone = BOOKING.timeZone } = {}) {
    const locale = language === 'en' ? 'en-GB' : 'de-DE'
    const date = new Intl.DateTimeFormat(locale, { timeZone, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(start)
    const time = (d) => new Intl.DateTimeFormat(locale, { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d)
    return { date, time: `${time(start)}–${time(end)}`, timeZone }
}

// ── iCalendar (.ics) ────────────────────────────────────────────────────────────────────────

function icsDate(date) {
    return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

function icsText(value) {
    return String(value ?? '')
        .replace(/\\/g, '\\\\')
        .replace(/;/g, '\\;')
        .replace(/,/g, '\\,')
        .replace(/\r?\n/g, '\\n')
}

// RFC 5545: Zeilen hoechstens 75 Oktette, Fortsetzung mit fuehrendem Leerzeichen.
function foldLine(line) {
    const out = []
    let current = ''
    let bytes = 0
    for (const ch of line) {
        const size = Buffer.byteLength(ch, 'utf8')
        if (bytes + size > (out.length ? 74 : 75)) {
            out.push(current)
            current = ''
            bytes = 0
        }
        current += ch
        bytes += size
    }
    out.push(current)
    return out.join('\r\n ')
}

// method: REQUEST (Einladung), CANCEL (Absage) oder PUBLISH (nur Eintrag, z.B. fuer den Admin).
export function buildIcs({ uid, start, end, summary, description, location, url, method = 'REQUEST', sequence = 0, organizer, attendee, cancelled = false }) {
    const lines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Scanora//Terminbuchung//DE',
        'CALSCALE:GREGORIAN',
        `METHOD:${method}`,
        'BEGIN:VEVENT',
        `UID:${uid}`,
        `SEQUENCE:${sequence}`,
        `DTSTAMP:${icsDate(new Date())}`,
        `DTSTART:${icsDate(start)}`,
        `DTEND:${icsDate(end)}`,
        `SUMMARY:${icsText(summary)}`,
        `STATUS:${cancelled ? 'CANCELLED' : 'CONFIRMED'}`,
    ]
    if (description) lines.push(`DESCRIPTION:${icsText(description)}`)
    if (location) lines.push(`LOCATION:${icsText(location)}`)
    if (url) lines.push(`URL:${url}`)
    if (organizer) lines.push(`ORGANIZER;CN=${icsText(organizer.name || 'Scanora')}:mailto:${organizer.email}`)
    if (attendee) {
        lines.push(`ATTENDEE;CN=${icsText(attendee.name || attendee.email)};ROLE=REQ-PARTICIPANT;PARTSTAT=${cancelled ? 'DECLINED' : 'ACCEPTED'}:mailto:${attendee.email}`)
    }
    lines.push('END:VEVENT', 'END:VCALENDAR')
    return lines.map(foldLine).join('\r\n') + '\r\n'
}
