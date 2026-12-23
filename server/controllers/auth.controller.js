const authService = require("../services/auth.service");
const User = require("../models/User");
const { writeAudit } = require("../services/audit.service");
const { AUDIT_OUTCOMES, AUDIT_LIMITS } = require("../constants/audit");
const { COOKIE_NAME, issueToken, cookieOptions, verifyToken } = require("../utils/token");

// The username someone typed, for the log. A string by the time it gets here
// (the route validates that), trimmed and capped; the password is never read.
function attemptedUsername(req) {
  const value = req.body?.username;
  return typeof value === "string" ? value.trim().toLowerCase().slice(0, AUDIT_LIMITS.USERNAME) : "";
}

async function login(req, res, next) {
  try {
    const { username, password } = req.body;
    const user = await authService.login(username, password);

    const { token, maxAge } = issueToken(user);
    res.cookie(COOKIE_NAME, token, cookieOptions(maxAge));

    writeAudit(req, {
      action: "login",
      entity: "auth",
      entityId: String(user._id),
      summary: "Signed in",
      outcome: AUDIT_OUTCOMES.SUCCESS,
      actor: { user: user._id, username: user.username, role: user.role },
    });

    res.json({ success: true, data: user });
  } catch (err) {
    // Same summary for an unknown user and a wrong password, mirroring the
    // response: the log must not become a list of which usernames exist.
    writeAudit(req, {
      action: "login",
      entity: "auth",
      summary: err.message === "Account is deactivated" ? "Sign-in refused: account deactivated" : "Sign-in failed",
      outcome: AUDIT_OUTCOMES.FAILED,
      actor: { username: attemptedUsername(req), role: "" },
    });
    next(err);
  }
}

async function logout(req, res) {
  // Best effort: an expired or missing cookie still logs out cleanly, it just
  // cannot say who it was.
  let actor = { username: "", role: "" };
  const token = req.cookies?.[COOKIE_NAME];
  if (token) {
    try {
      const payload = verifyToken(token);
      const user = await User.findById(payload.id).select("username role");
      if (user) actor = { user: user._id, username: user.username, role: user.role };
    } catch {
      // Expired or tampered; logging out does not depend on it.
    }
  }

  res.clearCookie(COOKIE_NAME, cookieOptions());

  writeAudit(req, {
    action: "logout",
    entity: "auth",
    entityId: actor.user ? String(actor.user) : "",
    summary: actor.user ? "Signed out" : "Signed out (no active session)",
    outcome: AUDIT_OUTCOMES.SUCCESS,
    actor,
  });

  res.json({ success: true, message: "Logged out" });
}

function me(req, res) {
  res.json({ success: true, data: req.user });
}

module.exports = { login, logout, me };
