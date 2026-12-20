const { body } = require("express-validator");
const { WEEKDAYS, TIME_PATTERN } = require("../constants/clinical");

const rules = {
  user: () => body("user").isMongoId().withMessage("Select a valid doctor user"),

  department: () => body("department").isMongoId().withMessage("Select a valid department"),

  specialization: () =>
    body("specialization")
      .trim()
      .notEmpty()
      .withMessage("Specialization is required")
      .isLength({ max: 100 })
      .withMessage("Specialization is too long"),

  consultationFee: () =>
    body("consultationFee")
      .isFloat({ min: 0 })
      .withMessage("Consultation fee must be zero or more"),

  slotMinutes: () =>
    body("slotMinutes")
      .optional()
      .isInt({ min: 5, max: 240 })
      .withMessage("Slot must be between 5 and 240 minutes"),

  availability: () => body("availability").optional().isArray().withMessage("Availability must be a list"),

  availabilityDay: () =>
    body("availability.*.day")
      .isIn(WEEKDAYS)
      .withMessage(`Day must be one of: ${WEEKDAYS.join(", ")}`),

  availabilityStart: () =>
    body("availability.*.startTime").matches(TIME_PATTERN).withMessage("Start time must be HH:mm"),

  availabilityEnd: () =>
    body("availability.*.endTime")
      .matches(TIME_PATTERN)
      .withMessage("End time must be HH:mm")
      .custom((value, { req, path }) => {
        // path looks like availability[0].endTime
        const index = Number(path.match(/\[(\d+)\]/)?.[1]);
        const slot = req.body.availability?.[index];
        if (slot?.startTime && value <= slot.startTime) {
          throw new Error("End time must be after start time");
        }
        return true;
      }),
};

const availabilityRules = [
  rules.availability(),
  rules.availabilityDay(),
  rules.availabilityStart(),
  rules.availabilityEnd(),
];

module.exports = {
  create: [
    rules.user(),
    rules.department(),
    rules.specialization(),
    rules.consultationFee(),
    rules.slotMinutes(),
    ...availabilityRules,
  ],

  // user is immutable after creation, so it is not accepted on update.
  update: [
    rules.department().optional(),
    rules.specialization().optional(),
    rules.consultationFee().optional(),
    rules.slotMinutes(),
    ...availabilityRules,
  ],
};
