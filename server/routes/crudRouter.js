const express = require("express");
const { param } = require("express-validator");
const auth = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const validate = require("../middleware/validate");
const { actionsFor } = require("../constants/permissions");
const { createCrudService } = require("../services/crudService");
const { createCrudController } = require("../controllers/crudController");

const validId = [param("id").isMongoId().withMessage("Invalid id"), validate];

// Builds a fully guarded CRUD router. Every route gets auth + authorize from the
// central matrix, so a resource cannot be mounted without an access rule.
function createCrudRouter({
  resource,
  model,
  allowedFields,
  searchFields,
  populate,
  defaultSort,
  label,
  validators = {},
  buildQuery,
  service: customService,
  controller: customController,
}) {
  const service =
    customService ||
    createCrudService({ model, allowedFields, searchFields, populate, defaultSort, label });

  const controller = customController || createCrudController(service, { buildQuery });
  const can = actionsFor(resource);

  const router = express.Router();
  router.use(auth);

  router.get("/", authorize(...can.list), controller.list);
  router.get("/:id", authorize(...can.get), validId, controller.get);
  router.post("/", authorize(...can.create), validators.create || [], validate, controller.create);
  router.patch(
    "/:id",
    authorize(...can.update),
    validId,
    validators.update || [],
    validate,
    controller.update
  );
  router.delete("/:id", authorize(...can.deactivate), validId, controller.deactivate);

  return { router, service, controller };
}

module.exports = { createCrudRouter };
