const ApiError = require("../utils/ApiError");
const User = require("../models/User");
const { COOKIE_NAME, verifyToken } = require("../utils/token");

module.exports = async function auth(req, _res, next) {
  try {
    const token = req.cookies?.[COOKIE_NAME];
    if (!token) throw ApiError.unauthorized();

    let payload;
    try {
      payload = verifyToken(token);
    } catch {
      throw ApiError.unauthorized("Session expired");
    }

    const user = await User.findById(payload.id);
    if (!user) throw ApiError.unauthorized();

    // Checked per request so deactivating a user ends their session immediately
    // instead of waiting for the token to expire.
    if (!user.active) throw ApiError.forbidden("Account is deactivated");

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
};
