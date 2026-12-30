import { Schema, model } from 'mongoose';

// Ergebnis eines Audits ueber den MCP-Connector. Bewusst nur URL, kompaktes Ergebnis und
// Zeitpunkt — keine Session-ID, keine Gespraechsinhalte (Anthropic-Directory-Vorgabe).
// Nach 30 Tagen loescht Mongo den Eintrag per TTL-Index (danach: audit_not_found).
const mcpAuditSchema = new Schema({
    auditId: { type: String, required: true, unique: true },
    domain: { type: String, required: true, lowercase: true },
    url: { type: String, required: true },
    language: { type: String, enum: ['de', 'en'], required: true },
    result: { type: Object, required: true },
    createdAt: { type: Date, default: Date.now, expires: 30 * 24 * 60 * 60 },
});

mcpAuditSchema.index({ domain: 1, language: 1, createdAt: -1 });

export default model('McpAudit', mcpAuditSchema);
