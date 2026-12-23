const express = require("express");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const validate = require("../middleware/validate");
const audit = require("../middleware/audit");
const { PERMISSIONS } = require("../constants/permissions");
const controller = require("../controllers/report.controller");
const validators = require("../validators/report.validator");
const { isValidCalendarDate } = require("../utils/datetime");

const can = PERMISSIONS.reports;

// Only a CSV download is an audited export. Viewing a report on screen is
// routine and would bury the downloads that matter under page turns.
//
// The dates are query input, so they reach the summary only when they are
// real dates; a refused request with junk in them is logged without it.
const exportTag = (type) =>
  audit("export", "report", {
    when: (req) => req.query.format === "csv",
    summary: (req) => {
      const { from, to } = req.query;
      return isValidCalendarDate(from) && isValidCalendarDate(to)
        ? `Exported ${type} report ${from} to ${to}`
        : `Exported ${type} report`;
    },
  });

const router = express.Router();
router.use(auth);

for (const type of ["patients", "appointments", "revenue"]) {
  router.get(
    `/${type}`,
    exportTag(type),
    authorize(...can[type]),
    validators.range,
    validate,
    controller[type]
  );
}

module.exports = router;
