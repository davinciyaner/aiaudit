import dns from 'dns'
import net from 'net'
import https from 'https'
import { Agent, fetch as undiciFetch } from 'undici'

export function isPrivateOrReservedIp(ip) {
    if (net.isIP(ip) === 4) {
        const [a, b] = ip.split('.').map(Number)
        if (a === 10) return true
        if (a === 127) return true
        if (a === 0) return true
        if (a === 169 && b === 254) return true
        if (a === 172 && b >= 16 && b <= 31) return true
        if (a === 192 && b === 168) return true
        if (a === 100 && b >= 64 && b <= 127) return true
        if (a >= 224) return true
        return false
    }
    if (net.isIP(ip) === 6) {
        const lower = ip.toLowerCase()
        if (lower === '::1' || lower === '::') return true
        if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) return true
        if (lower.startsWith('fc') || lower.startsWith('fd')) return true
        const v4Mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
        if (v4Mapped) return isPrivateOrReservedIp(v4Mapped[1])
        // Der WHATWG-URL-Parser normalisiert [::ffff:127.0.0.1] zu [::ffff:7f00:1] — ohne diese
        // Variante rutscht eine IPv4-mapped Loopback-Adresse als "oeffentlich" durch.
        const v4MappedHex = lower.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/)
        if (v4MappedHex) {
            const hi = parseInt(v4MappedHex[1], 16)
            const lo = parseInt(v4MappedHex[2], 16)
            return isPrivateOrReservedIp(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`)
        }
        return false
    }
    return true
}

export async function assertPublicHttpsUrl(url) {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:') throw new Error('Nur https erlaubt')
    if (parsed.hostname.toLowerCase() === 'localhost') throw new Error('Interne Adressen sind nicht erlaubt')

    const addresses = await dns.promises.lookup(parsed.hostname, { all: true })
    if (!addresses.length) throw new Error('Domain konnte nicht aufgelöst werden')
    if (addresses.some(a => isPrivateOrReservedIp(a.address))) {
        throw new Error('Interne/private Adressen sind nicht erlaubt')
    }
    return parsed
}

export function safeLookup(hostname, options, callback) {
    dns.lookup(hostname, { all: true }, (err, addresses) => {
        if (err) return callback(err)
        const unsafe = addresses.find(a => isPrivateOrReservedIp(a.address))
        if (unsafe) return callback(Object.assign(new Error(`Interne/private Adresse blockiert: ${unsafe.address}`), { code: 'EBLOCKEDPRIVATE' }))
        if (options?.all) return callback(null, addresses)
        callback(null, addresses[0].address, addresses[0].family)
    })
}

const MAX_RESPONSE_BYTES = 2 * 1024 * 1024

export function fetchSafely(url, { headers = {}, timeoutMs = 10000, maxRedirects = 3 } = {}) {
    return new Promise((resolve, reject) => {
        function makeRequest(currentUrl, redirectsLeft) {
            let parsed
            try {
                parsed = new URL(currentUrl)
            } catch {
                return reject(new Error('Ungültige URL'))
            }
            if (parsed.protocol !== 'https:') return reject(new Error('Nur https erlaubt'))
            if (parsed.hostname.toLowerCase() === 'localhost') return reject(new Error('Interne Adressen sind nicht erlaubt'))

            const req = https.get(currentUrl, { headers, lookup: safeLookup, timeout: timeoutMs }, (response) => {
                const status = response.statusCode
                if ([301, 302, 303, 307, 308].includes(status)) {
                    response.resume() // Body verwerfen, wird bei Redirect nicht gebraucht
                    if (redirectsLeft <= 0) return reject(new Error('Zu viele Weiterleitungen'))
                    const location = response.headers.location
                    if (!location) return reject(new Error('Weiterleitung ohne Ziel-URL'))
                    return makeRequest(new URL(location, currentUrl).toString(), redirectsLeft - 1)
                }

                let body = ''
                let bytes = 0
                let tooLarge = false
                response.setEncoding('utf8')
                response.on('data', (chunk) => {
                    bytes += Buffer.byteLength(chunk, 'utf8')
                    if (bytes > MAX_RESPONSE_BYTES) {
                        tooLarge = true
                        response.destroy()
                        return
                    }
                    body += chunk
                })
                response.on('end', () => {
                    if (tooLarge) return reject(new Error('Antwort zu groß (>2MB)'))
                    resolve({ ok: status >= 200 && status < 300, status, text: async () => body })
                })
                response.on('error', reject)
            })
            req.on('timeout', () => req.destroy(new Error('Zeitüberschreitung beim Abruf')))
            req.on('error', reject)
        }
        makeRequest(url, maxRedirects)
    })
}

// Cloud-Metadata-Hostnamen, die nicht zwingend auf eine private IP aufloesen muessen
const METADATA_HOSTS = new Set([
    'metadata.google.internal',
    'metadata.goog',
    'instance-data',
    'instance-data.ec2.internal',
])

function stripBrackets(hostname) {
    return hostname.replace(/^\[|\]$/g, '').toLowerCase()
}

// Statische Pruefung ohne DNS: IP-Literale, localhost, Metadata-Hosts. Noetig, weil Node bei
// IP-Literalen den lookup-Hook gar nicht aufruft — safeLookup allein schuetzt dort nicht.
function isBlockedHostLiteral(hostname) {
    const host = stripBrackets(hostname)
    if (host === 'localhost' || host.endsWith('.localhost') || METADATA_HOSTS.has(host)) return true
    if (net.isIP(host)) return isPrivateOrReservedIp(host)
    return false
}

// Prueft, ob ein Hostname ausschliesslich auf oeffentliche Adressen aufloest. Fuer Playwright,
// wo wir den DNS-Lookup des Browsers nicht abfangen koennen. `cache` (Map) pro Audit mitgeben,
// damit nicht jede Subresource einen eigenen Lookup ausloest.
export async function isPublicHostname(hostname, cache) {
    const host = stripBrackets(hostname)
    if (cache?.has(host)) return cache.get(host)

    let isPublic
    if (isBlockedHostLiteral(host)) {
        isPublic = false
    } else if (net.isIP(host)) {
        isPublic = true
    } else {
        try {
            const addresses = await dns.promises.lookup(host, { all: true })
            isPublic = addresses.length > 0 && !addresses.some(a => isPrivateOrReservedIp(a.address))
        } catch {
            isPublic = false
        }
    }
    cache?.set(host, isPublic)
    return isPublic
}

// Der lookup-Hook greift beim tatsaechlichen Verbindungsaufbau — damit ist auch DNS-Rebinding
// (erst oeffentliche, dann interne IP) abgedeckt, nicht nur die erste Aufloesung.
const publicOnlyAgent = new Agent({ connect: { lookup: safeLookup } })

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308])

// fetch()-Ersatz fuer URLs, die aus fremden Websites stammen (robots.txt, llms.txt, Bild-URLs
// aus JSON-LD). Folgt Redirects manuell, damit jedes Ziel einzeln geprueft wird.
export async function fetchPublic(url, { method = 'GET', timeoutMs = 5000, maxRedirects = 5, headers = {} } = {}) {
    const signal = AbortSignal.timeout(timeoutMs)
    let currentUrl = url
    let currentMethod = method

    for (let hop = 0; hop <= maxRedirects; hop++) {
        const parsed = new URL(currentUrl)
        if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Nur http/https erlaubt')
        if (isBlockedHostLiteral(parsed.hostname)) throw new Error('Interne Adressen sind nicht erlaubt')

        const res = await undiciFetch(parsed.href, {
            method: currentMethod,
            headers,
            redirect: 'manual',
            dispatcher: publicOnlyAgent,
            signal,
        })
        if (!REDIRECT_STATUSES.has(res.status)) return res

        const location = res.headers.get('location')
        await res.body?.cancel().catch(() => {})
        if (!location) return res
        currentUrl = new URL(location, parsed.href).href
        if (res.status === 303) currentMethod = 'GET'
    }
    throw new Error('Zu viele Weiterleitungen')
}

// Liest den Body einer fetch-Response hoechstens bis maxBytes und schneidet danach ab, statt
// abzubrechen — so bekommen auch sehr grosse Seiten ein Scan-Ergebnis, ohne dass eine riesige
// Antwort komplett im Speicher landet.
export async function readTextLimited(res, maxBytes = MAX_RESPONSE_BYTES) {
    if (!res.body) return ''
    const reader = res.body.getReader()
    const chunks = []
    let bytes = 0
    try {
        while (bytes < maxBytes) {
            const { done, value } = await reader.read()
            if (done) break
            const room = maxBytes - bytes
            chunks.push(value.byteLength > room ? value.subarray(0, room) : value)
            bytes += Math.min(value.byteLength, room)
        }
    } finally {
        await reader.cancel().catch(() => {})
    }
    return new TextDecoder().decode(Buffer.concat(chunks))
}
