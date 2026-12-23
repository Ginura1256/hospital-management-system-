const mongoose = require("mongoose");
const { DATE_PATTERN } = require("../constants/appointment");

// A person on the payroll. Distinct from User: a User is a login, an Employee
// is a member of staff. Most employees have a login and some (porters, cleaners)
// never will, so the link is optional and points one way.
const employeeSchema = new mongoose.Schema(
  {
    employeeId: { type: String, required: true, unique: true, trim: true },
    firstName: { type: String, required: [true, "First name is required"], trim: true, maxlength: 60 },
    lastName: { type: String, required: [true, "Last name is required"], trim: true, maxlength: 60 },
    jobTitle: { type: String, required: [true, "Job title is required"], trim: true, maxlength: 80 },
    // Optional: the seeded departments are clinical, and an accountant or a
    // receptionist belongs to none of them.
    department: { type: mongoose.Schema.Types.ObjectId, ref: "Department", default: null },
    phone: { type: String, trim: true, maxlength: 20, default: "" },
    email: { type: String, trim: true, lowercase: true, maxlength: 120, default: "" },
    // "YYYY-MM-DD", like every other calendar date in the system.
    joinDate: {
      type: String,
      required: [true, "Join date is required"],
      match: [DATE_PATTERN, "Join date must be YYYY-MM-DD"],
    },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// One employee per login. Partial, so any number of employees can have no
// login at all; a plain unique index would allow only one null.
employeeSchema.index(
  { user: 1 },
  { unique: true, partialFilterExpression: { user: { $type: "objectId" } } }
);
employeeSchema.index({ active: 1, lastName: 1 });

employeeSchema.virtual("fullName").get(function () {
  return `${this.firstName} ${this.lastName}`;
});

employeeSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("Employee", employeeSchema);
