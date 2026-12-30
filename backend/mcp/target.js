import dns from 'dns'
import net from 'net'
import { isPrivateOrReservedIp } from '../utils/safeFetch.js'
import { NON_AUDITABLE_DOMAINS } from '../routes/audit_router.js'
import { McpToolError } from './errors.js'

// Nutzer (und Claude) geben URLs in allen Formen an: "example.de", "https://www.example.de/kontakt",
// "example.de/?utm_source=x". Anders als das Web-Formular (DOMAIN_ONLY) lehnt der Connector Pfade
// nicht ab, sondern normalisiert auf die Startseite — Ziel ist immer die ganze Website.
export async function resolveAuditTarget(input) {
    const raw = String(input || '').trim()
    if (!raw || raw.length > 2048) throw new McpToolError('invalid_url')

    let parsed
    try {
        parsed = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`)
    } catch {
        throw new McpToolError('invalid_url')
    }

    if (!['http:', 'https:'].includes(parsed.protocol)) throw new McpToolError('invalid_url')
    // Zugangsdaten in der URL und Nicht-Standard-Ports: kein legitimer Website-Audit, aber ein
    // bequemer Weg, den Crawler als Port-Scanner zu missbrauchen.
    if (parsed.username || parsed.password || parsed.port) throw new McpToolError('invalid_url')

    const hostname = parsed.hostname.toLowerCase().replace(/\.$/, '')
    if (net.isIP(hostname.replace(/^\[|\]$/g, ''))) {
        throw new McpToolError('invalid_url', 'IP addresses cannot be audited. Provide a domain like example.de.')
    }
    if (!hostname.includes('.') || hostname === 'localhost' || hostname.endsWith('.localhost')) {
        throw new McpToolError('invalid_url')
    }

    const domain = hostname.replace(/^www\./, '')
    if (NON_AUDITABLE_DOMAINS.has(domain) || [...NON_AUDITABLE_DOMAINS].some(d => domain.endsWith(`.${d}`))) {
        throw new McpToolError('invalid_url', 'Payment provider domains cannot be audited.')
    }

    let addresses
    try {
        addresses = await dns.promises.lookup(hostname, { all: true })
    } catch {
        throw new McpToolError('site_unreachable', 'Website did not respond (DNS error). Check the domain or try again later.')
    }
    if (!addresses.length) throw new McpToolError('site_unreachable', 'Website did not respond (DNS error). Check the domain or try again later.')
    if (addresses.some(a => isPrivateOrReservedIp(a.address))) throw new McpToolError('private_address')

    return { url: `${parsed.protocol}//${hostname}/`, domain }
}
