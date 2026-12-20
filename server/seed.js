require("dotenv").config();
const mongoose = require("mongoose");
const { connectDB } = require("./config/db");
const User = require("./models/User");
const Department = require("./models/Department");
const Doctor = require("./models/Doctor");
const Patient = require("./models/Patient");
const Counter = require("./models/Counter");
const Appointment = require("./models/Appointment");
const { ROLE_LIST, ROLES } = require("./constants/roles");
const { APPOINTMENT_STATUSES } = require("./constants/appointment");
const { todayInClinic, weekdayOf } = require("./utils/datetime");

const DEMO_NAMES = {
  admin: "Alice Admin",
  doctor: "Dr. David Perera",
  nurse: "Nimal Nurse",
  receptionist: "Rita Reception",
  lab: "Lahiru Lab",
  pharmacist: "Priya Pharmacy",
  accountant: "Asela Accounts",
};

// A second doctor, so the doctor filter and per-doctor scoping have something
// to distinguish. Username "doctor2", same demo password.
const SECOND_DOCTOR = { name: "Dr. Niluka Senanayake", username: "doctor2", role: ROLES.DOCTOR };

const DEPARTMENTS = [
  { name: "General Medicine", description: "Outpatient consultations and general care" },
  { name: "Cardiology", description: "Heart and vascular conditions" },
  { name: "Paediatrics", description: "Care for infants, children and adolescents" },
  { name: "Orthopaedics", description: "Bones, joints and musculoskeletal injuries" },
];

// Fake data only. Never seed real patient information.
const PATIENTS = [
  ["Kamal", "Fernando", "1988-04-12", "male", "0771234001", "A+", "12 Galle Road, Colombo 03"],
  ["Shanika", "Jayawardena", "1995-09-30", "female", "0771234002", "O-", "45 Kandy Road, Kadawatha"],
  ["Ruwan", "Silva", "1979-01-22", "male", "0771234003", "B+", "8 Temple Lane, Negombo"],
  ["Dilani", "Rajapaksa", "2001-07-05", "female", "0771234004", "AB+", "77 Lake Drive, Kurunegala"],
  ["Mohamed", "Rizwan", "1966-11-18", "male", "0771234005", "O+", "23 Main Street, Kandy"],
  ["Tharushi", "Perera", "2015-03-09", "female", "0771234006", "A-", "5 Hill Street, Matara"],
  ["Nuwan", "Bandara", "1992-06-27", "male", "0771234007", "B-", "19 Station Road, Gampaha"],
  ["Ayesha", "Careem", "1984-12-02", "female", "0771234008", "AB-", "102 Marine Drive, Colombo 06"],
  ["Sunil", "Gunasekara", "1958-08-14", "male", "0771234009", "O+", "64 Church Road, Jaffna"],
  ["Hiruni", "Wickramasinghe", "2008-02-21", "female", "0771234010", "A+", "31 Park Avenue, Galle"],
];

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// Availability has to cover whatever day the seed happens to run, or there
// would be no slots to book and the demo data would come out empty. A base
// weekly pattern is unioned with today and tomorrow.
function availabilityFor(baseDays, startTime, endTime, extraDays) {
  const days = [...new Set([...baseDays, ...extraDays])];
  return days.map((day) => ({ day, startTime, endTime }));
}

const REASONS = [
  "Routine follow-up",
  "Chest discomfort",
  "Annual check-up",
  "Persistent cough",
  "Medication review",
  "Post-discharge review",
];

// Appointments are placed on real generated slots, so the seeded data obeys the
// same rules the API enforces. Slots that have already started today are
// skipped, which means a late-evening seed simply produces fewer of them.
async function seedAppointments({ patients, doctors, createdBy, today, tomorrow }) {
  const { generateSlots } = require("./services/slot.service");
  const { nowMinutesInClinic, toMinutes } = require("./utils/datetime");

  const cutoff = nowMinutesInClinic();
  const created = [];
  let patientIndex = 0;

  const place = async (doctor, date, startTime, endTime, status) => {
    const patient = patients[patientIndex % patients.length];
    patientIndex += 1;

    created.push(
      await Appointment.create({
        patient: patient._id,
        doctor: doctor._id,
        date,
        startTime,
        endTime,
        reason: REASONS[created.length % REASONS.length],
        status,
        // A cancelled appointment releases its slot, so the same time can be
        // booked again. Everything else keeps it held.
        isActive: status !== APPOINTMENT_STATUSES.CANCELLED,
        cancelReason:
          status === APPOINTMENT_STATUSES.CANCELLED ? "Patient rescheduled by phone" : "",
        createdBy: createdBy._id,
      })
    );
  };

  for (const doctor of doctors) {
    const todaySlots = generateSlots(doctor, today);
    const past = todaySlots.filter((s) => toMinutes(s.startTime) <= cutoff);
    const upcoming = todaySlots.filter((s) => toMinutes(s.startTime) > cutoff);

    // Earlier today: finished and in-progress visits. The API refuses to book
    // into the past, but seeding a day that has already partly happened is
    // what makes the day view look real at any hour.
    const history = [APPOINTMENT_STATUSES.COMPLETED, APPOINTMENT_STATUSES.CHECKED_IN];
    for (let i = 0; i < history.length && i < past.length; i += 1) {
      await place(doctor, today, past[i].startTime, past[i].endTime, history[i]);
    }

    // Later today, when the clinic is still open.
    if (upcoming.length) {
      await place(
        doctor,
        today,
        upcoming[0].startTime,
        upcoming[0].endTime,
        APPOINTMENT_STATUSES.SCHEDULED
      );
    }

    const tomorrowSlots = generateSlots(doctor, tomorrow);
    const planned = [
      APPOINTMENT_STATUSES.SCHEDULED,
      APPOINTMENT_STATUSES.SCHEDULED,
      APPOINTMENT_STATUSES.CANCELLED,
    ];
    for (let i = 0; i < planned.length && i < tomorrowSlots.length; i += 1) {
      await place(doctor, tomorrow, tomorrowSlots[i].startTime, tomorrowSlots[i].endTime, planned[i]);
    }
  }

  return created;
}

async function seed() {
  if (process.env.NODE_ENV === "production") {
    console.error("Refusing to seed in production.");
    process.exit(1);
  }

  await connectDB();

  const password = process.env.SEED_PASSWORD || "Demo@1234";
  const passwordHash = await User.hashPassword(password);

  await Promise.all([
    User.deleteMany({}),
    Department.deleteMany({}),
    Doctor.deleteMany({}),
    Patient.deleteMany({}),
    Counter.deleteMany({}),
    Appointment.deleteMany({}),
  ]);

  // Builds the unique partial index before anything is inserted, so the
  // double-booking guard is provably in place rather than assumed.
  await Appointment.syncIndexes();

  const users = await User.insertMany([
    ...ROLE_LIST.map((role) => ({
      name: DEMO_NAMES[role],
      username: role,
      passwordHash,
      role,
      active: true,
    })),
    { ...SECOND_DOCTOR, passwordHash, active: true },
  ]);

  const departments = await Department.insertMany(DEPARTMENTS);

  const today = todayInClinic();
  const tomorrow = addDays(today, 1);
  const coverDays = [weekdayOf(today), weekdayOf(tomorrow)];

  const doctorUser = users.find((u) => u.username === ROLES.DOCTOR);
  const secondDoctorUser = users.find((u) => u.username === SECOND_DOCTOR.username);

  const [cardiologist, paediatrician] = await Doctor.create([
    {
      user: doctorUser._id,
      department: departments[1]._id,
      specialization: "Interventional Cardiology",
      consultationFee: 3500,
      slotMinutes: 30,
      availability: availabilityFor(
        ["monday", "wednesday", "friday"],
        "09:00",
        "13:00",
        coverDays
      ),
    },
    {
      user: secondDoctorUser._id,
      department: departments[2]._id,
      specialization: "General Paediatrics",
      consultationFee: 2500,
      slotMinutes: 20,
      availability: availabilityFor(
        ["tuesday", "thursday", "saturday"],
        "14:00",
        "17:00",
        coverDays
      ),
    },
  ]);

  // Sequential so patient IDs land in a predictable order for the demo.
  const patients = [];
  for (const [firstName, lastName, dob, gender, phone, bloodGroup, address] of PATIENTS) {
    const seq = await Counter.next("patientId");
    const patient = await Patient.create({
      patientId: `PT-${String(seq).padStart(4, "0")}`,
      firstName,
      lastName,
      dob: new Date(dob),
      gender,
      phone,
      bloodGroup,
      address,
      email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@example.com`,
      emergencyContact: { name: "Emergency Contact", phone: "0770000000" },
    });
    patients.push(patient);
  }

  const appointments = await seedAppointments({
    patients,
    doctors: [cardiologist, paediatrician],
    createdBy: users.find((u) => u.role === ROLES.RECEPTIONIST),
    today,
    tomorrow,
  });

  console.log("\nSeeded users (fake data only):\n");
  console.log("  username      | password      | role");
  console.log("  --------------|---------------|-------------");
  for (const role of ROLE_LIST) {
    console.log(`  ${role.padEnd(13)} | ${password.padEnd(13)} | ${role}`);
  }

  console.log(`  ${SECOND_DOCTOR.username.padEnd(13)} | ${password.padEnd(13)} | doctor`);

  console.log(`\n  ${departments.length} departments`);
  console.log(`  2 doctor profiles (${doctorUser.name} - Cardiology, ${secondDoctorUser.name} - Paediatrics)`);
  console.log(`  ${PATIENTS.length} patients (PT-0001 to PT-${String(PATIENTS.length).padStart(4, "0")})`);
  console.log(`  ${appointments.length} appointments (${today} and ${tomorrow})\n`);

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
