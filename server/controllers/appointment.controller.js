const service = require("../services/appointment.service");
const { availableSlots } = require("../services/slot.service");

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (err) {
    next(err);
  }
};

// req.user is passed into every call: the service, not the controller, decides
// what a role may see, so scoping cannot be skipped by adding a route here.
module.exports = {
  list: handle(async (req, res) => {
    res.json({ success: true, ...(await service.list(req.query, req.user)) });
  }),

  get: handle(async (req, res) => {
    res.json({ success: true, data: await service.getById(req.params.id, req.user) });
  }),

  book: handle(async (req, res) => {
    res.status(201).json({ success: true, data: await service.book(req.body, req.user) });
  }),

  reschedule: handle(async (req, res) => {
    res.json({
      success: true,
      data: await service.reschedule(req.params.id, req.body, req.user),
    });
  }),

  updateStatus: handle(async (req, res) => {
    res.json({
      success: true,
      data: await service.updateStatus(req.params.id, req.body.status, req.user),
    });
  }),

  cancel: handle(async (req, res) => {
    res.json({
      success: true,
      data: await service.cancel(req.params.id, req.body.cancelReason, req.user),
    });
  }),

  slots: handle(async (req, res) => {
    res.json({ success: true, data: await availableSlots(req.params.id, req.query.date) });
  }),
};
