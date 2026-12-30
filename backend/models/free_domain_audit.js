import { Schema, model } from 'mongoose';

const freeDomainAuditSchema = new Schema({
    domain: { type: String, required: true, unique: true, lowercase: true },
}, { timestamps: { createdAt: true, updatedAt: false } });

// Nach 12 Monaten loescht Mongo den Eintrag (Datenschutzerklaerung 2.2) — die Domain kann dann
// erneut einmal kostenlos ohne Account geprueft werden.
freeDomainAuditSchema.index({ createdAt: 1 }, { expireAfterSeconds: 365 * 24 * 60 * 60 });

export default model('FreeDomainAudit', freeDomainAuditSchema);
