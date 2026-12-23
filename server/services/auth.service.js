const ApiError = require("../utils/ApiError");
const User = require("../models/User");

async function login(username, password) {
  const user = await User.findOne({ username: username.toLowerCase() }).select("+passwordHash");

  // Same message whether the user is missing or the password is wrong, so the
  // response cannot be used to discover valid usernames.
  const invalid = ApiError.unauthorized("Invalid username or password");
  if (!user) throw invalid;

  const matches = await user.comparePassword(password);
  if (!matches) throw invalid;

  // 401 like the session check in middleware/auth.js: one status for "cannot
  // be signed in", whatever the reason.
  if (!user.active) throw ApiError.unauthorized("Account is deactivated");

  user.passwordHash = undefined;
  return user;
}

module.exports = { login };
