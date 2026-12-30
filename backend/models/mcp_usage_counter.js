import { Schema, model } from 'mongoose';

// Zaehler fuer die MCP-Limits (pro Session, pro Domain/Tag, global/Tag). In Mongo statt im
// Speicher, damit die Limits einen Neustart oder mehrere Instanzen ueberstehen.
const mcpUsageCounterSchema = new Schema({
    key: { type: String, required: true, unique: true },
    count: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true, expires: 0 },
});

export default model('McpUsageCounter', mcpUsageCounterSchema);
