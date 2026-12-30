'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, CalendarCheck, ChevronLeft, ChevronRight, Clock, Loader2, MailCheck, Video, XCircle } from 'lucide-react'
import Navbar from '../Navbar'
import Footer from '../Footer'
import Questionnaire from './Questionnaire'
import { API_BASE, BOOKING_COPY, BOOKING_PATHS, formatDay, formatTime, userTimeZone } from './copy'

const INPUT = 'w-full h-11 px-3.5 rounded-[10px] border border-(--line) bg-(--bg-base) text-(--text-white) placeholder:text-(--text-muted) outline-none focus:border-(--accent) focus:ring-2 focus:ring-(--accent-ring) transition-colors'
const FACT_ICONS = [Clock, Video, XCircle]

// 'YYYY-MM-DD' eines Zeitpunkts in der Zeitzone des Besuchers.
function dayKey(date, timeZone) {
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}

function monthMatrix(year, month) {
    // Montag als erster Wochentag; month ist 0-basiert.
    const first = new Date(Date.UTC(year, month, 1))
    const lead = (first.getUTCDay() + 6) % 7
    const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
    const cells = Array.from({ length: lead }, () => null)
    for (let d = 1; d <= days; d++) cells.push(`${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`)
    while (cells.length % 7) cells.push(null)
    return cells
}

function Steps({ c, step }) {
    return (
        <ol className="flex items-center gap-2 text-xs font-semibold mb-6" aria-label="Fortschritt">
            {c.steps.map((label, i) => (
                <li key={label} className="flex items-center gap-2 min-w-0" aria-current={i === step ? 'step' : undefined}>
                    <span className={`grid place-items-center w-6 h-6 rounded-full shrink-0 tabular-nums ${i <= step ? 'bg-(--accent) text-white' : 'border border-(--line) text-(--text-muted)'}`}>{i + 1}</span>
                    <span className={`truncate ${i === step ? 'text-(--text-white)' : 'text-(--text-muted)'} ${i === step ? '' : 'hidden sm:inline'}`}>{label}</span>
                    {i < c.steps.length - 1 && <span className="w-4 sm:w-6 h-px bg-(--line) shrink-0" aria-hidden="true" />}
                </li>
            ))}
        </ol>
    )
}

// slotsByDay: { 'YYYY-MM-DD': [{ iso, taken }] } — enthaelt auch vergebene Zeiten.
function Calendar({ c, slotsByDay, timeZone, selectedDay, onSelectDay }) {
    const days = Object.keys(slotsByDay).sort()
    const firstDay = days[0]
    const lastDay = days[days.length - 1]
    const [cursor, setCursor] = useState(() => {
        const [y, m] = (selectedDay || firstDay).split('-').map(Number)
        return { y, m: m - 1 }
    })
    const cells = monthMatrix(cursor.y, cursor.m)
    const monthLabel = new Intl.DateTimeFormat(c.locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(cursor.y, cursor.m, 1)))
    const monthKey = (y, m) => `${y}-${String(m + 1).padStart(2, '0')}`
    const canPrev = monthKey(cursor.y, cursor.m) > firstDay.slice(0, 7)
    const canNext = monthKey(cursor.y, cursor.m) < lastDay.slice(0, 7)
    const shift = (delta) => setCursor(({ y, m }) => {
        const d = new Date(Date.UTC(y, m + delta, 1))
        return { y: d.getUTCFullYear(), m: d.getUTCMonth() }
    })
    const today = dayKey(new Date(), timeZone)

    return (
        <div>
            <div className="flex items-center justify-between mb-3">
                <p className="font-semibold capitalize">{monthLabel}</p>
                <div className="flex gap-1">
                    <button type="button" onClick={() => shift(-1)} disabled={!canPrev} aria-label={c.calendar.prev}
                        className="grid place-items-center w-9 h-9 rounded-lg border border-(--line) text-(--text-body) hover:border-(--accent-border) disabled:opacity-35 disabled:hover:border-(--line)">
                        <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button type="button" onClick={() => shift(1)} disabled={!canNext} aria-label={c.calendar.next}
                        className="grid place-items-center w-9 h-9 rounded-lg border border-(--line) text-(--text-body) hover:border-(--accent-border) disabled:opacity-35 disabled:hover:border-(--line)">
                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                </div>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center" role="grid">
                {c.calendar.weekdays.map(w => <span key={w} className="text-[11px] font-semibold uppercase tracking-wider text-(--text-muted) py-1.5">{w}</span>)}
                {cells.map((key, i) => {
                    if (!key) return <span key={`e${i}`} />
                    const daySlots = slotsByDay[key] || []
                    const count = daySlots.filter(s => !s.taken).length
                    // Arbeitstag, an dem alle Zeiten vergeben sind: sichtbar ausgegraut statt wie ein freier Tag.
                    const fullyBooked = daySlots.length > 0 && count === 0
                    const isSelected = key === selectedDay
                    const label = `${formatDay(new Date(`${key}T12:00:00Z`), c, 'UTC')}${count ? `, ${count} ${c.calendar.available}` : fullyBooked ? `, ${c.calendar.fullyBooked}` : ''}`
                    return (
                        <button key={key} type="button" disabled={!count} onClick={() => onSelectDay(key)} aria-pressed={isSelected} aria-label={label}
                            title={fullyBooked ? c.calendar.fullyBooked : undefined}
                            className={`relative aspect-square max-h-12 w-full rounded-lg text-sm tabular-nums transition-colors
                                ${isSelected ? 'bg-(--accent) text-white font-bold'
                                : count ? 'bg-(--accent-soft) text-(--text-white) font-semibold hover:bg-(--accent-soft-strong)'
                                : fullyBooked ? 'bg-(--bg-surface) text-(--text-muted) line-through cursor-not-allowed'
                                : 'text-(--text-faint) cursor-default'}`}>
                            {Number(key.slice(8))}
                            {key === today && !isSelected && <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-(--accent-ink)" aria-hidden="true" />}
                        </button>
                    )
                })}
            </div>
        </div>
    )
}

// Einleitung links neben dem Kalender. Auf /termin ist der Titel die h1, auf der Startseite eine h2.
export function BookingIntro({ locale = 'de', as = 'h1', headingId }) {
    const c = BOOKING_COPY[locale] || BOOKING_COPY.de
    const Heading = as
    const title = as === 'h1' ? c.title : c.sectionTitle
    return (
        <header className="min-w-0 lg:sticky lg:top-28">
            <span className="eyebrow">{c.eyebrow}</span>
            <Heading id={headingId} className={as === 'h1'
                ? 'mt-3 text-[clamp(34px,4.4vw,54px)] leading-[1.05] tracking-[-0.038em] font-bold'
                : 'mt-3 text-[clamp(30px,4vw,44px)] leading-[1.08] font-bold tracking-[-0.03em]'}>{title}</Heading>
            <p className="mt-5 text-lg leading-relaxed text-(--text-body) max-w-[52ch]">{c.lead}</p>
            <ul className="mt-8 flex flex-col gap-5">
                {c.facts.map(([factTitle, text], i) => {
                    const Icon = FACT_ICONS[i]
                    return (
                        <li key={factTitle} className="flex items-start gap-3">
                            <span className="grid place-items-center w-9 h-9 rounded-[10px] bg-(--accent-soft) text-(--accent-ink) shrink-0"><Icon className="w-4 h-4" aria-hidden="true" /></span>
                            <span>
                                <span className="block font-semibold">{factTitle}</span>
                                <span className="block text-[15px] text-(--text-body) leading-relaxed">{text}</span>
                            </span>
                        </li>
                    )
                })}
            </ul>
        </header>
    )
}

// Kalender, Formular und Fragebogen. Eigenstaendig, damit es auf /termin und auf der Startseite
// laufen kann, ohne dass der Besucher die Seite wechseln muss.
export function BookingWidget({ locale = 'de' }) {
    const c = BOOKING_COPY[locale] || BOOKING_COPY.de
    const paths = BOOKING_PATHS[locale] || BOOKING_PATHS.de
    const rootRef = useRef(null)
    const [timeZone, setTimeZone] = useState('Europe/Berlin')
    const [slots, setSlots] = useState(null)
    const [loadState, setLoadState] = useState('loading') // loading | ready | error
    const [selectedDay, setSelectedDay] = useState(null)
    const [selectedSlot, setSelectedSlot] = useState(null)
    const [step, setStep] = useState(0) // 0 Datum, 1 Daten, 2 Fragen
    const [form, setForm] = useState({ name: '', email: '', website: '' })
    const [submitState, setSubmitState] = useState('idle')
    const [error, setError] = useState('')
    const [booking, setBooking] = useState(null)

    const loadSlots = useCallback(async () => {
        setLoadState('loading')
        try {
            const res = await fetch(`${API_BASE}/slots`, { cache: 'no-store' })
            if (!res.ok) throw new Error('load')
            const data = await res.json()
            const taken = new Set(data.taken || [])
            setSlots((data.slots || []).map(iso => ({ iso, taken: taken.has(iso) })))
            setLoadState('ready')
        } catch {
            setLoadState('error')
        }
    }, [])

    useEffect(() => {
        setTimeZone(userTimeZone())
        loadSlots()
    }, [loadSlots])

    const slotsByDay = useMemo(() => {
        const map = {}
        for (const slot of slots || []) {
            const key = dayKey(new Date(slot.iso), timeZone)
            ;(map[key] ||= []).push(slot)
        }
        return map
    }, [slots, timeZone])
    const hasFree = (day) => Boolean(slotsByDay[day]?.some(s => !s.taken))

    // Nach dem Laden den ersten freien Tag vorauswaehlen, damit sofort Uhrzeiten sichtbar sind.
    useEffect(() => {
        if (loadState !== 'ready') return
        const free = (day) => Boolean(slotsByDay[day]?.some(s => !s.taken))
        if (!selectedDay || !free(selectedDay)) setSelectedDay(Object.keys(slotsByDay).sort().find(free) || null)
    }, [loadState, slotsByDay, selectedDay])

    function pickSlot(iso) {
        setSelectedSlot(iso)
        setError('')
        setStep(1)
    }

    async function submit(e) {
        e.preventDefault()
        const name = form.name.trim()
        const email = form.email.trim()
        if (!name) { setError(c.form.invalidName); setSubmitState('error'); return }
        if (!email.includes('@') || !email.includes('.')) { setError(c.form.invalidEmail); setSubmitState('error'); return }
        setSubmitState('loading'); setError('')
        try {
            const res = await fetch(API_BASE, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, email, website: form.website.trim(), start: selectedSlot, language: locale, timeZone }),
            })
            const data = await res.json().catch(() => ({}))
            if (res.status === 409 && data.code === 'slot_unavailable') {
                setSelectedSlot(null)
                setStep(0)
                setError(c.form.slotGone)
                setSubmitState('idle')
                loadSlots()
                return
            }
            if (!res.ok) throw new Error(data.error || c.form.error)
            setBooking({ ...data.booking, token: data.token, email })
            setStep(2)
            setSubmitState('idle')
            // Nicht an den Seitenanfang springen: auf der Startseite steht das Widget ganz unten.
            requestAnimationFrame(() => rootRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
        } catch (err) {
            setError(err.message || c.form.error)
            setSubmitState('error')
        }
    }

    const slotDate = selectedSlot ? new Date(selectedSlot) : null

    return (
                    <div ref={rootRef} className="min-w-0 flex flex-col gap-6 scroll-mt-24">
                        {step < 2 && (
                            <section className="card p-5 sm:p-8">
                                <Steps c={c} step={step} />

                                {step === 0 && (
                                    <>
                                        {error && <p className="mb-4 text-sm text-(--danger)" role="alert">{error}</p>}
                                        {loadState === 'loading' && (
                                            <p className="flex items-center gap-2 text-(--text-muted) py-10 justify-center"><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />{c.calendar.loading}</p>
                                        )}
                                        {loadState === 'error' && (
                                            <div className="py-10 text-center">
                                                <p className="text-(--text-body)">{c.calendar.loadError}</p>
                                                <button type="button" onClick={loadSlots} className="btn-ghost btn-sm mt-3">{c.calendar.retry}</button>
                                            </div>
                                        )}
                                        {loadState === 'ready' && !Object.keys(slotsByDay).some(hasFree) && (
                                            <p className="py-10 text-center text-(--text-body)">{c.calendar.empty}</p>
                                        )}
                                        {loadState === 'ready' && Object.keys(slotsByDay).some(hasFree) && (
                                            <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,.85fr)] gap-6 md:gap-8">
                                                <Calendar c={c} slotsByDay={slotsByDay} timeZone={timeZone} selectedDay={selectedDay}
                                                    onSelectDay={(d) => { setSelectedDay(d); setError('') }} />
                                                <div className="min-w-0">
                                                    {selectedDay ? (
                                                        <>
                                                            <p className="font-semibold mb-3">{c.calendar.timesFor(formatDay(new Date(`${selectedDay}T12:00:00Z`), c, 'UTC'))}</p>
                                                            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-3 gap-2">
                                                                {(slotsByDay[selectedDay] || []).map(({ iso, taken }) => {
                                                                    const time = formatTime(new Date(iso), c, timeZone)
                                                                    return taken ? (
                                                                        // Vergebene Zeit bleibt sichtbar, ist aber nicht waehlbar.
                                                                        <button key={iso} type="button" disabled title={c.calendar.taken} aria-label={`${time}, ${c.calendar.taken}`}
                                                                            className="h-10 rounded-lg border border-(--line-soft) bg-(--bg-surface) text-(--text-faint) text-sm tabular-nums line-through cursor-not-allowed">
                                                                            {time}
                                                                        </button>
                                                                    ) : (
                                                                        <button key={iso} type="button" onClick={() => pickSlot(iso)}
                                                                            className="h-10 rounded-lg border border-(--accent-border) text-(--accent-ink) font-semibold text-sm tabular-nums hover:bg-(--accent) hover:text-white hover:border-(--accent) transition-colors">
                                                                            {time}
                                                                        </button>
                                                                    )
                                                                })}
                                                            </div>
                                                            {slotsByDay[selectedDay]?.some(s => s.taken) && (
                                                                <p className="mt-3 flex items-center gap-2 text-xs text-(--text-muted)">
                                                                    <span className="inline-block w-8 h-4 rounded border border-(--line-soft) bg-(--bg-surface) text-[9px] leading-[14px] text-center text-(--text-faint) line-through" aria-hidden="true">00</span>
                                                                    {c.calendar.takenLegend}
                                                                </p>
                                                            )}
                                                        </>
                                                    ) : <p className="text-(--text-muted)">{c.calendar.pickDay}</p>}
                                                    <p className="mt-4 text-xs text-(--text-muted)">{c.calendar.timeZone(timeZone)}</p>
                                                </div>
                                            </div>
                                        )}
                                    </>
                                )}

                                {step === 1 && slotDate && (
                                    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
                                        <div className="rounded-xl border border-(--accent-border) bg-(--accent-soft) px-4 py-3.5 flex items-start justify-between gap-3">
                                            <div>
                                                <p className="text-xs font-semibold uppercase tracking-wider text-(--accent-ink)">{c.form.selected}</p>
                                                <p className="mt-1 font-semibold">{formatDay(slotDate, c, timeZone)}</p>
                                                <p className="text-(--text-body) tabular-nums">{formatTime(slotDate, c, timeZone)}–{formatTime(new Date(slotDate.getTime() + 30 * 60000), c, timeZone)} · {timeZone}</p>
                                            </div>
                                        </div>
                                        <button type="button" onClick={() => { setStep(0); setError('') }} className="self-start inline-flex items-center gap-1.5 text-sm font-semibold text-(--accent-ink) hover:underline underline-offset-2">
                                            <ArrowLeft className="w-4 h-4" aria-hidden="true" />{c.form.change}
                                        </button>
                                        <label className="flex flex-col gap-1.5">
                                            <span className="text-sm font-medium">{c.form.name}</span>
                                            <input type="text" required autoComplete="name" maxLength={100} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder={c.form.namePh} className={INPUT} />
                                        </label>
                                        <label className="flex flex-col gap-1.5">
                                            <span className="text-sm font-medium">{c.form.email}</span>
                                            <input type="email" required autoComplete="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder={c.form.emailPh} className={INPUT} />
                                        </label>
                                        <label className="flex flex-col gap-1.5">
                                            <span className="text-sm font-medium">{c.form.website}</span>
                                            <input type="text" inputMode="url" autoComplete="url" maxLength={200} value={form.website} onChange={e => setForm(f => ({ ...f, website: e.target.value }))} placeholder={c.form.websitePh} className={INPUT} />
                                        </label>
                                        {submitState === 'error' && <p className="text-sm text-(--danger)" role="alert">{error}</p>}
                                        <button type="submit" disabled={submitState === 'loading'} className="btn-primary justify-center disabled:opacity-70">
                                            {submitState === 'loading' ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <CalendarCheck className="w-4 h-4" aria-hidden="true" />}
                                            {submitState === 'loading' ? c.form.submitting : c.form.submit}
                                        </button>
                                        <p className="text-xs text-(--text-muted) leading-relaxed">
                                            {c.form.note} <Link href={paths.privacy} className="underline underline-offset-2 hover:text-(--text-body)">{c.form.privacy}</Link>.
                                        </p>
                                    </form>
                                )}
                            </section>
                        )}

                        {step === 2 && booking && (
                            <>
                                <section className="card p-6 sm:p-8" role="status">
                                    <Steps c={c} step={2} />
                                    <div className="flex items-start gap-3">
                                        <span className="grid place-items-center w-10 h-10 rounded-full bg-(--success-soft) text-(--success) shrink-0"><MailCheck className="w-5 h-5" aria-hidden="true" /></span>
                                        <div>
                                            <h2 className="text-xl font-bold">{c.booked.title}</h2>
                                            <p className="mt-1 font-semibold">{formatDay(new Date(booking.start), c, timeZone)}, <span className="tabular-nums">{formatTime(new Date(booking.start), c, timeZone)}–{formatTime(new Date(booking.end), c, timeZone)}</span></p>
                                            <p className="mt-2 text-(--text-body) leading-relaxed">{c.booked.mail(booking.email)}</p>
                                            <p className="mt-1 text-sm text-(--text-muted)">{c.booked.spam}</p>
                                        </div>
                                    </div>
                                </section>
                                <Questionnaire token={booking.token} c={c} id={paths.anchor} />
                                <p className="text-sm text-(--text-muted)">{c.questions.later}</p>
                                <Link href={`${paths.manage}?token=${booking.token}`} className="self-start inline-flex items-center gap-1.5 text-sm font-semibold text-(--accent-ink) hover:underline underline-offset-2">
                                    {c.manage.title}<ArrowRight className="w-4 h-4" aria-hidden="true" />
                                </Link>
                            </>
                        )}
                    </div>
    )
}

const GRID = 'grid grid-cols-1 lg:grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)] gap-10 lg:gap-16 items-start'

// Abschnitt fuer die Startseite: gleiche Buchung wie /termin, direkt auf der Seite.
export function BookingSection({ locale = 'de' }) {
    const paths = BOOKING_PATHS[locale] || BOOKING_PATHS.de
    return (
        <section id={paths.sectionId} className="py-18 md:py-28 bg-(--bg-surface) border-t border-(--line-soft) scroll-mt-16" aria-labelledby="h-booking">
            <div className={`max-w-300 mx-auto px-4 sm:px-8 ${GRID}`}>
                <BookingIntro locale={locale} as="h2" headingId="h-booking" />
                <BookingWidget locale={locale} />
            </div>
        </section>
    )
}

// Eigene Seite /termin bzw. /en/book-a-call
export default function BookingClient({ locale = 'de' }) {
    return (
        <div className="min-h-screen bg-(--bg-base)">
            <Navbar locale={locale} />
            <main className={`max-w-300 mx-auto px-4 sm:px-8 pt-28 md:pt-34 pb-18 md:pb-28 ${GRID}`}>
                <BookingIntro locale={locale} as="h1" />
                <BookingWidget locale={locale} />
            </main>
            <Footer locale={locale} />
        </div>
    )
}
