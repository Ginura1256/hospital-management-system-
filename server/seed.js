require("dotenv").config();
const mongoose = require("mongoose");
const { connectDB } = require("./config/db");
const User = require("./models/User");
const Department = require("./models/Department");
const Doctor = require("./models/Doctor");
const Patient = require("./models/Patient");
const Counter = require("./models/Counter");
const { ROLE_LIST, ROLES } = require("./constants/roles");

const DEMO_NAMES = {
  admin: "Alice Admin",
  doctor: "Dr. David Perera",
  nurse: "Nimal Nurse",
  receptionist: "Rita Reception",
  lab: "Lahiru Lab",
  pharmacist: "Priya Pharmacy",
  accountant: "Asela Accounts",
};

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
  ]);

  const users = await User.insertMany(
    ROLE_LIST.map((role) => ({
      name: DEMO_NAMES[role],
      username: role,
      passwordHash,
      role,
      active: true,
    }))
  );

  const departments = await Department.insertMany(DEPARTMENTS);

  const doctorUser = users.find((u) => u.role === ROLES.DOCTOR);
  await Doctor.create({
    user: doctorUser._id,
    department: departments[1]._id,
    specialization: "Interventional Cardiology",
    consultationFee: 3500,
    slotMinutes: 30,
    availability: [
      { day: "monday", startTime: "09:00", endTime: "13:00" },
      { day: "wednesday", startTime: "09:00", endTime: "13:00" },
      { day: "friday", startTime: "14:00", endTime: "18:00" },
    ],
  });

  // Sequential so patient IDs land in a predictable order for the demo.
  for (const [firstName, lastName, dob, gender, phone, bloodGroup, address] of PATIENTS) {
    const seq = await Counter.next("patientId");
    await Patient.create({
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
  }

  console.log("\nSeeded users (fake data only):\n");
  console.log("  username      | password      | role");
  console.log("  --------------|---------------|-------------");
  for (const role of ROLE_LIST) {
    console.log(`  ${role.padEnd(13)} | ${password.padEnd(13)} | ${role}`);
  }

  console.log(`\n  ${departments.length} departments`);
  console.log(`  1 doctor profile (${doctorUser.name} - Cardiology)`);
  console.log(`  ${PATIENTS.length} patients (PT-0001 to PT-${String(PATIENTS.length).padStart(4, "0")})\n`);

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
