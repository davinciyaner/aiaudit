import mongoose from "mongoose";

const reportSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: false // später ändern auf true
    },
    url: String,
    auditData: Object,
    aiReport: String,
    pdfPath: String
}, { timestamps: true });

// Audits ohne Account (userId null) loescht Mongo nach 12 Monaten per TTL-Index — siehe
// Datenschutzerklaerung 2.2. Reports eingeloggter Nutzer bleiben, solange der Account besteht.
const ANONYMOUS_REPORT_TTL_SECONDS = 365 * 24 * 60 * 60;
reportSchema.index(
    { createdAt: 1 },
    { expireAfterSeconds: ANONYMOUS_REPORT_TTL_SECONDS, partialFilterExpression: { userId: { $type: "null" } } }
);

export default mongoose.model("Report", reportSchema);