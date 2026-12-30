import { Router } from 'express'
import crypto from 'crypto'
import rateLimit from 'express-rate-limit'
import Booking from '../models/booking.js'
import { BOOKING } from '../config/booking.js'
import { generateSlots, isBookableSlot, isValidTimeZone } from '../utils/bookingTime.js'
import {
    sendBookingConfirmation, sendBookingCancelled,
    sendAdminBookingCreated, sendAdminBookingCancelled, sendAdminBookingQuestionnaire,
} from '../utils/mailer.js'

const router = Router()

// Antwortmoeglichkeiten des Fragebogens. Nur diese Keys werden gespeichert; die Texte dazu stehen
// im Frontend (components/booking/copy.js) und in mailer.js (Admin-Mail).
export const QUESTIONNAIRE_OPTIONS = {
    topics: ['seo-audit', 'ai-visibility', 'rank-tracking', 'monitoring', 'agency', 'pricing', 'other'],
    expectations: ['demo', 'website-review', 'strategy', 'offer', 'questions'],
    timeline: ['now', '1-3-months', 'later', 'unsure'],
}
const MAX_TEXT = 2000

const MESSAGES = {
    INVALID_NAME: { de: 'Bitte gib deinen Namen an.', en: 'Please enter your name.' },
    INVALID_EMAIL: { de: 'Bitte gib eine gültige E-Mail-Adresse ein.', en: 'Please enter a valid email address.' },
    SLOT_UNAVAILABLE: { de: 'Dieser Termin ist nicht mehr verfügbar. Bitte wähle einen anderen.', en: 'This time is no longer available. Please pick another one.' },
    TOO_MANY: { de: 'Du hast bereits einen offenen Termin. Bitte sag ihn ab, bevor du einen neuen buchst.', en: 'You already have an upcoming appointment. Please cancel it before booking a new one.' },
    NOT_FOUND: { de: 'Termin nicht gefunden. Der Link ist ungültig.', en: 'Appointment not found. The link is invalid.' },
    PAST: { de: 'Dieser Termin liegt in der Vergangenheit.', en: 'This appointment is in the past.' },
    CANCELLED: { de: 'Dieser Termin wurde bereits abgesagt.', en: 'This appointment has already been cancelled.' },
    QUESTIONNAIRE_INCOMPLETE: { de: 'Bitte wähle mindestens ein Thema und eine Erwartung aus.', en: 'Please choose at least one topic and one expectation.' },
}
const msg = (key, lang) => MESSAGES[key][lang === 'en' ? 'en' : 'de']

// Lineare Pruefung ohne Backtracking-Regex, siehe waitlist_router.js.
function isValidEmail(email) {
    if (typeof email !== 'string' || email.length === 0 || email.length > 254) return false
    const at = email.indexOf('@')
    if (at <= 0 || at !== email.lastIndexOf('@')) return false
    const local = email.slice(0, at)
    const domain = email.slice(at + 1)
    if (/\s/.test(local) || /\s/.test(domain)) return false
    if (domain.length === 0 || domain.startsWith('.') || domain.endsWith('.')) return false
    return domain.includes('.')
}

const cleanText = (value, max) => String(value ?? '').replace(/\r\n/g, '\n').trim().slice(0, max)
const pickList = (value, allowed) => Array.isArray(value) ? [...new Set(value.filter(v => allowed.includes(v)))] : []
const isToken = (value) => typeof value === 'string' && /^[a-f0-9]{48}$/.test(value)

function publicBooking(b) {
    const now = Date.now()
    return {
        status: b.status,
        start: b.start.toISOString(),
        end: b.end.toISOString(),
        name: b.name,
        language: b.language,
        timeZone: b.timeZone,
        isPast: b.start.getTime() <= now,
        canCancel: b.status === 'booked' && b.start.getTime() > now,
        meetingUrl: b.status === 'booked' ? (process.env.BOOKING_MEETING_URL || null) : null,
        questionnaire: b.questionnaire || null,
        questionnaireSubmitted: Boolean(b.questionnaireSubmittedAt),
    }
}

const logMailError = (label) => (err) => console.error(`Terminbuchung: ${label} fehlgeschlagen:`, err.message)

const readLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 120, standardHeaders: true, legacyHeaders: false })
const bookLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 6, standardHeaders: true, legacyHeaders: false })
const writeLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false })

// Alle buchbaren Slots (UTC-ISO-Strings) plus die bereits vergebenen davon. Das Frontend zeigt
// vergebene Zeiten ausgegraut statt sie wegzulassen. Nach aussen geht nur die Uhrzeit, nie wer gebucht hat.
router.get('/slots', readLimiter, async (req, res) => {
    try {
        const slots = generateSlots(new Date())
        const taken = slots.length
            ? await Booking.find({ status: 'booked', start: { $gte: slots[0], $lte: slots[slots.length - 1] } }, { start: 1 }).lean()
            : []
        const all = slots.map(s => s.toISOString())
        const allSet = new Set(all)
        res.json({
            timeZone: BOOKING.timeZone,
            slotMinutes: BOOKING.slotMinutes,
            slots: all,
            taken: [...new Set(taken.map(b => b.start.toISOString()))].filter(iso => allSet.has(iso)),
        })
    } catch (err) {
        console.error('Terminbuchung: Slots laden fehlgeschlagen:', err.message)
        res.status(500).json({ error: 'slots_unavailable' })
    }
})

router.post('/', bookLimiter, async (req, res) => {
    const language = req.body?.language === 'en' ? 'en' : 'de'
    const name = cleanText(req.body?.name, 100)
    const email = String(req.body?.email || '').trim().toLowerCase()
    const website = cleanText(req.body?.website, 200) || null
    const timeZone = isValidTimeZone(req.body?.timeZone) ? req.body.timeZone : BOOKING.timeZone
    const start = new Date(String(req.body?.start || ''))

    if (!name) return res.status(400).json({ error: msg('INVALID_NAME', language) })
    if (!isValidEmail(email)) return res.status(400).json({ error: msg('INVALID_EMAIL', language) })
    if (Number.isNaN(start.getTime()) || !isBookableSlot(start)) {
        return res.status(409).json({ error: msg('SLOT_UNAVAILABLE', language), code: 'slot_unavailable' })
    }

    try {
        const active = await Booking.countDocuments({ email: { $eq: email }, status: 'booked', start: { $gt: new Date() } })
        if (active >= BOOKING.maxActivePerEmail) {
            return res.status(409).json({ error: msg('TOO_MANY', language), code: 'too_many' })
        }

        const booking = await Booking.create({
            name, email, website, language, timeZone, start,
            end: new Date(start.getTime() + BOOKING.slotMinutes * 60 * 1000),
            manageToken: crypto.randomBytes(24).toString('hex'),
            bookingIp: req.ip,
        })

        sendBookingConfirmation(booking).catch(logMailError('Bestaetigungsmail'))
        sendAdminBookingCreated(booking).catch(logMailError('Admin-Benachrichtigung (gebucht)'))

        res.status(201).json({ token: booking.manageToken, booking: publicBooking(booking) })
    } catch (err) {
        // Unique-Index auf start: jemand anderes war schneller.
        if (err?.code === 11000) {
            return res.status(409).json({ error: msg('SLOT_UNAVAILABLE', language), code: 'slot_unavailable' })
        }
        console.error('Terminbuchung: Anlegen fehlgeschlagen:', err.message)
        res.status(500).json({ error: 'booking_failed' })
    }
})

async function findByToken(req, res) {
    const token = req.params.token
    if (!isToken(token)) {
        res.status(404).json({ error: msg('NOT_FOUND', req.language), code: 'not_found' })
        return null
    }
    const booking = await Booking.findOne({ manageToken: { $eq: token } })
    if (!booking) res.status(404).json({ error: msg('NOT_FOUND', req.language), code: 'not_found' })
    return booking
}

router.get('/:token', readLimiter, async (req, res) => {
    try {
        const booking = await findByToken(req, res)
        if (booking) res.json({ booking: publicBooking(booking) })
    } catch (err) {
        console.error('Terminbuchung: Laden fehlgeschlagen:', err.message)
        res.status(500).json({ error: 'load_failed' })
    }
})

router.post('/:token/questionnaire', writeLimiter, async (req, res) => {
    try {
        const booking = await findByToken(req, res)
        if (!booking) return
        const lang = booking.language
        if (booking.status !== 'booked') return res.status(409).json({ error: msg('CANCELLED', lang), code: 'cancelled' })
        if (booking.start.getTime() <= Date.now()) return res.status(409).json({ error: msg('PAST', lang), code: 'past' })

        const body = req.body || {}
        const questionnaire = {
            topics: pickList(body.topics, QUESTIONNAIRE_OPTIONS.topics),
            learn: cleanText(body.learn, MAX_TEXT),
            expectations: pickList(body.expectations, QUESTIONNAIRE_OPTIONS.expectations),
            expectationsNote: cleanText(body.expectationsNote, MAX_TEXT),
            successCriteria: cleanText(body.successCriteria, MAX_TEXT),
            timeline: QUESTIONNAIRE_OPTIONS.timeline.find(t => t === body.timeline) || null,
        }
        if (!questionnaire.topics.length || !questionnaire.expectations.length) {
            return res.status(400).json({ error: msg('QUESTIONNAIRE_INCOMPLETE', lang), code: 'incomplete' })
        }

        const isUpdate = Boolean(booking.questionnaireSubmittedAt)
        booking.questionnaire = questionnaire
        booking.questionnaireSubmittedAt = new Date()
        await booking.save()

        sendAdminBookingQuestionnaire(booking, { isUpdate }).catch(logMailError('Admin-Mail (Fragebogen)'))
        res.json({ booking: publicBooking(booking) })
    } catch (err) {
        console.error('Terminbuchung: Fragebogen speichern fehlgeschlagen:', err.message)
        res.status(500).json({ error: 'save_failed' })
    }
})

router.post('/:token/cancel', writeLimiter, async (req, res) => {
    try {
        const booking = await findByToken(req, res)
        if (!booking) return
        // Doppelklick oder erneuter Aufruf: kein Fehler, keine zweite Mail.
        if (booking.status === 'cancelled') return res.json({ booking: publicBooking(booking), alreadyCancelled: true })
        if (booking.start.getTime() <= Date.now()) {
            return res.status(409).json({ error: msg('PAST', booking.language), code: 'past' })
        }

        booking.status = 'cancelled'
        booking.cancelledAt = new Date()
        booking.icsSequence += 1
        await booking.save()

        sendBookingCancelled(booking).catch(logMailError('Absage-Bestaetigung'))
        sendAdminBookingCancelled(booking).catch(logMailError('Admin-Benachrichtigung (Absage)'))
        res.json({ booking: publicBooking(booking) })
    } catch (err) {
        console.error('Terminbuchung: Absage fehlgeschlagen:', err.message)
        res.status(500).json({ error: 'cancel_failed' })
    }
})

export default router
