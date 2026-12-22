const service = require("../services/dashboard.service");

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  summary: handle(async (req, res) => {
    res.json({ success: true, data: await service.summary(req.user) });
  }),

  revenue: handle(async (req, res) => {
    // The route already restricts the roles; the service checks again, because
    // a figure this sensitive should not depend on one layer being right.
    service.assertRevenueAccess(req.user);
    res.json({ success: true, data: await service.revenueLastDays(7) });
  }),
};
