const service = require("../services/medicalRecord.service");

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  create: handle(async (req, res) => {
    const record = await service.createFromAppointment(req.body.appointment, req.user);
    res.status(201).json({ success: true, data: record });
  }),

  get: handle(async (req, res) => {
    res.json({ success: true, data: await service.getById(req.params.id) });
  }),

  // Lets the consultation screen reopen an existing draft instead of trying to
  // create a second record for the same appointment.
  getByAppointment: handle(async (req, res) => {
    res.json({ success: true, data: await service.getByAppointment(req.params.appointmentId) });
  }),

  update: handle(async (req, res) => {
    res.json({
      success: true,
      data: await service.updateDraft(req.params.id, req.body, req.user),
    });
  }),

  finalize: handle(async (req, res) => {
    res.json({ success: true, data: await service.finalize(req.params.id, req.user) });
  }),

  addAddendum: handle(async (req, res) => {
    const record = await service.addAddendum(req.params.id, req.body.note, req.user);
    res.status(201).json({ success: true, data: record });
  }),

  listForPatient: handle(async (req, res) => {
    res.json({
      success: true,
      ...(await service.listForPatient(req.params.id, req.query)),
    });
  }),
};
