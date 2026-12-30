import { Schema, model } from 'mongoose'

// Gebuchte Erstgespraeche (/termin). Der manageToken steckt in den Links der Bestaetigungsmail
// und ist der einzige Zugang zum Termin (Fragebogen, Absage) — kein Konto noetig.
const questionnaireSchema = new Schema({
    // Feste Antwort-Keys (siehe booking_router.js), Freitexte jeweils max. 2000 Zeichen.
    topics: { type: [String], default: [] },
    learn: { type: String, default: '', maxlength: 2000 },
    expectations: { type: [String], default: [] },
    expectationsNote: { type: String, default: '', maxlength: 2000 },
    successCriteria: { type: String, default: '', maxlength: 2000 },
    timeline: { type: String, default: null },
}, { _id: false })

const bookingSchema = new Schema({
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, lowercase: true, trim: true },
    website: { type: String, default: null, trim: true, maxlength: 200 },
    language: { type: String, enum: ['de', 'en'], default: 'de' },
    // Zeitzone des Kunden (aus dem Browser), damit seine Mails die Uhrzeit in seiner Zeit zeigen.
    timeZone: { type: String, default: 'Europe/Berlin' },
    start: { type: Date, required: true },
    end: { type: Date, required: true },
    status: { type: String, enum: ['booked', 'cancelled'], default: 'booked' },
    manageToken: { type: String, required: true },
    questionnaire: { type: questionnaireSchema, default: null },
    questionnaireSubmittedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    // Wird bei jeder Aenderung erhoeht, damit Kalender-Apps die .ics-Absage dem Eintrag zuordnen.
    icsSequence: { type: Number, default: 0 },
    bookingIp: { type: String, default: null },
}, { timestamps: true })

// Ein Slot kann nur einmal aktiv gebucht sein — schuetzt auch gegen gleichzeitige Buchungen.
// Abgesagte Termine fallen aus dem Index, der Slot ist damit wieder frei.
bookingSchema.index({ start: 1 }, { unique: true, partialFilterExpression: { status: 'booked' } })
bookingSchema.index({ manageToken: 1 }, { unique: true })
bookingSchema.index({ email: 1, status: 1, start: 1 })

export default model('Booking', bookingSchema)
