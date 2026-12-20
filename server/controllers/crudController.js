// Wraps a service into Express handlers. Request/response only: no business
// logic lives here, matching the routes -> controllers -> services -> models split.
function createCrudController(service, { buildQuery } = {}) {
  const handle = (fn) => async (req, res, next) => {
    try {
      await fn(req, res);
    } catch (err) {
      next(err);
    }
  };

  return {
    list: handle(async (req, res) => {
      const query = buildQuery ? buildQuery(req) : req.query;
      res.json({ success: true, ...(await service.list(query)) });
    }),

    get: handle(async (req, res) => {
      res.json({ success: true, data: await service.getById(req.params.id) });
    }),

    create: handle(async (req, res) => {
      res.status(201).json({ success: true, data: await service.create(req.body) });
    }),

    update: handle(async (req, res) => {
      res.json({ success: true, data: await service.update(req.params.id, req.body) });
    }),

    deactivate: handle(async (req, res) => {
      await service.deactivate(req.params.id);
      res.json({ success: true, message: "Deactivated" });
    }),
  };
}

module.exports = { createCrudController };
