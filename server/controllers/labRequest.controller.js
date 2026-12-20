const service = require("../services/labRequest.service");

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (err) {
    next(err);
  }
};

// req.user goes into every call: the service, not the controller, decides both
// what a role may do and which shape of the data it gets back.
module.exports = {
  list: handle(async (req, res) => {
    res.json({ success: true, ...(await service.list(req.query, req.user)) });
  }),

  get: handle(async (req, res) => {
    res.json({ success: true, data: await service.getById(req.params.id, req.user) });
  }),

  create: handle(async (req, res) => {
    res.status(201).json({ success: true, data: await service.createForRecord(req.body, req.user) });
  }),

  collect: handle(async (req, res) => {
    res.json({ success: true, data: await service.collect(req.params.id, req.user) });
  }),

  result: handle(async (req, res) => {
    res.json({ success: true, data: await service.enterResult(req.params.id, req.body, req.user) });
  }),

  cancel: handle(async (req, res) => {
    res.json({
      success: true,
      data: await service.cancel(req.params.id, req.body.cancelReason, req.user),
    });
  }),

  listForRecord: handle(async (req, res) => {
    res.json({ success: true, data: await service.listForRecord(req.params.id, req.user) });
  }),
};
