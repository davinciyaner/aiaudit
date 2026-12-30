// Google liefert SERP-Links seit Ende 2026 teils als verschluesselte Redirects
// (https://google.com/goto?url=<token>). DataForSEO reicht die unveraendert durch und meldet dann
// domain "google.com" — fuer organische Treffer wie fuer AI-Overview-Quellen. Der Token selbst ist
// nicht dekodierbar, aber www.google.com/goto antwortet mit einem 302 auf die echte Ziel-URL.

const GOTO_RE = /^https?:\/\/(www\.)?google\.[a-z.]+\/goto\?/i

export function isGoogleRedirect(url) {
    return GOTO_RE.test(url || '')
}

// Loest einen goto-Link per Redirect-Header auf, ohne dem Ziel selbst zu folgen.
// Gibt null zurueck, wenn Google nicht wie erwartet mit einem Location-Header antwortet.
export async function resolveGoogleRedirect(url, timeoutMs = 5000) {
    if (!isGoogleRedirect(url)) return url
    // google.com/goto antwortet nur mit 301 auf www.google.com — direkt dorthin spart einen Hop
    let current = url.replace(/^https?:\/\/(www\.)?google\./i, 'https://www.google.')
    try {
        for (let hop = 0; hop < 3; hop++) {
            const res = await fetch(current, {
                redirect: 'manual',
                headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
                signal: AbortSignal.timeout(timeoutMs),
            })
            const location = res.headers.get('location')
            if (!location) return null
            const next = new URL(location, current).toString()
            if (!isGoogleRedirect(next)) return next
            current = next
        }
    } catch (err) {
        console.warn('[googleRedirect] Aufloesen fehlgeschlagen:', err.message)
    }
    return null
}

export function hostnameOf(url) {
    try { return new URL(url).hostname } catch { return null }
}

// Fallback ohne Netzwerk: organische Treffer haben im Breadcrumb noch den Origin
// ("https://www.heise.de › ... › Claude"). Bei Reddit/Instagram steht dort nur Text.
export function originFromBreadcrumb(breadcrumb) {
    const first = (breadcrumb || '').split('›')[0].trim()
    try { return new URL(first).origin } catch { return null }
}
