const authService = require("../services/auth.service");
const { COOKIE_NAME, issueToken, cookieOptions } = require("../utils/token");

async function login(req, res, next) {
  try {
    const { username, password } = req.body;
    const user = await authService.login(username, password);

    const { token, maxAge } = issueToken(user);
    res.cookie(COOKIE_NAME, token, cookieOptions(maxAge));
    res.json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
}

function logout(_req, res) {
  res.clearCookie(COOKIE_NAME, cookieOptions());
  res.json({ success: true, message: "Logged out" });
}

function me(req, res) {
  res.json({ success: true, data: req.user });
}

module.exports = { login, logout, me };
