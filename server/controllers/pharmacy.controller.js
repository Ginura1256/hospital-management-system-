const pharmacy = require("../services/pharmacy.service");
const medicines = require("../services/medicine.service");

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  queue: handle(async (req, res) => {
    res.json({ success: true, ...(await pharmacy.queue(req.query)) });
  }),

  queueItem: handle(async (req, res) => {
    res.json({ success: true, data: await pharmacy.getQueueItem(req.params.id) });
  }),

  dispense: handle(async (req, res) => {
    res.status(201).json({ success: true, data: await pharmacy.dispense(req.body, req.user) });
  }),

  dispensings: handle(async (req, res) => {
    res.json({ success: true, ...(await pharmacy.listDispensings(req.query)) });
  }),

  alerts: handle(async (_req, res) => {
    res.json({ success: true, data: await medicines.alerts() });
  }),

  restock: handle(async (req, res) => {
    res.json({ success: true, data: await medicines.restock(req.params.id, req.body) });
  }),
};
