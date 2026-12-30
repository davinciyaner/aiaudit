'use client'
import { useState } from 'react'
import { Check, Loader2, MessageSquareText, Pencil } from 'lucide-react'
import { API_BASE } from './copy'

const TEXTAREA = 'w-full min-h-24 px-3.5 py-2.5 rounded-[10px] border border-(--line) bg-(--bg-base) text-(--text-white) placeholder:text-(--text-muted) outline-none focus:border-(--accent) focus:ring-2 focus:ring-(--accent-ring) transition-colors resize-y leading-relaxed'

function OptionChip({ type = 'checkbox', name, checked, onChange, children }) {
    return (
        <label className={`flex items-start gap-2.5 px-3.5 py-2.5 rounded-[10px] border cursor-pointer transition-colors text-[15px] leading-snug ${checked ? 'border-(--accent) bg-(--accent-soft) text-(--text-white)' : 'border-(--line) text-(--text-body) hover:border-(--accent-border)'}`}>
            <input type={type} name={name} checked={checked} onChange={onChange} className="mt-0.5 w-4 h-4 accent-(--accent) shrink-0" />
            <span>{children}</span>
        </label>
    )
}

function Legend({ children, hint }) {
    return (
        <legend className="font-semibold mb-2.5 leading-snug">
            {children}
            {hint && <span className="ml-2 text-xs font-normal text-(--text-muted)">{hint}</span>}
        </legend>
    )
}

const EMPTY = { topics: [], learn: '', expectations: [], expectationsNote: '', successCriteria: '', timeline: null }

// Fragebogen nach der Buchung. Wird direkt nach der Buchung und auf der Verwalten-Seite genutzt.
export default function Questionnaire({ token, c, initial, onSaved, id }) {
    const q = c.questions
    const [values, setValues] = useState({ ...EMPTY, ...(initial || {}) })
    const [status, setStatus] = useState(initial ? 'done' : 'idle') // idle | loading | done | error
    const [error, setError] = useState('')
    const [wasSubmitted, setWasSubmitted] = useState(Boolean(initial))

    const set = (key, value) => setValues(v => ({ ...v, [key]: value }))
    const toggle = (key, option) => setValues(v => ({
        ...v,
        [key]: v[key].includes(option) ? v[key].filter(o => o !== option) : [...v[key], option],
    }))

    async function submit(e) {
        e.preventDefault()
        if (!values.topics.length || !values.expectations.length) {
            setError(q.incomplete); setStatus('error'); return
        }
        setStatus('loading'); setError('')
        try {
            const res = await fetch(`${API_BASE}/${token}/questionnaire`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(values),
            })
            const data = await res.json().catch(() => ({}))
            if (!res.ok) throw new Error(data.error || q.error)
            setWasSubmitted(true)
            setStatus('done')
            onSaved?.(data.booking)
        } catch (err) {
            setError(err.message || q.error)
            setStatus('error')
        }
    }

    if (status === 'done') {
        return (
            <section id={id} className="card p-6 sm:p-8 scroll-mt-28" role="status">
                <div className="flex items-start gap-3">
                    <span className="mt-0.5 grid place-items-center w-8 h-8 rounded-full bg-(--success-soft) text-(--success) shrink-0"><Check className="w-4 h-4" aria-hidden="true" /></span>
                    <div>
                        <h2 className="text-lg font-bold">{q.doneTitle}</h2>
                        <p className="mt-1 text-(--text-body) leading-relaxed">{q.done}</p>
                        <button type="button" onClick={() => setStatus('idle')} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-(--accent-ink) hover:underline underline-offset-2">
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />{q.edit}
                        </button>
                    </div>
                </div>
            </section>
        )
    }

    return (
        <form id={id} onSubmit={submit} noValidate className="card p-6 sm:p-8 flex flex-col gap-7 scroll-mt-28">
            <header className="flex items-start gap-3">
                <span className="mt-0.5 grid place-items-center w-8 h-8 rounded-full bg-(--accent-soft) text-(--accent-ink) shrink-0"><MessageSquareText className="w-4 h-4" aria-hidden="true" /></span>
                <div>
                    <h2 className="text-xl font-bold">{q.title}</h2>
                    <p className="mt-1 text-(--text-body) leading-relaxed">{q.lead}</p>
                </div>
            </header>

            <fieldset>
                <Legend hint={q.topicsHint}>{q.topics}</Legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {Object.entries(q.topicOptions).map(([key, label]) => (
                        <OptionChip key={key} checked={values.topics.includes(key)} onChange={() => toggle('topics', key)}>{label}</OptionChip>
                    ))}
                </div>
            </fieldset>

            <label className="flex flex-col gap-2">
                <span className="font-semibold leading-snug">{q.learn} <span className="text-xs font-normal text-(--text-muted)">{q.optional}</span></span>
                <textarea value={values.learn} onChange={e => set('learn', e.target.value)} maxLength={2000} placeholder={q.learnPh} className={TEXTAREA} />
            </label>

            <fieldset className="flex flex-col gap-3">
                <Legend hint={q.topicsHint}>{q.expectations}</Legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {Object.entries(q.expectationOptions).map(([key, label]) => (
                        <OptionChip key={key} checked={values.expectations.includes(key)} onChange={() => toggle('expectations', key)}>{label}</OptionChip>
                    ))}
                </div>
                <label className="flex flex-col gap-2 mt-1">
                    <span className="text-sm text-(--text-body)">{q.expectationsNote}</span>
                    <textarea value={values.expectationsNote} onChange={e => set('expectationsNote', e.target.value)} maxLength={2000} placeholder={q.expectationsNotePh} className={TEXTAREA} />
                </label>
            </fieldset>

            <label className="flex flex-col gap-2">
                <span className="font-semibold leading-snug">{q.success} <span className="text-xs font-normal text-(--text-muted)">{q.optional}</span></span>
                <textarea value={values.successCriteria} onChange={e => set('successCriteria', e.target.value)} maxLength={2000} placeholder={q.successPh} className={TEXTAREA} />
            </label>

            <fieldset>
                <Legend>{q.timeline} <span className="text-xs font-normal text-(--text-muted)">{q.optional}</span></Legend>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {Object.entries(q.timelineOptions).map(([key, label]) => (
                        <OptionChip key={key} type="radio" name="timeline" checked={values.timeline === key} onChange={() => set('timeline', key)}>{label}</OptionChip>
                    ))}
                </div>
            </fieldset>

            {status === 'error' && <p className="text-sm text-(--danger)" role="alert">{error}</p>}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <button type="submit" disabled={status === 'loading'} className="btn-primary justify-center disabled:opacity-70">
                    {status === 'loading' && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                    {status === 'loading' ? q.submitting : (wasSubmitted ? q.update : q.submit)}
                </button>
            </div>
        </form>
    )
}
