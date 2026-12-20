const ApiError = require("../utils/ApiError");

module.exports = function authorize(...roles) {
  return function (req, _res, next) {
    if (!req.user) return next(ApiError.unauthorized());
    if (roles.length && !roles.includes(req.user.role)) {
      return next(ApiError.forbidden());
    }
    next();
  };
};
