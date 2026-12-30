// Fehlercodes des MCP-Connectors. Jeder Fehler hat einen Code und einen Satz, der sagt, was der
// Nutzer tun kann — nackte "Internal Server Error"-Antworten fuehren im Directory-Review zur Ablehnung.
const MESSAGES = {
    invalid_url: 'Not a valid public URL. Provide a domain like example.de.',
    private_address: 'Only public websites can be audited.',
    site_unreachable: 'Website did not respond. Check the domain or try again later.',
    site_blocks_crawler: 'The site blocks automated access, so it could not be audited.',
    rate_limited: 'Free audit limit reached for this session, domain or day. Try again later.',
    busy: 'Too many audits are running right now. Try again in a minute.',
    audit_not_found: 'Audit not found or older than 30 days. Run a new audit.',
    audit_failed: 'The audit could not be completed. Try again later.',
}

export class McpToolError extends Error {
    constructor(code, message = MESSAGES[code]) {
        super(message)
        this.code = code
    }
}

export function toolError(code, message = MESSAGES[code]) {
    return {
        isError: true,
        content: [{ type: 'text', text: JSON.stringify({ error: code, message }) }],
    }
}

// Fuer unerwartete Fehler: nie die interne Fehlermeldung (Stacktrace, Playwright-Details)
// an den Client durchreichen, nur loggen.
export function toToolError(err, fallbackCode = 'audit_failed') {
    if (err instanceof McpToolError) return toolError(err.code, err.message)
    console.error('[mcp]', err)
    return toolError(fallbackCode)
}
