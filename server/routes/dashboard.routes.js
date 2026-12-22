const express = require("express");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const { PERMISSIONS } = require("../constants/permissions");
const controller = require("../controllers/dashboard.controller");

const can = PERMISSIONS.dashboard;

const router = express.Router();
router.use(auth);

// Every role may ask; what comes back depends on the role, and the cards a role
// cannot see are never computed in the first place.
router.get("/", authorize(...can.read), controller.summary);

router.get("/revenue-7-days", authorize(...can.revenue), controller.revenue);

module.exports = router;
