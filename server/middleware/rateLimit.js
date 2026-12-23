const { rateLimit, ipKeyGenerator } = require("express-rate-limit");
const { writeAudit } = require("../services/audit.service");
const { AUDIT_OUTCOMES, AUDIT_LIMITS } = require("../constants/audit");

const FIFTEEN_MINUTES = 15 * 60 * 1000;

// Configurable so a test can use a small window without editing code. The
// defaults are what production runs with.
const PER_ACCOUNT = Number(process.env.LOGIN_LIMIT_PER_ACCOUNT) || 10;
const PER_IP = Number(process.env.LOGIN_LIMIT_PER_IP) || 50;

function attemptedUsername(req) {
  const value = req.body?.username;
  return typeof value === "string" ? value.trim().toLowerCase().slice(0, AUDIT_LIMITS.USERNAME) : "";
}

function onLimited(scope) {
  return (req, res, _next, options) => {
    writeAudit(req, {
      action: "login",
      entity: "auth",
      summary: `Login blocked: too many failed attempts (${scope})`,
      outcome: AUDIT_OUTCOMES.DENIED,
      actor: { username: attemptedUsername(req), role: "" },
    });

    res.status(options.statusCode).json({
      success: false,
      message: "Too many failed sign-in attempts. Try again in 15 minutes.",
    });
  };
}

const common = {
  windowMs: FIFTEEN_MINUTES,
  // Only failures count. Staff signing in correctly all day share one office
  // IP; counting their successes would lock the whole front desk out.
  //
  // How the library does this matters: it counts every request when it
  // ARRIVES and takes successful ones back off when they FINISH. Sign-ins one
  // after another are therefore never counted. Sign-ins to the same account
  // that are in flight at the same moment are counted until they finish, so
  // more than (limit - failures so far) simultaneous attempts on one account
  // from one address can be refused even with the right password. Verified:
  // 3 earlier failures + 15 parallel correct sign-ins -> 7 accepted, 8 refused.
  // A person cannot do that; only a script can, and a script that does is
  // exactly what this limiter is for.
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
};

// Two limits, because each alone has a gap:
//   per account (IP + username) - stops one machine guessing one user's
//       password. It locks only that username from that address, so a
//       mistyped password at reception does not lock out the whole office.
//   per IP - stops one machine trying a common password against every
//       username in turn, which the per-account limit would never see.
// Neither stops a guess spread across many machines; that needs account
// lockout or a shared store, and is beyond a single-instance deployment.
const loginPerAccount = rateLimit({
  ...common,
  limit: PER_ACCOUNT,
  // ipKeyGenerator collapses an IPv6 address to its /56 prefix, so a client
  // cannot reset the count by rotating through its own address block.
  keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${attemptedUsername(req)}`,
  handler: onLimited("account"),
});

const loginPerIp = rateLimit({
  ...common,
  limit: PER_IP,
  handler: onLimited("address"),
});

module.exports = { loginLimiters: [loginPerIp, loginPerAccount] };
