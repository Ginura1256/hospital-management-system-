const service = require("../services/audit.service");

module.exports = {
  // The only handler. There is deliberately no get-by-id, update or delete:
  // the list is the whole interface to the log.
  list: async (req, res, next) => {
    try {
      res.json({ success: true, ...(await service.list(req.query)) });
    } catch (err) {
      next(err);
    }
  },
};
