import McpUsageCounter from '../models/mcp_usage_counter.js'
import { McpToolError } from './errors.js'

const envInt = (name, fallback) => {
    const n = parseInt(process.env[name] || '', 10)
    return Number.isFinite(n) && n >= 0 ? n : fallback
}

// Ohne Login kommen alle Anfragen ueber Claudes Infrastruktur — ein Limit pro IP wuerde alle
// Claude-Nutzer gleichzeitig treffen. Deshalb drei Ebenen: Session, Domain, globales Tagesbudget.
const LIMITS = {
    auditsPerSession: envInt('MCP_AUDITS_PER_SESSION', 5),
    auditsPerDomainPerDay: envInt('MCP_AUDITS_PER_DOMAIN_PER_DAY', 3),
    auditsPerDay: envInt('MCP_AUDITS_PER_DAY', 2000),
    crawlerChecksPerSession: envInt('MCP_CRAWLER_CHECKS_PER_SESSION', 30),
    crawlerChecksPerDay: envInt('MCP_CRAWLER_CHECKS_PER_DAY', 10000),
    maxConcurrentAudits: envInt('MCP_MAX_CONCURRENT_AUDITS', 2),
}

const DAY_MS = 24 * 60 * 60 * 1000
const today = () => new Date().toISOString().slice(0, 10)

async function increment(key, ttlMs) {
    const doc = await McpUsageCounter.findOneAndUpdate(
        { key },
        { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(Date.now() + ttlMs) } },
        { upsert: true, returnDocument: 'after' }
    )
    return doc.count
}

async function decrement(key) {
    await McpUsageCounter.updateOne({ key }, { $inc: { count: -1 } }).catch(() => {})
}

// Zaehlt alle Limits atomar hoch. Reisst eines, werden die bereits erhoehten Zaehler
// zurueckgesetzt — sonst wuerde ein Session-Limit-Treffer Kontingent im Tagesbudget verbrauchen.
async function consume(entries, message) {
    const done = []
    for (const { key, max, ttlMs } of entries) {
        const count = await increment(key, ttlMs)
        done.push(key)
        if (count > max) {
            await Promise.all(done.map(decrement))
            throw new McpToolError('rate_limited', message)
        }
    }
    return () => Promise.all(done.map(decrement))
}

// Gibt eine Funktion zurueck, die die Reservierung wieder freigibt (z.B. wenn der Audit an
// einer nicht erreichbaren Website scheitert — das soll kein Kontingent kosten).
export function reserveAudit({ sessionId, domain }) {
    return consume([
        { key: `audit:session:${sessionId || 'none'}`, max: LIMITS.auditsPerSession, ttlMs: DAY_MS },
        { key: `audit:domain:${domain}:${today()}`, max: LIMITS.auditsPerDomainPerDay, ttlMs: 2 * DAY_MS },
        { key: `audit:global:${today()}`, max: LIMITS.auditsPerDay, ttlMs: 2 * DAY_MS },
    ])
}

export function reserveCrawlerCheck({ sessionId }) {
    return consume([
        { key: `crawler:session:${sessionId || 'none'}`, max: LIMITS.crawlerChecksPerSession, ttlMs: DAY_MS },
        { key: `crawler:global:${today()}`, max: LIMITS.crawlerChecksPerDay, ttlMs: 2 * DAY_MS },
    ], 'Crawler check limit reached for this session or day. Try again later.')
}

// Jeder Audit startet einen eigenen Chromium. Ohne Obergrenze koennten parallele Connector-
// Aufrufe den Server-Speicher sprengen und damit auch die Web-App lahmlegen.
let runningAudits = 0

export async function withAuditSlot(fn) {
    if (runningAudits >= LIMITS.maxConcurrentAudits) throw new McpToolError('busy')
    runningAudits++
    try {
        return await fn()
    } finally {
        runningAudits--
    }
}
