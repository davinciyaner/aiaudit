// Minimaler robots.txt-Parser nach RFC 9309: Gruppen aus User-agent-Zeilen, Gruppenwahl ueber den
// Produkt-Token (sonst "*"), laengste passende Regel gewinnt, bei Gleichstand gewinnt Allow.

export function parseRobots(text) {
    const groups = []
    const sitemaps = []
    let current = null
    let lastWasAgent = false

    for (const rawLine of String(text).split(/\r?\n/)) {
        const line = rawLine.replace(/#.*$/, '').trim()
        const match = line.match(/^([a-z-]+)\s*:\s*(.*)$/i)
        if (!match) continue
        const field = match[1].toLowerCase()
        const value = match[2].trim()

        if (field === 'user-agent') {
            if (!lastWasAgent) {
                current = { agents: [], rules: [] }
                groups.push(current)
            }
            current.agents.push(value.toLowerCase())
            lastWasAgent = true
            continue
        }
        lastWasAgent = false
        if (field === 'sitemap') sitemaps.push(value)
        else if ((field === 'allow' || field === 'disallow') && current) {
            current.rules.push({ allow: field === 'allow', pattern: value })
        }
    }
    return { groups, sitemaps }
}

function patternMatches(pattern, path) {
    const anchored = pattern.endsWith('$')
    const body = anchored ? pattern.slice(0, -1) : pattern
    const regex = body.split('*').map(part => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')
    return new RegExp(`^${regex}${anchored ? '$' : ''}`).test(path)
}

function rulesFor(parsed, agent) {
    const token = agent.toLowerCase()
    const specific = parsed.groups.filter(g => g.agents.includes(token))
    if (specific.length) return { source: 'specific', rules: specific.flatMap(g => g.rules) }
    const wildcard = parsed.groups.filter(g => g.agents.includes('*'))
    if (wildcard.length) return { source: 'wildcard', rules: wildcard.flatMap(g => g.rules) }
    return { source: 'none', rules: [] }
}

export function isAllowed(rules, path) {
    let best = null
    for (const rule of rules) {
        if (rule.pattern === '' || !patternMatches(rule.pattern, path)) continue
        if (!best || rule.pattern.length > best.pattern.length || (rule.pattern.length === best.pattern.length && rule.allow)) {
            best = rule
        }
    }
    return best ? best.allow : true
}

// "blocked": Startseite gesperrt. "partial": Startseite erlaubt, aber einzelne Pfade gesperrt.
export function crawlerAccess(parsed, agent) {
    const { source, rules } = rulesFor(parsed, agent)
    if (!isAllowed(rules, '/')) return { status: 'blocked', rule_source: source }
    const hasDisallow = rules.some(r => !r.allow && r.pattern !== '')
    return { status: hasDisallow ? 'partial' : 'allowed', rule_source: source }
}
