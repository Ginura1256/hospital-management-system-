const mongoose = require("mongoose");
const {
  AUDIT_OUTCOME_LIST,
  AUDIT_ACTIONS,
  AUDIT_ENTITIES,
  AUDIT_LIMITS,
} = require("../constants/audit");

// An audit entry records who did what to which thing, and whether it worked.
// It deliberately has no field that could hold a request body, a password, a
// token or any clinical text: the summary is short and built by the server
// from identifiers, never copied from input.
const auditLogSchema = new mongoose.Schema(
  {
    // Null for an anonymous event such as a failed login.
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    // Copied, not just referenced, so an entry still reads correctly after the
    // user is renamed, deactivated or removed by a reseed.
    username: { type: String, trim: true, maxlength: AUDIT_LIMITS.USERNAME, default: "" },
    role: { type: String, trim: true, maxlength: 20, default: "" },
    action: { type: String, enum: AUDIT_ACTIONS, required: true },
    entity: { type: String, enum: AUDIT_ENTITIES, required: true },
    entityId: { type: String, trim: true, maxlength: 40, default: "" },
    summary: { type: String, trim: true, maxlength: AUDIT_LIMITS.SUMMARY, default: "" },
    ip: { type: String, trim: true, maxlength: 64, default: "" },
    userAgent: { type: String, trim: true, maxlength: AUDIT_LIMITS.USER_AGENT, default: "" },
    outcome: { type: String, enum: AUDIT_OUTCOME_LIST, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  {
    // The log has its own timestamp and nothing ever updates an entry, so
    // createdAt/updatedAt would only be two more copies of the same instant.
    timestamps: false,
    versionKey: false,
  }
);

auditLogSchema.index({ timestamp: -1 });
auditLogSchema.index({ user: 1, timestamp: -1 });
auditLogSchema.index({ entity: 1, timestamp: -1 });

// Append-only, enforced rather than promised. There are no update or delete
// endpoints, and these hooks make any update or delete issued through the
// model throw, so a future change cannot quietly rewrite history either.
const FORBIDDEN_QUERIES = [
  "updateOne",
  "updateMany",
  "findOneAndUpdate",
  "findOneAndReplace",
  "replaceOne",
  "deleteOne",
  "deleteMany",
  "findOneAndDelete",
];

// Async hooks that throw, rather than next(err): Mongoose 9 dropped the next
// callback from pre middleware, and a thrown error works on every version.
function appendOnlyError() {
  const err = new Error("Audit log entries are append-only");
  err.statusCode = 405;
  return err;
}

auditLogSchema.pre(FORBIDDEN_QUERIES, { query: true, document: false }, async function () {
  throw appendOnlyError();
});

// Document-level delete, and save() on an entry that already exists.
auditLogSchema.pre("deleteOne", { document: true, query: false }, async function () {
  throw appendOnlyError();
});

auditLogSchema.pre("save", async function () {
  if (!this.isNew) throw appendOnlyError();
});

module.exports = mongoose.model("AuditLog", auditLogSchema);
