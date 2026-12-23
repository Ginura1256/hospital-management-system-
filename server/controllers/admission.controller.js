const service = require("../services/admission.service");

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (err) {
    next(err);
  }
};

// req.user goes into the calls that need it: the service decides ownership
// (only the responsible doctor orders a discharge), not the controller.
module.exports = {
  list: handle(async (req, res) => {
    res.json({ success: true, ...(await service.list(req.query, req.user)) });
  }),

  get: handle(async (req, res) => {
    res.json({ success: true, data: await service.getById(req.params.id) });
  }),

  bedBoard: handle(async (_req, res) => {
    res.json({ success: true, data: await service.bedBoard() });
  }),

  request: handle(async (req, res) => {
    res.status(201).json({ success: true, data: await service.request(req.body, req.user) });
  }),

  admit: handle(async (req, res) => {
    res.json({ success: true, data: await service.admit(req.params.id, req.body, req.user) });
  }),

  transfer: handle(async (req, res) => {
    res.json({ success: true, data: await service.transfer(req.params.id, req.body, req.user) });
  }),

  orderDischarge: handle(async (req, res) => {
    res.json({ success: true, data: await service.orderDischarge(req.params.id, req.user) });
  }),

  discharge: handle(async (req, res) => {
    res.json({ success: true, data: await service.discharge(req.params.id, req.user) });
  }),

  cancel: handle(async (req, res) => {
    res.json({ success: true, data: await service.cancel(req.params.id, req.body, req.user) });
  }),
};
