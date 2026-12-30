import http from 'http'
import net from 'net'
import { isPrivateOrReservedIp, safeLookup } from './safeFetch.js'

// Lokaler Forward-Proxy fuer den Audit-Browser: Chromium schickt JEDE Anfrage hierueber
// (Navigation, Redirect-Ziele, iframes, Bilder, fetch/XHR der Seite). Verbindungen gehen nur zu
// oeffentlichen IPs. page.route() allein reicht nicht — Playwright ruft den Route-Handler fuer
// Redirect-Ziele nicht erneut auf, ein 302 auf eine interne Adresse wurde also befolgt.
//
// DNS laeuft ueber safeLookup als lookup-Hook der Verbindung selbst: geprueft wird genau die
// Aufloesung, mit der verbunden wird (kein DNS-Rebinding), und Node bekommt ALLE Adressen, damit
// autoSelectFamily (Happy Eyeballs) bei kaputtem IPv6 auf IPv4 ausweicht — wie Chromium direkt.
// Mit nur der ersten Adresse hingen Seiten mit unerreichbarem AAAA-Record bis zum Timeout.

const CONNECT_TIMEOUT_MS = 10000
const IDLE_TIMEOUT_MS = 30000

const isBlockedError = (err) => err?.code === 'EBLOCKEDPRIVATE'

// IP-Literale ruft Node ohne lookup-Hook auf — die muessen wir selbst pruefen
function isBlockedLiteral(hostname) {
    const host = hostname.replace(/^\[|\]$/g, '')
    return net.isIP(host) !== 0 && isPrivateOrReservedIp(host)
}

function connectOptions(hostname, port) {
    return {
        host: hostname.replace(/^\[|\]$/g, ''),
        port,
        lookup: safeLookup,
        autoSelectFamily: true,
    }
}

function handleConnect(req, clientSocket, head) {
    const [hostname, portStr] = req.url.split(/:(?=\d+$)/)
    const port = parseInt(portStr || '443', 10)
    if (isBlockedLiteral(hostname)) {
        clientSocket.end('HTTP/1.1 403 Forbidden\r\n\r\n')
        return
    }

    let established = false
    const upstream = net.connect(connectOptions(hostname, port))
    const connectTimer = setTimeout(() => upstream.destroy(new Error('connect timeout')), CONNECT_TIMEOUT_MS)
    upstream.once('connect', () => {
        clearTimeout(connectTimer)
        established = true
        upstream.setTimeout(IDLE_TIMEOUT_MS, () => upstream.destroy())
        clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n')
        if (head?.length) upstream.write(head)
        upstream.pipe(clientSocket)
        clientSocket.pipe(upstream)
    })
    upstream.on('error', (err) => {
        clearTimeout(connectTimer)
        // Vor dem Tunnel-Aufbau: Statuszeile an Chromium; danach ist der Tunnel einfach weg
        if (established) clientSocket.destroy()
        else clientSocket.end(isBlockedError(err) ? 'HTTP/1.1 403 Forbidden\r\n\r\n' : 'HTTP/1.1 502 Bad Gateway\r\n\r\n')
    })
    clientSocket.on('error', () => upstream.destroy())
}

function handleHttp(req, res) {
    let target
    try {
        target = new URL(req.url)
    } catch {
        res.writeHead(400).end()
        return
    }
    if (target.protocol !== 'http:') {
        res.writeHead(400).end()
        return
    }
    if (isBlockedLiteral(target.hostname)) {
        res.writeHead(403).end()
        return
    }
    const headers = { ...req.headers, host: target.host }
    delete headers['proxy-connection']
    delete headers['proxy-authorization']

    const upstream = http.request({
        ...connectOptions(target.hostname, target.port || 80),
        method: req.method,
        path: target.pathname + target.search,
        headers,
        timeout: IDLE_TIMEOUT_MS,
        agent: false,
    }, upRes => {
        res.writeHead(upRes.statusCode, upRes.headers)
        upRes.pipe(res)
    })
    upstream.on('timeout', () => upstream.destroy())
    upstream.on('error', (err) => {
        if (!res.headersSent) res.writeHead(isBlockedError(err) ? 403 : 502)
        res.end()
    })
    req.pipe(upstream)
}

let proxyPromise = null

// Startet den Proxy einmal pro Prozess (nur auf Loopback) und gibt die Proxy-URL zurueck.
export function getPublicOnlyProxy() {
    if (!proxyPromise) {
        proxyPromise = new Promise((resolve, reject) => {
            const server = http.createServer(handleHttp)
            server.on('connect', handleConnect)
            server.on('clientError', (_err, socket) => socket.destroy())
            server.once('error', err => {
                proxyPromise = null
                reject(err)
            })
            server.listen(0, '127.0.0.1', () => {
                server.unref()
                resolve(`http://127.0.0.1:${server.address().port}`)
            })
        })
    }
    return proxyPromise
}
