const ApiError = require("../utils/ApiError");
const { writeAudit } = require("../services/audit.service");
const { PATH_ENTITIES, AUDIT_OUTCOMES } = require("../constants/audit");

function notFound(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

// Every 403 is an access decision worth keeping. Routes carrying an audit tag
// record their own denials as the specific action refused; this catches the
// rest - reads, lists, PDFs - so no denial goes unrecorded.
function recordDenial(req, res) {
  if (res.locals?.audited) return;

  // The path only, never the query string: a query can carry search terms.
  const path = (req.originalUrl || "").split("?")[0];
  const segment = path.replace(/^\/api\//, "").split("/")[0];

  writeAudit(req, {
    action: "access_denied",
    entity: PATH_ENTITIES[segment] || "other",
    entityId: req.params?.id || "",
    summary: `${req.method} ${path}`,
    outcome: AUDIT_OUTCOMES.DENIED,
  });
}

function errorHandler(err, req, res, _next) {
  const isProd = process.env.NODE_ENV === "production";

  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal server error";
  let details = err.details;

  if (err.name === "ValidationError") {
    statusCode = 400;
    message = "Validation failed";
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
  } else if (err.code === 11000) {
    statusCode = 409;
    message = `Duplicate value for: ${Object.keys(err.keyValue).join(", ")}`;
    details = undefined;
  } else if (err.name === "CastError") {
    statusCode = 400;
    message = "Invalid identifier";
    details = undefined;
  }

  if (statusCode >= 500) {
    console.error(err);
    if (isProd) message = "Internal server error";
  }

  if (statusCode === 403) recordDenial(req, res);

  res.status(statusCode).json({
    success: false,
    message,
    ...(details && { details }),
    ...(!isProd && statusCode >= 500 && { stack: err.stack }),
  });
}

module.exports = { notFound, errorHandler };
