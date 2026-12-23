const mongoose = require("mongoose");
const AuditLog = require("../models/AuditLog");
const {
  AUDIT_ACTIONS,
  AUDIT_ENTITIES,
  AUDIT_OUTCOME_LIST,
  AUDIT_LIMITS,
} = require("../constants/audit");
const { parsePagination, paginatedResult } = require("../utils/pagination");
const { isValidCalendarDate, clinicDayRange } = require("../utils/datetime");

function clip(value, max) {
  if (value == null) return "";
  return String(value).slice(0, max);
}

// Who and where, from the request. Only identity and connection metadata:
// nothing from the body, the query string or the cookies is read here.
function actorFrom(req) {
  const user = req?.user;
  return {
    user: user?._id || null,
    username: clip(user?.username, AUDIT_LIMITS.USERNAME),
    role: clip(user?.role, 20),
    // req.ip honours "trust proxy", so behind Render this is the client.
    ip: clip(req?.ip, 64),
    userAgent: clip(req?.get?.("user-agent"), AUDIT_LIMITS.USER_AGENT),
  };
}

/**
 * The one place an audit entry is written.
 *
 * Fire-and-forget by design: it returns immediately and never throws. An audit
 * write that fails must not turn a successful payment into an error for the
 * cashier, so a failure is reported to the console and nowhere else.
 *
 * Fields are copied by name. Whatever a caller passes, only these reach the
 * database, so a careless call cannot smuggle a body or a token into the log.
 */
function writeAudit(req, { action, entity, entityId, summary, outcome, actor }) {
  try {
    const who = actor || actorFrom(req);

    const entry = {
      user: who.user || null,
      username: clip(who.username, AUDIT_LIMITS.USERNAME),
      role: clip(who.role, 20),
      ip: clip(who.ip ?? actorFrom(req).ip, 64),
      userAgent: clip(who.userAgent ?? actorFrom(req).userAgent, AUDIT_LIMITS.USER_AGENT),
      action: AUDIT_ACTIONS.includes(action) ? action : "access_denied",
      entity: AUDIT_ENTITIES.includes(entity) ? entity : "other",
      entityId: clip(entityId, 40),
      summary: clip(summary, AUDIT_LIMITS.SUMMARY),
      outcome: AUDIT_OUTCOME_LIST.includes(outcome) ? outcome : "failed",
      timestamp: new Date(),
    };

    AuditLog.create(entry).catch((err) => {
      console.error(`[audit] write failed (${entry.action} ${entry.entity}):`, err.message);
    });
  } catch (err) {
    // Building the entry itself failed. Still never the request's problem.
    console.error("[audit] could not build entry:", err.message);
  }
}

function buildFilter(query) {
  const filter = {};

  if (query.user && mongoose.isValidObjectId(query.user)) filter.user = query.user;
  if (query.username) filter.username = String(query.username).trim().toLowerCase();
  if (query.action && AUDIT_ACTIONS.includes(query.action)) filter.action = query.action;
  if (query.entity && AUDIT_ENTITIES.includes(query.entity)) filter.entity = query.entity;
  if (query.outcome && AUDIT_OUTCOME_LIST.includes(query.outcome)) filter.outcome = query.outcome;

  const timestamp = {};
  if (isValidCalendarDate(query.from)) timestamp.$gte = clinicDayRange(query.from).start;
  if (isValidCalendarDate(query.to)) timestamp.$lt = clinicDayRange(query.to).end;
  if (Object.keys(timestamp).length) filter.timestamp = timestamp;

  return filter;
}

async function list(query) {
  const { page, limit, skip } = parsePagination(query);
  const filter = buildFilter(query);

  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ timestamp: -1, _id: -1 }).skip(skip).limit(limit).lean(),
    AuditLog.countDocuments(filter),
  ]);

  return paginatedResult({ items, total, page, limit });
}

module.exports = { writeAudit, actorFrom, list };
