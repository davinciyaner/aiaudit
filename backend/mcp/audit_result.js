import Report from '../models/report_model.js'
import McpAudit from '../models/mcp_audit.js'

const TOP_ISSUES = 5
const IMPACT_RANK = { high: 0, medium: 1, low: 2 }
const AREA_RANK = { geo: 0, seo: 1, performance: 2 }

const impactFromPoints = (points) => points >= 8 ? 'high' : points >= 5 ? 'medium' : 'low'
const snake = (key) => key.replace(/[A-Z]/g, c => `_${c.toLowerCase()}`)

// performance.js liefert Issue-Texte nur auf Deutsch und ohne Keys — fuer den Connector bauen wir
// die Performance-Issues deshalb direkt aus den Messwerten. "Nicht gemessen" ist ein Messfehler,
// kein Problem der Website, und taucht hier bewusst nicht auf.
const PERF_TEXT = {
    de: {
        ttfb: (v) => [`Server antwortet langsam (TTFB ${v} ms, Ziel < 600 ms)`, 'Server-Antwortzeit optimieren, Caching oder CDN einsetzen.'],
        fcp: (v) => [`Erster Inhalt erscheint spaet (FCP ${v} ms, Ziel < 1800 ms)`, 'Kritisches CSS inline einbinden, render-blockierende Ressourcen entfernen.'],
        lcp: (v) => [`Hauptinhalt laedt langsam (LCP ${v} ms, Ziel < 2500 ms)`, 'Groesstes Element im sichtbaren Bereich priorisiert laden, z. B. Preload fuer das Hero-Bild.'],
        cls: (v) => [`Layout springt beim Laden (CLS ${v}, Ziel < 0.1)`, 'Feste Breiten/Hoehen fuer Bilder und Embeds setzen, Web-Fonts ohne Layout-Sprung laden.'],
        pageSize: (v) => [`Startseite ist sehr gross (${v} MB)`, 'Bilder als WebP/AVIF ausliefern, JavaScript und CSS minifizieren.'],
    },
    en: {
        ttfb: (v) => [`Slow server response (TTFB ${v} ms, target < 600 ms)`, 'Optimize server response time, use caching or a CDN.'],
        fcp: (v) => [`First content appears late (FCP ${v} ms, target < 1800 ms)`, 'Inline critical CSS and remove render-blocking resources.'],
        lcp: (v) => [`Main content loads slowly (LCP ${v} ms, target < 2500 ms)`, 'Load the largest above-the-fold element with priority, e.g. preload the hero image.'],
        cls: (v) => [`Layout shifts while loading (CLS ${v}, target < 0.1)`, 'Set fixed width/height for images and embeds, load web fonts without layout shifts.'],
        pageSize: (v) => [`Home page is very large (${v} MB)`, 'Serve images as WebP/AVIF, minify JavaScript and CSS.'],
    },
}

function performanceIssues(performance, url, language) {
    const m = performance?.metrics || {}
    const T = PERF_TEXT[language]
    const issues = []
    const add = (key, impact, value) => {
        const [title, fix] = T[key](value)
        issues.push({ id: `performance_${snake(key)}`, impact, area: 'performance', title, fix, pages_affected: 1, example_urls: [url] })
    }
    if (m.lcp != null && m.lcp > 2500) add('lcp', m.lcp > 4000 ? 'high' : 'medium', m.lcp)
    if (m.cls != null && m.cls > 0.1) add('cls', m.cls > 0.25 ? 'high' : 'medium', m.cls)
    if (m.ttfb != null && m.ttfb > 600) add('ttfb', 'medium', m.ttfb)
    if (m.fcp != null && m.fcp > 1800) add('fcp', 'medium', m.fcp)
    if (m.totalSize != null && m.totalSize > 3000) add('pageSize', 'low', (m.totalSize / 1024).toFixed(1))
    return issues
}

function collectIssues(auditData, language) {
    const geoIssues = (auditData.geo?.issueDetails || []).map(d => ({
        id: `geo_${snake(d.key)}`,
        key: d.key,
        impact: impactFromPoints(d.points),
        area: 'geo',
        title: d.issue,
        fix: d.suggestion,
        pages_affected: 1,
        example_urls: [auditData.url],
    }))

    // geo.js und seo.js pruefen einige Dinge doppelt (JSON-LD, lang, Canonical, ...). Statt das
    // gleiche Problem zweimal zu melden, behalten wir den GEO-Eintrag mit der SEO-Seitenzahl.
    const geoByKey = new Map(geoIssues.map(i => [i.key, i]))
    const seoIssues = []
    for (const d of auditData.seo?.issueDetails || []) {
        const pages = d.pagesAffected || 1
        const urls = d.exampleUrls || [auditData.url]
        const duplicate = geoByKey.get(d.key)
        if (duplicate) {
            duplicate.pages_affected = Math.max(duplicate.pages_affected, pages)
            duplicate.example_urls = urls
            continue
        }
        seoIssues.push({
            id: `seo_${snake(d.key)}`,
            impact: impactFromPoints(d.points),
            area: 'seo',
            title: d.issue,
            fix: d.suggestion,
            pages_affected: pages,
            example_urls: urls,
        })
    }

    return [...geoIssues.map(({ key, ...rest }) => rest), ...seoIssues, ...performanceIssues(auditData.performance, auditData.url, language)]
        .sort((a, b) =>
            IMPACT_RANK[a.impact] - IMPACT_RANK[b.impact] ||
            AREA_RANK[a.area] - AREA_RANK[b.area] ||
            b.pages_affected - a.pages_affected
        )
}

// Durchschnittlicher GEO-Score aller bisherigen Audits als Einordnung ("genau im Durchschnitt").
// Aendert sich langsam, deshalb im Speicher gecacht statt bei jedem Aufruf aggregiert.
let benchmarkCache = { value: null, at: 0 }
const BENCHMARK_TTL_MS = 6 * 60 * 60 * 1000

async function getBenchmark() {
    if (benchmarkCache.value && Date.now() - benchmarkCache.at < BENCHMARK_TTL_MS) return benchmarkCache.value
    try {
        const [web, mcp] = await Promise.all([
            Report.aggregate([
                { $match: { 'auditData.geo.score': { $type: 'number' } } },
                { $group: { _id: null, sum: { $sum: '$auditData.geo.score' }, count: { $sum: 1 } } },
            ]),
            McpAudit.aggregate([
                { $match: { 'result.scores.geo': { $type: 'number' } } },
                { $group: { _id: null, sum: { $sum: '$result.scores.geo' }, count: { $sum: 1 } } },
            ]),
        ])
        const sum = (web[0]?.sum || 0) + (mcp[0]?.sum || 0)
        const count = (web[0]?.count || 0) + (mcp[0]?.count || 0)
        // Unter 30 Audits ist ein Durchschnitt eher Rauschen als Einordnung
        const value = count >= 30 ? { avg_geo_score: Math.round(sum / count), based_on_audits: count } : null
        benchmarkCache = { value, at: Date.now() }
        return value
    } catch (err) {
        console.error('[mcp] Benchmark fehlgeschlagen:', err.message)
        return null
    }
}

// Vollstaendiges, gespeichertes Ergebnis (inkl. aller Issues mit Fix-Text) — Grundlage fuer
// get_audit_issue_details. An Claude geht nur die kompakte Sicht aus toToolResponse().
export async function buildStoredResult(auditId, auditData, language) {
    const issues = collectIssues(auditData, language)
    const geoChecks = auditData.geo?.checks || {}
    return {
        audit_id: auditId,
        url: auditData.url,
        checked_at: auditData.timestamp,
        pages_checked: auditData.pagesAnalyzed,
        // runAudit liefert immer alle vier Scores (ohne SEO-Ergebnis scheitert schon overallScore)
        scores: {
            geo: auditData.geo.score,
            seo: auditData.seo.score,
            performance: auditData.performance.score,
            overall: auditData.overallScore,
        },
        benchmark: await getBenchmark(),
        ai_access: {
            llms_txt: !!geoChecks.hasLlmsTxt,
            sitemap: !!geoChecks.hasSitemap,
            blocked_ai_crawlers: geoChecks.blockedCrawlers || [],
        },
        issues,
    }
}

export function toToolResponse(stored, { cached = false } = {}) {
    const reportBase = process.env.MCP_REPORT_BASE_URL
    const compact = {
        audit_id: stored.audit_id,
        url: stored.url,
        checked_at: stored.checked_at,
        cached,
        pages_checked: stored.pages_checked,
        scores: stored.scores,
        ...(stored.benchmark ? { benchmark: stored.benchmark } : {}),
        ai_access: stored.ai_access,
        issues_total: stored.issues.length,
        top_issues: stored.issues.slice(0, TOP_ISSUES).map(({ id, impact, area, title, pages_affected }) => ({ id, impact, area, title, pages_affected })),
        // Erst setzen, wenn die Report-Seite auf scanora.ai existiert — ein toter Link waere schlimmer als keiner
        ...(reportBase ? {
            report_url: `${reportBase.replace(/\/$/, '')}/${stored.audit_id}`,
            report_contents: 'Full issue list, weekly tracking on 5 AI platforms, competitor comparison, PDF export',
        } : {}),
    }

    const s = compact.scores
    const lines = [
        `Audit ${compact.audit_id} for ${compact.url} (${compact.pages_checked} pages${cached ? ', cached result' : ''})`,
        `Scores: GEO ${s.geo}, SEO ${s.seo}, Performance ${s.performance}, Overall ${s.overall}`,
        ...(compact.benchmark ? [`Average GEO score across ${compact.benchmark.based_on_audits} audits: ${compact.benchmark.avg_geo_score}`] : []),
        `Top issues (${compact.top_issues.length} of ${compact.issues_total}):`,
        ...compact.top_issues.map(i => `- [${i.impact}] ${i.area}: ${i.title} (${i.pages_affected} page${i.pages_affected === 1 ? '' : 's'}, id ${i.id})`),
        ...(compact.report_url ? [`Full report: ${compact.report_url}`] : []),
    ]

    return {
        structuredContent: compact,
        content: [{ type: 'text', text: lines.join('\n') }],
    }
}
