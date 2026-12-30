import { randomBytes } from 'crypto'
import { z } from 'zod'
import { runAudit } from '../../controllers/runner.js'
import McpAudit from '../../models/mcp_audit.js'
import { resolveAuditTarget } from '../target.js'
import { reserveAudit, withAuditSlot } from '../limits.js'
import { buildStoredResult, toToolResponse } from '../audit_result.js'
import { McpToolError, toToolError } from '../errors.js'

const CACHE_MS = 24 * 60 * 60 * 1000
// MCP-Clients brechen Tool-Aufrufe typischerweise nach ~60s ab (MCP Inspector: 60s). Crawl-Phase
// deshalb auf 30s begrenzen; Analyse und Speichern brauchen danach meist nur wenige Sekunden.
const CRAWL_BUDGET_MS = 30 * 1000
const PROGRESS_INTERVAL_MS = 5 * 1000

// Sendet regelmaessig notifications/progress, falls der Client ein progressToken mitschickt.
// Clients mit "Timeout bei Fortschritt zuruecksetzen" (z.B. MCP Inspector) brechen dann nicht ab.
function startProgress(extra) {
    const progressToken = extra?._meta?.progressToken
    if (progressToken === undefined || !extra.sendNotification) return () => {}
    let progress = 0
    const timer = setInterval(() => {
        progress += 1
        extra.sendNotification({
            method: 'notifications/progress',
            params: { progressToken, progress, message: 'Crawling and analyzing website' },
        }).catch(() => {})
    }, PROGRESS_INTERVAL_MS)
    return () => clearInterval(timer)
}
const BLOCKED_STATUSES = new Set([401, 403, 429])

const ALPHABET = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const newAuditId = () => 'aud_' + Array.from(randomBytes(10), b => ALPHABET[b % ALPHABET.length]).join('')

// runAudit wirft "Audit fehlgeschlagen: <Playwright-Fehler>" — fuer den Nutzer in Fehlercodes
// uebersetzen, die sagen, was er tun kann.
function classifyAuditError(err) {
    const msg = String(err?.message || '')
    if (msg.includes('ERR_BLOCKED_BY_CLIENT')) return new McpToolError('private_address')
    if (/ERR_NAME_NOT_RESOLVED|ERR_CONNECTION_REFUSED|ERR_CONNECTION_RESET|ERR_CONNECTION_TIMED_OUT|ERR_ADDRESS_UNREACHABLE|ERR_CERT_|ERR_SSL_|Timeout/i.test(msg)) {
        return new McpToolError('site_unreachable')
    }
    return err
}

const issueShape = z.object({
    id: z.string(),
    impact: z.enum(['high', 'medium', 'low']),
    area: z.enum(['geo', 'seo', 'performance']),
    title: z.string(),
    pages_affected: z.number(),
})

const outputSchema = {
    audit_id: z.string(),
    url: z.string(),
    checked_at: z.string(),
    cached: z.boolean(),
    pages_checked: z.number(),
    scores: z.object({
        geo: z.number(),
        seo: z.number(),
        performance: z.number(),
        overall: z.number(),
    }),
    benchmark: z.object({ avg_geo_score: z.number(), based_on_audits: z.number() }).optional(),
    ai_access: z.object({
        llms_txt: z.boolean(),
        sitemap: z.boolean(),
        blocked_ai_crawlers: z.array(z.string()),
    }),
    issues_total: z.number(),
    top_issues: z.array(issueShape),
    report_url: z.string().optional(),
    report_contents: z.string().optional(),
}

export function registerRunSiteAudit(server) {
    server.registerTool('run_site_audit', {
        title: 'Run website audit (GEO, SEO, performance)',
        description: 'Audits a public website for AI visibility (GEO), SEO and performance. Crawls up to 25 pages and returns three scores from 0 to 100 plus the most impactful issues, sorted by impact. Use when the user wants to know whether AI assistants or search engines can find, understand and cite their website. Takes 20 to 60 seconds.',
        inputSchema: {
            url: z.string().max(2048).describe('Domain or URL of the website, e.g. example.de'),
            max_pages: z.number().int().min(1).max(25).default(10).describe('Maximum number of pages to crawl'),
            language: z.enum(['de', 'en']).default('en').describe('Language of issue titles'),
        },
        outputSchema,
        annotations: { title: 'Run website audit', readOnlyHint: true, idempotentHint: true, openWorldHint: true },
    }, async ({ url, max_pages, language }, extra) => {
        try {
            const target = await resolveAuditTarget(url)

            // Gecachtes Ergebnis kostet kein Kontingent und schuetzt fremde Websites davor,
            // dass jemand den Crawler wiederholt auf sie ansetzt.
            const cached = await McpAudit.findOne({
                domain: target.domain,
                language,
                createdAt: { $gte: new Date(Date.now() - CACHE_MS) },
            }).sort({ createdAt: -1 }).lean()
            if (cached) return toToolResponse(cached.result, { cached: true })

            const release = await reserveAudit({ sessionId: extra?.sessionId, domain: target.domain })
            let auditData
            const stopProgress = startProgress(extra)
            try {
                auditData = await withAuditSlot(() => runAudit(target.url, language, {
                    maxPages: max_pages,
                    crawlBudgetMs: CRAWL_BUDGET_MS,
                    screenshots: false,
                }))
            } catch (err) {
                // Nicht erreichbare Website oder voller Server: kein verbrauchtes Kontingent
                await release()
                throw classifyAuditError(err)
            } finally {
                stopProgress()
            }

            if (BLOCKED_STATUSES.has(auditData.status) && auditData.pagesAnalyzed <= 1) {
                await release()
                throw new McpToolError('site_blocks_crawler')
            }

            const auditId = newAuditId()
            const stored = await buildStoredResult(auditId, auditData, language)
            await McpAudit.create({ auditId, domain: target.domain, url: target.url, language, result: stored })
            return toToolResponse(stored)
        } catch (err) {
            return toToolError(err)
        }
    })
}
