const ApiError = require("../utils/ApiError");

function notFound(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

function errorHandler(err, _req, res, _next) {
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

  res.status(statusCode).json({
    success: false,
    message,
    ...(details && { details }),
    ...(!isProd && statusCode >= 500 && { stack: err.stack }),
  });
}

module.exports = { notFound, errorHandler };
