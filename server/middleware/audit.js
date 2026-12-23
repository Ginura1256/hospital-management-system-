const { writeAudit } = require("../services/audit.service");
const { AUDIT_OUTCOMES } = require("../constants/audit");

// Identifiers safe to copy from a response into a summary. Each one is a
// generated reference number or a catalogue code, never a name, a note or any
// clinical value. Everything else in the response is ignored.
const SAFE_LABELS = ["patientId", "invoiceNo", "employeeId", "code", "receiptNo", "status", "admissionNo"];

function pickRefs(body) {
  const data = body?.data;
  const refs = {};

  if (data && typeof data === "object" && !Array.isArray(data)) {
    if (data._id) refs.id = String(data._id);
    for (const key of SAFE_LABELS) {
      if (typeof data[key] === "string") refs[key] = data[key];
    }
  }

  // A payment response carries the new payment beside the invoice.
  if (typeof body?.payment?.receiptNo === "string") refs.receiptNo = body.payment.receiptNo;

  return refs;
}

function outcomeFor(statusCode) {
  if (statusCode < 400) return AUDIT_OUTCOMES.SUCCESS;
  // 429 is a refusal like 403: the caller was stopped, nothing failed.
  if (statusCode === 403 || statusCode === 429) return AUDIT_OUTCOMES.DENIED;
  return AUDIT_OUTCOMES.FAILED;
}

function defaultSummary(action, entity, refs) {
  const label = refs.receiptNo || refs.invoiceNo || refs.patientId || refs.employeeId || refs.code;
  const subject = entity.replace("_", " ");
  return label ? `${action} ${subject} ${label}` : `${action} ${subject}`;
}

/**
 * Tags a route for the audit log. The entry is written when the response has
 * finished, so it records what actually happened, including a 403 from the
 * authorize() that runs after it.
 *
 * Placed first in a route's chain, after router-level auth: that way a denied
 * attempt is recorded as the specific action that was refused ("denied
 * payment on invoice") rather than as an anonymous 403.
 *
 *   audit("payment", "invoice")
 *   audit("export", "report", { when: (req) => req.query.format === "csv" })
 *   audit("view", "medical_record", { summary: () => "Viewed a medical record" })
 */
function audit(action, entity, { summary, when } = {}) {
  return function auditTag(req, res, next) {
    if (when && !when(req)) return next();

    // Tells the error handler this request is already being recorded, so a
    // 403 here is written once, by this tag, not twice.
    res.locals.audited = true;

    // Read identifiers off the response on its way out. Only pickRefs' output
    // is kept; the body itself is passed through untouched and never stored.
    const originalJson = res.json.bind(res);
    res.json = (body) => {
      try {
        res.locals.auditRefs = pickRefs(body);
      } catch {
        res.locals.auditRefs = {};
      }
      return originalJson(body);
    };

    res.on("finish", () => {
      const refs = res.locals.auditRefs || {};
      const outcome = outcomeFor(res.statusCode);

      let text;
      try {
        text = summary ? summary(req, refs, outcome) : defaultSummary(action, entity, refs);
      } catch {
        text = defaultSummary(action, entity, refs);
      }

      writeAudit(req, {
        action,
        entity,
        entityId: refs.id || req.params?.id || req.params?.appointmentId || "",
        summary: outcome === AUDIT_OUTCOMES.SUCCESS ? text : `${text} (${res.statusCode})`,
        outcome,
      });
    });

    next();
  };
}

module.exports = audit;
