import { z } from 'zod'
import { fetchPublic } from '../../utils/safeFetch.js'
import { resolveAuditTarget } from '../target.js'
import { reserveCrawlerCheck } from '../limits.js'
import { parseRobots, crawlerAccess } from '../../utils/robots.js'
import { McpToolError, toToolError } from '../errors.js'

const AI_CRAWLERS = [
    { name: 'GPTBot', operator: 'OpenAI', purpose: 'training' },
    { name: 'OAI-SearchBot', operator: 'OpenAI', purpose: 'search' },
    { name: 'ChatGPT-User', operator: 'OpenAI', purpose: 'user request' },
    { name: 'ClaudeBot', operator: 'Anthropic', purpose: 'training' },
    { name: 'Claude-SearchBot', operator: 'Anthropic', purpose: 'search' },
    { name: 'Claude-User', operator: 'Anthropic', purpose: 'user request' },
    { name: 'PerplexityBot', operator: 'Perplexity', purpose: 'search' },
    { name: 'Perplexity-User', operator: 'Perplexity', purpose: 'user request' },
    { name: 'Google-Extended', operator: 'Google', purpose: 'Gemini' },
    { name: 'Applebot-Extended', operator: 'Apple', purpose: 'Apple Intelligence' },
    { name: 'meta-externalagent', operator: 'Meta', purpose: 'training' },
    { name: 'Amazonbot', operator: 'Amazon', purpose: 'Alexa, training' },
    { name: 'CCBot', operator: 'Common Crawl', purpose: 'open dataset' },
    { name: 'Bytespider', operator: 'ByteDance', purpose: 'training' },
]

const MAX_BYTES = 512 * 1024

async function readLimited(res) {
    const reader = res.body?.getReader()
    if (!reader) return ''
    const chunks = []
    let size = 0
    while (size < MAX_BYTES) {
        const { done, value } = await reader.read()
        if (done) break
        chunks.push(value)
        size += value.length
    }
    await reader.cancel().catch(() => {})
    return Buffer.concat(chunks).subarray(0, MAX_BYTES).toString('utf8')
}

async function fetchText(url) {
    try {
        const res = await fetchPublic(url, { timeoutMs: 5000, headers: { 'User-Agent': 'ScanoraBot/1.0 (+https://www.scanora.ai)' } })
        const text = res.ok ? await readLimited(res) : (await res.body?.cancel().catch(() => {}), '')
        return { status: res.status, text, contentType: res.headers.get('content-type') || '' }
    } catch {
        return { status: 0, text: '', contentType: '' }
    }
}

// Viele SPAs liefern fuer jeden Pfad 200 + die index.html aus — das ist keine llms.txt.
const isRealTextFile = (r) => r.status === 200 && !/html/i.test(r.contentType) && !/^\s*</.test(r.text) && r.text.trim().length > 0

export function registerCheckAiCrawlerAccess(server) {
    server.registerTool('check_ai_crawler_access', {
        title: 'Check AI crawler access',
        description: 'Checks robots.txt and llms.txt of a website and reports which AI crawlers (GPTBot, ClaudeBot, PerplexityBot, Google-Extended and others) are allowed or blocked. Fast, under 5 seconds. Use for a quick check before or instead of a full audit.',
        inputSchema: {
            url: z.string().max(2048).describe('Domain or URL of the website, e.g. example.de'),
        },
        outputSchema: {
            url: z.string(),
            robots_txt: z.enum(['found', 'not_found', 'unavailable']),
            crawlers: z.array(z.object({
                name: z.string(),
                operator: z.string(),
                purpose: z.string(),
                status: z.enum(['allowed', 'partial', 'blocked']),
                rule_source: z.enum(['specific', 'wildcard', 'none']),
            })),
            blocked: z.array(z.string()),
            sitemaps_in_robots: z.number(),
            llms_txt: z.object({ found: z.boolean(), size_bytes: z.number().optional() }),
            llms_full_txt: z.object({ found: z.boolean() }),
        },
        annotations: { title: 'Check AI crawler access', readOnlyHint: true, idempotentHint: true, openWorldHint: true },
    }, async ({ url }, extra) => {
        try {
            const target = await resolveAuditTarget(url)
            await reserveCrawlerCheck({ sessionId: extra?.sessionId })

            const origin = target.url.replace(/\/$/, '')
            const [robots, llms, llmsFull] = await Promise.all([
                fetchText(`${origin}/robots.txt`),
                fetchText(`${origin}/llms.txt`),
                fetchText(`${origin}/llms-full.txt`),
            ])
            if (robots.status === 0 && llms.status === 0 && llmsFull.status === 0) throw new McpToolError('site_unreachable')

            // RFC 9309: robots.txt nicht erreichbar (5xx) heisst "alles gesperrt", 4xx heisst "alles erlaubt"
            const robotsState = robots.status === 200 ? 'found' : robots.status >= 500 || robots.status === 0 ? 'unavailable' : 'not_found'
            const parsed = parseRobots(robotsState === 'found' && !/^\s*</.test(robots.text) ? robots.text : '')
            const crawlers = AI_CRAWLERS.map(c => ({
                ...c,
                ...(robotsState === 'unavailable' ? { status: 'blocked', rule_source: 'none' } : crawlerAccess(parsed, c.name)),
            }))

            const result = {
                url: target.url,
                robots_txt: robotsState,
                crawlers,
                blocked: crawlers.filter(c => c.status === 'blocked').map(c => c.name),
                sitemaps_in_robots: parsed.sitemaps.length,
                llms_txt: isRealTextFile(llms) ? { found: true, size_bytes: Buffer.byteLength(llms.text) } : { found: false },
                llms_full_txt: { found: isRealTextFile(llmsFull) },
            }

            const lines = [
                `AI crawler access for ${result.url}`,
                `robots.txt: ${result.robots_txt}${robotsState === 'unavailable' ? ' (server error, crawlers treat the site as fully blocked)' : ''}`,
                ...crawlers.map(c => `- ${c.name} (${c.operator}, ${c.purpose}): ${c.status}${c.rule_source === 'wildcard' ? ' via User-agent: *' : ''}`),
                `llms.txt: ${result.llms_txt.found ? 'found' : 'not found'}, llms-full.txt: ${result.llms_full_txt.found ? 'found' : 'not found'}`,
            ]
            return { structuredContent: result, content: [{ type: 'text', text: lines.join('\n') }] }
        } catch (err) {
            return toToolError(err, 'site_unreachable')
        }
    })
}
