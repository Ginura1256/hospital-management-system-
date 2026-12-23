const { param } = require("express-validator");
const { createCrudRouter } = require("./crudRouter");
const authorize = require("../middleware/authorize");
const validate = require("../middleware/validate");
const audit = require("../middleware/audit");
const { PERMISSIONS } = require("../constants/permissions");
const service = require("../services/medicine.service");
const validators = require("../validators/pharmacy.validator");
const controller = require("../controllers/pharmacy.controller");

const { router } = createCrudRouter({
  resource: "medicines",
  label: "Medicine",
  service,
  validators: { create: validators.medicineCreate, update: validators.medicineUpdate },
});

// Stock additions are their own endpoint rather than a field on update, so a
// quantity change is always an explicit, auditable act.
router.patch(
  "/:id/restock",
  audit("restock", "medicine", { summary: () => "Restocked a medicine" }),
  authorize(...PERMISSIONS.medicines.write),
  param("id").isMongoId().withMessage("Invalid id"),
  validators.restock,
  validate,
  controller.restock
);

module.exports = router;
