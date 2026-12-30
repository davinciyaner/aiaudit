'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { CalendarPlus, CheckCircle2, Loader2, Video, XCircle } from 'lucide-react'
import Navbar from '../Navbar'
import Footer from '../Footer'
import Questionnaire from './Questionnaire'
import { API_BASE, BOOKING_COPY, BOOKING_PATHS, formatDay, formatTime, userTimeZone } from './copy'

function StatusBadge({ c, booking }) {
    const key = booking.status === 'cancelled' ? 'cancelled' : booking.isPast ? 'past' : 'booked'
    const styles = {
        booked: 'bg-(--success-soft) text-(--success) border-(--success-border)',
        cancelled: 'bg-(--danger-soft) text-(--danger) border-(--danger-border)',
        past: 'bg-(--bg-surface) text-(--text-muted) border-(--line)',
    }
    return <span className={`inline-flex items-center px-2.5 py-1 rounded-full border text-xs font-semibold ${styles[key]}`}>{c.manage.status[key]}</span>
}

function RebookButton({ c, paths }) {
    return (
        <Link href={paths.book} className="btn-primary self-start">
            <CalendarPlus className="w-4 h-4" aria-hidden="true" />{c.manage.rebook}
        </Link>
    )
}

export default function ManageBookingClient({ locale = 'de' }) {
    const c = BOOKING_COPY[locale] || BOOKING_COPY.de
    const m = c.manage
    const paths = BOOKING_PATHS[locale] || BOOKING_PATHS.de
    const token = useSearchParams().get('token')
    const [timeZone, setTimeZone] = useState('Europe/Berlin')
    const [state, setState] = useState('loading') // loading | ready | notfound | error
    const [booking, setBooking] = useState(null)
    const [cancelState, setCancelState] = useState('idle') // idle | loading | done | error

    useEffect(() => {
        setTimeZone(userTimeZone())
        if (!token) { setState('notfound'); return }
        fetch(`${API_BASE}/${encodeURIComponent(token)}`, { cache: 'no-store' })
            .then(async res => {
                if (res.status === 404) { setState('notfound'); return }
                if (!res.ok) throw new Error('load')
                const data = await res.json()
                setBooking(data.booking)
                setState('ready')
            })
            .catch(() => setState('error'))
    }, [token])

    // Der Link aus der Mail zeigt auf #fragen bzw. #questions; der Inhalt existiert erst nach dem Laden.
    useEffect(() => {
        if (state !== 'ready' || typeof window === 'undefined') return
        const hash = window.location.hash.slice(1)
        if (hash) requestAnimationFrame(() => document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
    }, [state])

    async function cancel() {
        setCancelState('loading')
        try {
            const res = await fetch(`${API_BASE}/${encodeURIComponent(token)}/cancel`, { method: 'POST' })
            const data = await res.json().catch(() => ({}))
            if (!res.ok) throw new Error(data.error || m.cancelError)
            setBooking(data.booking)
            setCancelState('done')
        } catch {
            setCancelState('error')
        }
    }

    const start = booking ? new Date(booking.start) : null
    const end = booking ? new Date(booking.end) : null
    const isActive = booking?.status === 'booked' && !booking.isPast

    return (
        <div className="min-h-screen bg-(--bg-base)">
            <Navbar locale={locale} />
            <main className="max-w-180 mx-auto px-4 sm:px-8 pt-28 md:pt-34 pb-18 md:pb-28 flex flex-col gap-6">
                {state === 'loading' && (
                    <p className="flex items-center justify-center gap-2 text-(--text-muted) py-20"><Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />{m.loading}</p>
                )}

                {(state === 'notfound' || state === 'error') && (
                    <section className="card p-8 text-center flex flex-col items-center gap-3">
                        <XCircle className="w-10 h-10 text-(--danger)" aria-hidden="true" />
                        <h1 className="text-2xl font-bold">{m.notFound}</h1>
                        <p className="text-(--text-body) leading-relaxed max-w-[48ch]">{m.notFoundDesc}</p>
                        <div className="mt-2"><RebookButton c={c} paths={paths} /></div>
                    </section>
                )}

                {state === 'ready' && booking && (
                    <>
                        {cancelState === 'done' ? (
                            <section className="card p-6 sm:p-8 flex flex-col gap-4" role="status">
                                <div className="flex items-start gap-3">
                                    <CheckCircle2 className="w-8 h-8 text-(--success) shrink-0" aria-hidden="true" />
                                    <div>
                                        <h1 className="text-2xl font-bold">{m.cancelledTitle}</h1>
                                        <p className="mt-1 text-(--text-body) line-through tabular-nums">{formatDay(start, c, timeZone)}, {formatTime(start, c, timeZone)}–{formatTime(end, c, timeZone)}</p>
                                        <p className="mt-2 text-(--text-body)">{m.cancelledDesc}</p>
                                    </div>
                                </div>
                                <RebookButton c={c} paths={paths} />
                            </section>
                        ) : (
                            <section className="card p-6 sm:p-8">
                                <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                                    <h1 className="text-2xl font-bold">{m.title}</h1>
                                    <StatusBadge c={c} booking={booking} />
                                </div>
                                <dl className={`grid grid-cols-[90px_1fr] gap-x-4 gap-y-2.5 ${booking.status === 'cancelled' ? 'text-(--text-muted)' : ''}`}>
                                    <dt className="text-sm text-(--text-muted)">{m.date}</dt>
                                    <dd className="font-semibold">{formatDay(start, c, timeZone)}</dd>
                                    <dt className="text-sm text-(--text-muted)">{m.time}</dt>
                                    <dd className="font-semibold tabular-nums">{formatTime(start, c, timeZone)}–{formatTime(end, c, timeZone)} <span className="text-sm font-normal text-(--text-muted)">({timeZone})</span></dd>
                                    <dt className="text-sm text-(--text-muted)">{m.where}</dt>
                                    <dd>
                                        {isActive && booking.meetingUrl ? (
                                            <a href={booking.meetingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-(--accent-ink) hover:underline underline-offset-2">
                                                <Video className="w-4 h-4" aria-hidden="true" />{m.join}
                                            </a>
                                        ) : <span className="font-semibold">{isActive ? m.linkLater : m.video}</span>}
                                    </dd>
                                </dl>
                                {booking.status === 'cancelled' && (
                                    <div className="mt-6 flex flex-col gap-3">
                                        <p className="text-(--text-body)">{m.alreadyCancelled}</p>
                                        <RebookButton c={c} paths={paths} />
                                    </div>
                                )}
                                {booking.status === 'booked' && booking.isPast && (
                                    <div className="mt-6 flex flex-col gap-3">
                                        <p className="text-(--text-body)">{m.pastDesc}</p>
                                        <RebookButton c={c} paths={paths} />
                                    </div>
                                )}
                            </section>
                        )}

                        {isActive && cancelState !== 'done' && (
                            <>
                                <Questionnaire token={token} c={c} id={paths.anchor}
                                    initial={booking.questionnaireSubmitted ? booking.questionnaire : null}
                                    onSaved={(b) => setBooking(b)} />

                                <section className="card p-6 sm:p-8 flex flex-col gap-3">
                                    <h2 className="text-lg font-bold">{m.cancelTitle}</h2>
                                    <p className="text-(--text-body) leading-relaxed">{m.cancelLead}</p>
                                    {cancelState === 'error' && <p className="text-sm text-(--danger)" role="alert">{m.cancelError}</p>}
                                    <button type="button" onClick={cancel} disabled={cancelState === 'loading'}
                                        className="self-start inline-flex items-center gap-2 h-11 px-5 rounded-[10px] border border-(--danger-border) text-(--danger) font-semibold hover:bg-(--danger-soft) transition-colors disabled:opacity-70">
                                        {cancelState === 'loading' ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <XCircle className="w-4 h-4" aria-hidden="true" />}
                                        {cancelState === 'loading' ? m.cancelling : m.cancel}
                                    </button>
                                </section>
                            </>
                        )}
                    </>
                )}
            </main>
            <Footer locale={locale} />
        </div>
    )
}
