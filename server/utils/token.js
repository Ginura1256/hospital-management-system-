const jwt = require("jsonwebtoken");

const COOKIE_NAME = "hms_token";

function signToken(user) {
  return jwt.sign({ id: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "1h",
  });
}

function verifyToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET);
}

// Cookie lifetime is read back off the signed token, so JWT_EXPIRES_IN stays the
// only place expiry is configured and the two can never drift apart.
function issueToken(user) {
  const token = signToken(user);
  const { iat, exp } = jwt.decode(token);
  return { token, maxAge: (exp - iat) * 1000 };
}

function cookieOptions(maxAge) {
  const isProd = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProd,
    // Netlify proxies /api to Render, so the browser only ever talks to one
    // origin and the cookie never needs to travel cross-site. "lax" keeps it
    // off requests started by other sites; "none" would attach it to them,
    // which is what cross-site request forgery relies on.
    sameSite: "lax",
    ...(maxAge && { maxAge }),
    path: "/",
  };
}

module.exports = { COOKIE_NAME, signToken, verifyToken, issueToken, cookieOptions };
