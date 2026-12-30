import express, { Router } from 'express'
import cors from 'cors'
import { randomUUID } from 'crypto'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js'
import { registerRunSiteAudit } from './tools/run_site_audit.js'
import { registerCheckAiCrawlerAccess } from './tools/check_ai_crawler_access.js'

const SESSION_IDLE_MS = 60 * 60 * 1000

function buildServer() {
    const server = new McpServer({ name: 'scanora', title: 'Scanora', version: '1.0.0' })
    registerRunSiteAudit(server)
    registerCheckAiCrawlerAccess(server)
    return server
}

// Sessions liegen im Speicher (eine Backend-Instanz). Die Mcp-Session-Id ist die Grundlage fuer
// das Pro-Session-Limit; die Zaehler selbst liegen in Mongo und ueberstehen einen Neustart.
const sessions = new Map()

setInterval(() => {
    const cutoff = Date.now() - SESSION_IDLE_MS
    for (const [id, session] of sessions) {
        if (session.lastSeen < cutoff) {
            sessions.delete(id)
            session.transport.close().catch(() => {})
        }
    }
}, 10 * 60 * 1000).unref()

const router = Router()

// Eigene CORS-Regeln statt der globalen (nur scanora.ai): Claude ruft serverseitig ohne Origin auf,
// Browser-Clients wie der MCP Inspector brauchen aber Zugriff auf den Mcp-Session-Id-Header.
// Keine Cookies/Credentials im Spiel, deshalb ist "*" hier unkritisch.
router.use(cors({
    origin: '*',
    exposedHeaders: ['Mcp-Session-Id'],
    allowedHeaders: ['Content-Type', 'Mcp-Session-Id', 'Mcp-Protocol-Version', 'Last-Event-ID', 'Authorization'],
}))
router.use(express.json({ limit: '256kb' }))

// MCP_DEBUG=1: eine Zeile pro Request (Methode, Tool, Session, Status, Dauer) — zeigt, ob ein
// Aufruf ueberhaupt ankommt und wann die Antwort rausgeht. Ohne Tool-Argumente (keine Inhalte loggen).
if (process.env.MCP_DEBUG === '1') {
    router.use((req, res, next) => {
        const started = Date.now()
        const method = req.body?.method || req.method
        const tool = req.body?.params?.name ? ` ${req.body.params.name}` : ''
        const session = String(req.headers['mcp-session-id'] || 'new').slice(0, 8)
        console.log(`[mcp] -> ${method}${tool} session=${session}`)
        res.on('close', () => console.log(`[mcp] <- ${method}${tool} session=${session} status=${res.statusCode} ${Date.now() - started}ms`))
        next()
    })
}

const jsonRpcError = (res, status, message) =>
    res.status(status).json({ jsonrpc: '2.0', error: { code: -32000, message }, id: null })

router.post('/', async (req, res) => {
    try {
        const sessionId = req.headers['mcp-session-id']
        const existing = sessionId && sessions.get(sessionId)
        if (existing) {
            existing.lastSeen = Date.now()
            return await existing.transport.handleRequest(req, res, req.body)
        }
        if (sessionId) return jsonRpcError(res, 404, 'Session not found. Reconnect to start a new session.')
        if (!isInitializeRequest(req.body)) return jsonRpcError(res, 400, 'No session. Send an initialize request first.')

        const transport = new StreamableHTTPServerTransport({
            sessionIdGenerator: () => randomUUID(),
            onsessioninitialized: (id) => sessions.set(id, { transport, lastSeen: Date.now() }),
        })
        transport.onclose = () => {
            if (transport.sessionId) sessions.delete(transport.sessionId)
        }
        await buildServer().connect(transport)
        await transport.handleRequest(req, res, req.body)
    } catch (err) {
        console.error('[mcp] Request fehlgeschlagen:', err)
        if (!res.headersSent) jsonRpcError(res, 500, 'Internal error. Try again later.')
    }
})

// GET (SSE-Stream fuer Server-Nachrichten) und DELETE (Session beenden)
const handleSessionRequest = async (req, res) => {
    const session = sessions.get(req.headers['mcp-session-id'])
    if (!session) return jsonRpcError(res, 404, 'Session not found. Reconnect to start a new session.')
    session.lastSeen = Date.now()
    await session.transport.handleRequest(req, res)
}
router.get('/', handleSessionRequest)
router.delete('/', handleSessionRequest)

export default router
