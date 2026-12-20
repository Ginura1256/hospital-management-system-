const GENDERS = Object.freeze(["male", "female", "other"]);

const BLOOD_GROUPS = Object.freeze(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]);

const WEEKDAYS = Object.freeze([
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
]);

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

module.exports = { GENDERS, BLOOD_GROUPS, WEEKDAYS, TIME_PATTERN };
