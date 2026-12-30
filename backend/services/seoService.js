import Anthropic from '@anthropic-ai/sdk'
import { jsonrepair } from 'jsonrepair'
import { loadHtml, MAX_HTML_CHARS } from '../utils/html.js'
import { fetchPublic, readTextLimited } from '../utils/safeFetch.js'
import SeoKeywordInsight from '../models/seo_keyword_insight.js'
import SeoTrackedSite from '../models/seo_tracked_site.js'
import { isGoogleRedirect, resolveGoogleRedirect, originFromBreadcrumb, hostnameOf } from '../utils/googleRedirect.js'

// DataForSEO API — DATAFORSEO_LOGIN + DATAFORSEO_PASSWORD in .env.local.local setzen
const LOGIN    = process.env.DATAFORSEO_LOGIN
const PASSWORD = process.env.DATAFORSEO_PASSWORD

// DATAFORSEO_SANDBOX=true in .env.local schaltet auf sandbox.dataforseo.com um — gleiche Zugangsdaten,
// gleiches Response-Format, aber Dummy-Daten statt echter Rankings und ohne Kosten. Nur fuers
// Testen/Debuggen der SEO-Rank-Tracking-Integration gedacht, NICHT fuer GEO-Mention-Checks (dort
// braucht es echte KI-Antworten, Sandbox wuerde das Ergebnis sinnlos machen).
const DFS_HOST = process.env.DATAFORSEO_SANDBOX === 'true' ? 'sandbox.dataforseo.com' : 'api.dataforseo.com'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

function auth() {
    return Buffer.from(`${LOGIN}:${PASSWORD}`).toString('base64')
}

function isConfigured() {
    if (!LOGIN || !PASSWORD) {
        console.warn('[seoService] DATAFORSEO_LOGIN oder DATAFORSEO_PASSWORD nicht gesetzt — Stub-Modus aktiv')
        return false
    }
    return true
}

async function dfsPost(endpoint, body) {
    const res = await fetch(`https://${DFS_HOST}${endpoint}`, {
        method: 'POST',
        headers: { 'Authorization': `Basic ${auth()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    })
    return res.json()
}

// DataForSEO liefert vereinzelt einen transienten Fehler (z.B. 40101 Internal SE Server Error)
// statt echter Ergebnisse — ohne Retry wurde das bisher stumm als "Domain nicht gefunden"
// gespeichert und sah wie ein Rankingverlust aus, obwohl der Check schlicht fehlgeschlagen war.
async function dfsPostWithRetry(endpoint, body, keyword, retries = 1) {
    for (let attempt = 0; ; attempt++) {
        const data = await dfsPost(endpoint, body)
        const task = data.tasks?.[0]
        if (task?.status_code === 20000 || attempt >= retries) return data
        console.warn(`[seoService] Transienter SERP-Fehler bei "${keyword}" (Versuch ${attempt + 1}/${retries + 1}):`, task?.status_code, task?.status_message)
        await new Promise(r => setTimeout(r, 1500))
    }
}

// ─── Rank Tracking ───────────────────────────────────────────────────────────

async function fetchOrganicItems(keyword, location, language) {
    const data = await dfsPostWithRetry('/v3/serp/google/organic/live/regular', [{
        keyword,
        location_name: location,
        language_code: language,
        device: 'desktop',
        os: 'windows',
        depth: 100,
    }], keyword)

    const items = data.tasks?.[0]?.result?.[0]?.items
    if (!items) {
        console.warn(`[seoService] Keine Ergebnisse für "${keyword}" — API-Antwort:`, JSON.stringify(data).slice(0, 300))
        return null
    }
    return items.filter(i => i.type === 'organic').map(unwrapGoogleRedirect)
}

// Google liefert organische Links teils als verschluesselte goto-Redirects (domain "google.com").
// Die Domain nehmen wir aus dem Breadcrumb, damit nicht jedes der ~100 Ergebnisse per Request
// aufgeloest werden muss — die volle URL wird nur fuer den Treffer der eigenen Domain nachgeladen.
function unwrapGoogleRedirect(item) {
    if (!isGoogleRedirect(item.url)) return item
    const origin = originFromBreadcrumb(item.breadcrumb)
    // Breadcrumb ohne URL (z.B. Reddit/Instagram) — Domain unbekannt, aber auf keinen Fall google.com
    return { ...item, domain: origin ? hostnameOf(origin) : null, redirectUrl: item.url, url: origin }
}

// Live-SERP-Snapshots schwanken in der zurückgegebenen Ergebnismenge (z.B. mal 49, mal 53 organische
// Treffer) — bei Domains genau an der Grenze der erfassten Tiefe sieht das wie ein Rankingverlust aus,
// obwohl es reines Snapshot-Rauschen ist. Bei "nicht gefunden" deshalb einmal bestätigend nachprüfen,
// bevor das als echtes Ergebnis gespeichert wird.
async function checkKeywordRanking(keyword, domain, location = 'Germany', language = 'de') {
    if (!isConfigured()) return { position: null, url: null }

    const normalizedDomain = domain.replace(/^www\./, '')
    const findInItems = (organicItems) => organicItems.find(i => {
        const itemDomain = (i.domain || '').replace(/^www\./, '')
        return itemDomain === normalizedDomain || itemDomain.endsWith(`.${normalizedDomain}`)
    })

    for (let attempt = 0; attempt < 2; attempt++) {
        console.log(`[seoService] Prüfe "${keyword}" für ${domain}${attempt > 0 ? ' (Bestätigungsversuch)' : ''}`)
        const organicItems = await fetchOrganicItems(keyword, location, language)
        if (!organicItems) return { position: null, url: null }

        console.log(`[seoService] "${keyword}" — ${organicItems.length} organische Ergebnisse. Top 5 Domains:`,
            organicItems.slice(0, 5).map(i => `${i.rank_absolute}. ${i.domain}`)
        )

        const found = findInItems(organicItems)
        if (found) {
            console.log(`[seoService] "${keyword}" — Position ${found.rank_absolute} gefunden`)
            const url = found.redirectUrl ? (await resolveGoogleRedirect(found.redirectUrl)) || found.url : found.url
            return { position: found.rank_absolute, url }
        }
        console.log(`[seoService] "${keyword}" — Domain "${normalizedDomain}" nicht in Top ${organicItems.length} gefunden`)
    }
    return { position: null, url: null }
}

export async function checkSiteRankings(site, onProgress) {
    const results = []
    const total = site.keywords.length
    for (const keyword of site.keywords) {
        try {
            const ranking = await checkKeywordRanking(keyword, site.domain, site.location, site.language)
            results.push({ keyword, ...ranking })
        } catch (err) {
            console.error(`SEO check fehlgeschlagen für "${keyword}" auf ${site.domain}:`, err.message)
            results.push({ keyword, position: null, url: null })
        }
        onProgress?.(results.length, total, keyword)
        await new Promise(r => setTimeout(r, 200))
    }
    return results
}

// ─── Keyword-Ideen ───────────────────────────────────────────────────────────

export async function getKeywordIdeas(keywords, location = 'Germany', language = 'de') {
    if (!LOGIN || !PASSWORD) return { volumes: [], ideas: [] }

    const seedKeywords = keywords.slice(0, 10)

    const [volumeData, ideasData] = await Promise.all([
        dfsPost('/v3/keywords_data/google_ads/search_volume/live', [{
            keywords: keywords.slice(0, 50),
            location_name: location,
            language_code: language,
        }]),
        dfsPost('/v3/keywords_data/google_ads/keywords_for_keywords/live', [{
            keywords: seedKeywords,
            location_name: location,
            language_code: language,
            limit: 30,
        }]),
    ])

    const volumes = (volumeData.tasks?.[0]?.result || []).map(item => ({
        keyword:       item.keyword,
        searchVolume:  item.search_volume,
        competition:   item.competition,
        cpc:           item.cpc,
    }))

    const existingKws = new Set(keywords.map(k => k.toLowerCase()))
    const ideas = (ideasData.tasks?.[0]?.result || [])
        .filter(item => !existingKws.has((item.keyword || '').toLowerCase()))
        .slice(0, 20)
        .map(item => ({
            keyword:      item.keyword,
            searchVolume: item.search_volume,
            competition:  item.competition,
            cpc:          item.cpc,
        }))

    return { volumes, ideas }
}

// ─── Konkurrenten ─────────────────────────────────────────────────────────────

export async function getCompetitors(domain, location = 'Germany', language = 'de') {
    if (!LOGIN || !PASSWORD) return []

    const data = await dfsPost('/v3/dataforseo_labs/google/competitors_domain/live', [{
        target: domain,
        location_name: location,
        language_code: language,
        limit: 10,
    }])

    const task = data.tasks?.[0]
    if (task?.status_code !== 20000) {
        console.warn('[seoService] getCompetitors Fehler:', task?.status_code, task?.status_message)
        console.warn('[seoService] getCompetitors Response:', JSON.stringify(data).slice(0, 600))
        return []
    }

    return (task.result?.[0]?.items || []).map(item => ({
        domain:             item.domain,
        intersections:      item.intersections,
        competitorMetrics: {
            organicCount:   item.competitor_metrics?.organic?.count,
            organicPos1_3:  item.competitor_metrics?.organic?.pos_1_3,
            organicPos1_10: item.competitor_metrics?.organic?.pos_1_10,
        },
        ownMetrics: {
            organicCount:   item.our_metrics?.organic?.count,
            organicPos1_3:  item.our_metrics?.organic?.pos_1_3,
            organicPos1_10: item.our_metrics?.organic?.pos_1_10,
        },
    }))
}

// ─── Content Gap ─────────────────────────────────────────────────────────────

// War auf keywords_for_site aufgebaut, das kein Positions-Feld fuer die Zieldomain liefert (siehe
// getRankedKeywords) — competitorPosition war dadurch immer null. Jetzt derselbe korrekte Endpoint
// wie bei getRankedKeywords (ranked_keywords), nur auf die Konkurrenten-Domain angewendet — liefert
// zusätzlich nur Keywords, für die der Konkurrent nachweislich rankt, statt reiner Themen-Ideen.
export async function getContentGap(competitorDomain, trackedKeywords, location = 'Germany', language = 'de') {
    if (!LOGIN || !PASSWORD) return []

    const data = await dfsPost('/v3/dataforseo_labs/google/ranked_keywords/live', [{
        target:        competitorDomain,
        location_name: location,
        language_code: language,
        limit:         100,
    }])

    const task = data.tasks?.[0]
    if (task?.status_code !== 20000) {
        console.warn('[seoService] getContentGap Fehler:', task?.status_code, task?.status_message)
        console.warn('[seoService] getContentGap Response:', JSON.stringify(data).slice(0, 600))
        return []
    }

    const tracked = new Set(trackedKeywords.map(k => k.toLowerCase()))

    const items = task.result?.[0]?.items || []

    return items
        .filter(item => item.keyword_data?.keyword && !tracked.has(item.keyword_data.keyword.toLowerCase()))
        .sort((a, b) => (b.keyword_data.keyword_info?.search_volume ?? 0) - (a.keyword_data.keyword_info?.search_volume ?? 0))
        .slice(0, 30)
        .map(item => ({
            keyword:            item.keyword_data.keyword,
            searchVolume:       item.keyword_data.keyword_info?.search_volume ?? null,
            competition:        item.keyword_data.keyword_info?.competition_level ?? null,
            cpc:                item.keyword_data.keyword_info?.cpc ?? null,
            competitorPosition: item.ranked_serp_element?.serp_item?.rank_absolute ?? null,
        }))
}

// ─── Ranked Keywords (wofür ranke ich schon?) ───────────────────────────────────

// Anderer Endpoint als getContentGap: keywords_for_site liefert nur allgemeine SERP-Metadaten,
// kein Positions-Feld fuer die Zieldomain — ranked_keywords ist der korrekte DataForSEO-Labs-
// Report fuer "wofuer rankt diese Domain aktuell tatsaechlich", inkl. rank_absolute. Live gegen
// die echte API verifiziert (Antwortstruktur: keyword+Metriken stecken unter item.keyword_data,
// nicht auf oberster Ebene wie bei keywords_for_site).
export async function getRankedKeywords(domain, location = 'Germany', language = 'de') {
    if (!LOGIN || !PASSWORD) return []

    const data = await dfsPost('/v3/dataforseo_labs/google/ranked_keywords/live', [{
        target:        domain,
        location_name: location,
        language_code: language,
        limit:         200,
    }])

    const task = data.tasks?.[0]
    if (task?.status_code !== 20000) {
        console.warn('[seoService] getRankedKeywords Fehler:', task?.status_code, task?.status_message)
        console.warn('[seoService] getRankedKeywords Response:', JSON.stringify(data).slice(0, 600))
        return []
    }

    const items = task.result?.[0]?.items || []

    return items
        .filter(item => item.keyword_data?.keyword && item.ranked_serp_element?.serp_item?.rank_absolute != null)
        .map(item => ({
            keyword:      item.keyword_data.keyword,
            position:     item.ranked_serp_element.serp_item.rank_absolute,
            searchVolume: item.keyword_data.keyword_info?.search_volume ?? null,
            competition:  item.keyword_data.keyword_info?.competition_level ?? null,
            cpc:          item.keyword_data.keyword_info?.cpc ?? null,
        }))
        .sort((a, b) => a.position - b.position || (b.searchVolume ?? 0) - (a.searchVolume ?? 0))
        .slice(0, 100)
}

// ─── Backlinks ────────────────────────────────────────────────────────────────

export async function getBacklinkSummary(domain) {
    if (!LOGIN || !PASSWORD) return null

    const data = await dfsPost('/v3/backlinks/summary/live', [{
        target:             domain,
        include_subdomains: true,
    }])

    // Ohne diesen Check sah ein DataForSEO-Fehler (Rate-Limit, transienter Fehler) genauso aus wie
    // "Domain hat wirklich 0 Backlinks" — beides gab still null zurück, ohne jedes Log.
    const task = data.tasks?.[0]
    if (task?.status_code !== 20000) {
        console.warn('[seoService] getBacklinkSummary Fehler:', task?.status_code, task?.status_message)
        console.warn('[seoService] getBacklinkSummary Response:', JSON.stringify(data).slice(0, 600))
        return null
    }

    const r = task.result?.[0]
    if (!r) {
        console.warn('[seoService] getBacklinkSummary: Task erfolgreich, aber result leer für', domain)
        console.warn('[seoService] getBacklinkSummary Response:', JSON.stringify(data).slice(0, 600))
        return null
    }

    const nofollow = r.referring_pages_nofollow ?? 0
    return {
        backlinks:         r.backlinks,
        referringDomains:  r.referring_domains,
        referringIPs:      r.referring_ips,
        dofollow:          r.backlinks != null ? r.backlinks - nofollow : null,
        nofollow,
        spamScore:         r.backlinks_spam_score,
        rank:              r.rank,
        firstSeen:         r.first_seen,
    }
}

// ─── Referring Domains (wer verlinkt auf mich) ─────────────────────────────────

export async function getReferringDomains(domain, limit = 100) {
    if (!isConfigured()) return []

    const data = await dfsPost('/v3/backlinks/referring_domains/live', [{
        target:             domain,
        include_subdomains: true,
        limit,
        order_by:           ['rank,desc'],
    }])

    const task = data.tasks?.[0]
    if (task?.status_code !== 20000) {
        console.warn('[seoService] getReferringDomains Fehler:', task?.status_code, task?.status_message)
        console.warn('[seoService] getReferringDomains Response:', JSON.stringify(data).slice(0, 600))
        return []
    }

    const items = task.result?.[0]?.items || []
    return items
        .map(item => ({
            domain:         item.domain,
            rank:           item.rank ?? null,
            backlinks:      item.backlinks ?? null,
            referringPages: item.referring_pages ?? null,
            firstSeen:      item.first_seen ?? null,
            spamScore:      item.backlinks_spam_score ?? null,
        }))
        .filter(d => d.domain)
}

// ─── Backlink-Gap-Analyse ─────────────────────────────────────────────────────

// Findet Domains, die auf mehrere Konkurrenten verlinken, aber (noch) nicht auf
// die eigene Domain — konkrete Linkbuilding-Ziele statt reiner KI-Vermutung.
export async function getBacklinkGapAnalysis(domain, competitorDomains, limit = 30) {
    if (!isConfigured()) return []

    const competitors = (competitorDomains || []).filter(Boolean).slice(0, 5)
    if (!competitors.length) return []

    const targets = {}
    competitors.forEach((d, i) => { targets[String(i + 1)] = d })

    const data = await dfsPost('/v3/backlinks/domain_intersection/live', [{
        targets,
        exclude_targets:   [domain],
        intersection_mode: 'partial',
        limit,
        order_by:          ['1.rank,desc'],
    }])

    const task = data.tasks?.[0]
    if (task?.status_code !== 20000) {
        console.warn('[seoService] getBacklinkGapAnalysis Fehler:', task?.status_code, task?.status_message)
        console.warn('[seoService] getBacklinkGapAnalysis Response:', JSON.stringify(data).slice(0, 600))
        return []
    }

    const items = task.result?.[0]?.items || []

    // Jedes "target"-Feld innerhalb von domain_intersection["1"/"2"/…] enthält trotz
    // des irreführenden Namens die verlinkende (gemeinsame) Domain, nicht den Konkurrenten.
    return items
        .map(item => {
            const perTarget = item.domain_intersection || {}
            const keys = Object.keys(perTarget)
            const referringDomain = keys.length ? perTarget[keys[0]]?.target : null
            if (!referringDomain) return null

            return {
                domain:       referringDomain,
                rank:         Math.max(...keys.map(k => perTarget[k]?.rank ?? 0)),
                linksToCount: item.summary?.intersections_count ?? keys.length,
                linksTo:      keys.map(k => ({
                    competitor: targets[k],
                    backlinks:  perTarget[k]?.backlinks ?? null,
                    spamScore:  perTarget[k]?.backlinks_spam_score ?? null,
                })),
            }
        })
        .filter(Boolean)
}

// ─── AI Content & Backlink Generation ────────────────────────────────────────

function parseClaudeJSON(text) {
    const start = text.indexOf('{')
    const end   = text.lastIndexOf('}')
    if (start === -1 || end === -1) throw new Error('Kein JSON-Objekt in der Antwort gefunden')
    const extracted = text.slice(start, end + 1)
    try {
        return JSON.parse(extracted)
    } catch {
        // jsonrepair handles all common Claude JSON issues: unescaped quotes, trailing
        // commas, escaped closing quotes, single-quoted strings, etc.
        const repaired = jsonrepair(extracted)
        return JSON.parse(repaired)
    }
}

export async function generateKeywordContent(keyword, domain, language = 'de') {
    const langLabel = language === 'de' ? 'Deutsch' : 'English'
    const msg = await anthropic.messages.create({
        model: 'claude-sonnet-4-6',
        max_tokens: 1500,
        messages: [{
            role: 'user',
            content: `Du bist ein SEO-Experte. Erstelle einen Content-Plan auf ${langLabel}.

Domain: ${domain}
Keyword: "${keyword}"

Antworte NUR mit einem validen JSON-Objekt — kein Markdown, keine Erklärungen.
WICHTIG: Verwende KEINE Anführungszeichen innerhalb von String-Werten. Kein \" in Strings.
Alle Strings einzeilig (keine Zeilenumbrüche).

{"title":"...","metaDescription":"...","slug":"...","outline":[{"h2":"...","description":"..."}],"intro":"...","keyPoints":["...","..."]}

- title: keyword am Anfang, max 65 Zeichen
- metaDescription: keyword enthalten, max 155 Zeichen
- slug: nur Kleinbuchstaben und Bindestriche
- outline: 4-6 Einträge
- intro: 2-3 Sätze als einzelne Zeile
- keyPoints: 4-6 Punkte`,
        }],
    })
    return parseClaudeJSON(msg.content[0].text)
}

// ─── Automated Insight Generation ────────────────────────────────────────────

export async function generateInsightsForKeywords(site, keywords) {
    for (const keyword of keywords) {
        if (typeof keyword !== 'string' || !keyword) continue
        try {
            await SeoKeywordInsight.findOneAndUpdate(
                { siteId: site._id, keyword },
                { $setOnInsert: { userId: site.userId, status: 'pending' } },
                { upsert: true, new: false }
            )
            const [contentResult, backlinkResult] = await Promise.allSettled([
                generateKeywordContent(keyword, site.domain, site.language || 'de'),
                generateBacklinkIdeas(keyword, site.domain, site.language || 'de'),
            ])
            await SeoKeywordInsight.findOneAndUpdate(
                { siteId: site._id, keyword },
                {
                    userId:      site.userId,
                    content:     contentResult.status  === 'fulfilled' ? contentResult.value  : null,
                    backlinks:   backlinkResult.status === 'fulfilled' ? backlinkResult.value : null,
                    status:      (contentResult.status === 'fulfilled' || backlinkResult.status === 'fulfilled') ? 'done' : 'error',
                    generatedAt: new Date(),
                },
                { upsert: true }
            )
            console.log(`[seoService] Insight generiert für "${keyword}" (${site.domain})`)
        } catch (err) {
            console.error(`[seoService] Insight fehlgeschlagen für "${keyword}": ${err.message}`)
            await SeoKeywordInsight.findOneAndUpdate(
                { siteId: site._id, keyword },
                { userId: site.userId, status: 'error', generatedAt: new Date() },
                { upsert: true }
            )
        }
        await new Promise(r => setTimeout(r, 1200))
    }
}

export async function refreshStaleInsights(site) {
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    const existing = await SeoKeywordInsight.find({ siteId: site._id }).lean()
    const existingSet = new Set(existing.map(e => e.keyword))

    const staleKws  = existing
        .filter(e => e.status === 'error' || !e.generatedAt || e.generatedAt < weekAgo)
        .map(e => e.keyword)
    const missingKws = site.keywords.filter(kw => !existingSet.has(kw))

    const toGenerate = [...new Set([...staleKws, ...missingKws])]
    if (toGenerate.length) await generateInsightsForKeywords(site, toGenerate)
}

// ─── Sitemap-Based Keyword Discovery ─────────────────────────────────────────

function parseSitemapEntries(xml) {
    const entries = []
    const urlBlocks = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)]
    for (const match of urlBlocks) {
        const block = match[1]
        const locMatch    = block.match(/<loc>\s*(.*?)\s*<\/loc>/)
        const lastmodMatch = block.match(/<lastmod>\s*(.*?)\s*<\/lastmod>/)
        if (locMatch) {
            entries.push({
                loc:     locMatch[1].trim(),
                lastmod: lastmodMatch ? new Date(lastmodMatch[1].trim()) : null,
            })
        }
    }
    if (!entries.length) {
        // Fallback: sitemap without <url> wrappers
        const locs = [...xml.matchAll(/<loc>\s*(.*?)\s*<\/loc>/g)]
        for (const m of locs) entries.push({ loc: m[1].trim(), lastmod: null })
    }
    return entries
}

// Sitemaps duerfen laut Spec bis 50 MB gross sein; wir lesen nur den Anfang. Abgeschnittenes XML
// ist unkritisch, weil parseSitemapEntries per Regex nur vollstaendige <loc>-Eintraege nimmt.
const MAX_SITEMAP_BYTES = 10 * 1024 * 1024

async function fetchSitemapEntries(domain) {
    const candidates = [
        `https://${domain}/sitemap.xml`,
        `https://www.${domain}/sitemap.xml`,
        `https://${domain}/sitemap_index.xml`,
    ]
    for (const url of candidates) {
        try {
            const res = await fetchPublic(url, { timeoutMs: 12000, headers: { 'User-Agent': 'Scanora-SEO-Bot/1.0' } })
            if (!res.ok) continue
            const xml = await readTextLimited(res, MAX_SITEMAP_BYTES)
            if (!xml.includes('<urlset') && !xml.includes('<sitemapindex')) continue

            if (xml.includes('<sitemapindex')) {
                const subUrls = [...xml.matchAll(/<loc>\s*(.*?)\s*<\/loc>/g)].map(m => m[1].trim())
                const allEntries = []
                for (const subUrl of subUrls.slice(0, 5)) {
                    try {
                        // subUrl stammt aus fremdem XML — deshalb zwingend ueber fetchPublic (SSRF-Schutz)
                        const subRes = await fetchPublic(subUrl, { timeoutMs: 10000, headers: { 'User-Agent': 'Scanora-SEO-Bot/1.0' } })
                        if (!subRes.ok) continue
                        const subXml = await readTextLimited(subRes, MAX_SITEMAP_BYTES)
                        allEntries.push(...parseSitemapEntries(subXml))
                    } catch { /* ignore individual sub-sitemap errors */ }
                }
                return allEntries
            }
            return parseSitemapEntries(xml)
        } catch { /* try next candidate */ }
    }
    return []
}

async function scrapePageText(url) {
    // url stammt aus der Sitemap einer fremden Seite — deshalb fetchPublic (SSRF-Schutz)
    const res = await fetchPublic(url, {
        timeoutMs: 12000,
        headers:   { 'User-Agent': 'Scanora-SEO-Bot/1.0' },
    })
    if (!res.ok) return ''
    const html = await readTextLimited(res, MAX_HTML_CHARS)
    // Real DOM parsing instead of regex-based tag stripping — regex can't reliably
    // strip HTML (malformed/nested tags defeat single-pass replace) and previously
    // flagged as "incomplete multi-character sanitization" / "bad HTML filtering regexp".
    const $ = loadHtml(html)
    $('script, style, noscript').remove()
    const title = $('title').first().text().trim()
    const body = $('body').text().replace(/\s+/g, ' ').trim().slice(0, 3000)
    return title ? `${title}\n\n${body}` : body
}

async function extractKeywordsFromContent(text, domain, language = 'de') {
    const langLabel = language === 'de' ? 'Deutsch' : 'English'
    const msg = await anthropic.messages.create({
        model:      'claude-haiku-4-5-20251001',
        max_tokens: 300,
        messages: [{
            role:    'user',
            content: `Du bist ein SEO-Experte. Extrahiere 5-8 relevante SEO-Keywords aus diesem Seiteninhalt auf ${langLabel}.

Domain: ${domain}
Inhalt: ${text.slice(0, 2000)}

Antworte NUR mit einem JSON-Array — kein Markdown, keine Erklärungen.
Beispiel: ["keyword eins","keyword zwei"]
Regeln: 2-4 Wörter pro Keyword, Kleinschreibung, echte Suchbegriffe.`,
        }],
    })
    const raw = msg.content[0].text.trim()
    const start = raw.indexOf('[')
    const end   = raw.lastIndexOf(']')
    if (start === -1 || end === -1) return []
    try {
        const parsed = JSON.parse(raw.slice(start, end + 1))
        return Array.isArray(parsed) ? parsed.filter(k => typeof k === 'string' && k.trim()) : []
    } catch {
        return []
    }
}

function calculateTrend(monthlySearches) {
    if (!Array.isArray(monthlySearches) || monthlySearches.length < 6) return 'neutral'
    const sorted = [...monthlySearches].sort((a, b) =>
        a.year !== b.year ? a.year - b.year : a.month - b.month
    )
    const avg = (arr) => arr.reduce((s, m) => s + (m.search_volume ?? 0), 0) / arr.length
    const recent = avg(sorted.slice(-3))
    const older  = avg(sorted.slice(-6, -3))
    if (older === 0) return 'neutral'
    const change = (recent - older) / older
    if (change > 0.1)  return 'rising'
    if (change < -0.1) return 'falling'
    return 'neutral'
}

export async function discoverKeywordsFromNewContent(site, maxNewKeywords = 20) {
    const entries = await fetchSitemapEntries(site.domain)
    if (!entries.length) return { discovered: [], newUrls: [] }

    const knownUrls = new Set(site.sitemapKnownUrls || [])
    const allLocs   = entries.map(e => e.loc)

    // First run: seed knownUrls without processing (avoid flooding with all pages)
    if (!knownUrls.size) {
        await SeoTrackedSite.updateOne(
            { _id: site._id },
            { sitemapKnownUrls: allLocs.slice(0, 500), sitemapLastChecked: new Date() }
        )
        return { discovered: [], newUrls: [] }
    }

    const newEntries = entries.filter(e => !knownUrls.has(e.loc))
    if (!newEntries.length) {
        await SeoTrackedSite.updateOne({ _id: site._id }, { sitemapLastChecked: new Date() })
        return { discovered: [], newUrls: [] }
    }

    const existingKws    = new Set(site.keywords.map(k => k.toLowerCase()))
    const candidateKwSet = new Set()

    for (const entry of newEntries.slice(0, 10)) {
        try {
            const text = await scrapePageText(entry.loc)
            if (!text || text.length < 100) continue
            const kws = await extractKeywordsFromContent(text, site.domain, site.language || 'de')
            kws.forEach(k => candidateKwSet.add(k.toLowerCase().trim()))
            await new Promise(r => setTimeout(r, 500))
        } catch (err) {
            console.warn(`[seo] Sitemap-Scraping fehlgeschlagen für ${entry.loc}:`, err.message)
        }
    }

    const newKws = [...candidateKwSet]
        .filter(k => !existingKws.has(k))
        .slice(0, maxNewKeywords)

    // Save new known URLs regardless of whether we found keywords
    const updatedKnown = [...new Set([...knownUrls, ...newEntries.map(e => e.loc)])].slice(-500)
    await SeoTrackedSite.updateOne(
        { _id: site._id },
        { sitemapKnownUrls: updatedKnown, sitemapLastChecked: new Date() }
    )

    if (!newKws.length) return { discovered: [], newUrls: newEntries.map(e => e.loc) }

    // Enrich with DataForSEO data
    let enriched = newKws.map(k => ({ keyword: k, searchVolume: null, competition: null, cpc: null, trend: 'neutral' }))
    if (isConfigured()) {
        try {
            const volumeData = await dfsPost('/v3/keywords_data/google_ads/search_volume/live', [{
                keywords:      newKws.slice(0, 50),
                location_name: site.location || 'Germany',
                language_code: site.language  || 'de',
            }])
            const dataMap = {}
            for (const item of volumeData.tasks?.[0]?.result || []) {
                dataMap[(item.keyword || '').toLowerCase()] = item
            }
            enriched = newKws.map(k => {
                const d = dataMap[k] || {}
                return {
                    keyword:      k,
                    searchVolume: d.search_volume    ?? null,
                    competition:  d.competition_level ?? (d.competition != null ? formatCompetitionLevel(d.competition) : null),
                    cpc:          d.cpc              ?? null,
                    trend:        calculateTrend(d.monthly_searches),
                }
            })
        } catch (err) {
            console.warn('[seo] DataForSEO Volumen-Daten fehlgeschlagen:', err.message)
        }
    }

    // Add keywords to site
    await SeoTrackedSite.updateOne(
        { _id: site._id },
        { $addToSet: { keywords: { $each: newKws } } }
    )

    // Generate insights in background
    generateInsightsForKeywords({ ...site, keywords: [...site.keywords, ...newKws] }, newKws)
        .catch(err => console.error('[seo] Sitemap-Discovery Insights fehlgeschlagen:', err.message))

    return { discovered: enriched, newUrls: newEntries.map(e => e.loc) }
}

function formatCompetitionLevel(value) {
    if (value < 0.33) return 'LOW'
    if (value < 0.67) return 'MEDIUM'
    return 'HIGH'
}

export async function generateBacklinkIdeas(keyword, domain, language = 'de') {
    const langLabel = language === 'de' ? 'Deutsch' : 'English'
    const msg = await anthropic.messages.create({
        model: 'claude-sonnet-4-6',
        max_tokens: 1000,
        messages: [{
            role: 'user',
            content: `Du bist ein SEO-Backlink-Stratege. Erstelle Backlink-Möglichkeiten auf ${langLabel}.

Domain: ${domain}
Keyword: "${keyword}"

Antworte NUR mit einem validen JSON-Objekt — kein Markdown, keine Erklärungen.
WICHTIG: Verwende KEINE Anführungszeichen innerhalb von String-Werten. Kein \" in Strings.
Alle Strings einzeilig (keine Zeilenumbrüche).

{"strategies":[{"type":"...","description":"...","difficulty":"low"}],"targetSites":[{"type":"...","example":"...","why":"..."}],"linkbaitIdeas":["...","..."]}

- strategies: 3-5 Einträge, difficulty ist "low", "medium" oder "high"
- targetSites: 4-6 Einträge
- linkbaitIdeas: 3-4 Einträge`,
        }],
    })
    return parseClaudeJSON(msg.content[0].text)
}