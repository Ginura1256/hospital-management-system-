require("dotenv").config();
const mongoose = require("mongoose");
const { connectDB } = require("./config/db");
const User = require("./models/User");
const Department = require("./models/Department");
const Doctor = require("./models/Doctor");
const Patient = require("./models/Patient");
const Counter = require("./models/Counter");
const Appointment = require("./models/Appointment");
const MedicalRecord = require("./models/MedicalRecord");
const LabTest = require("./models/LabTest");
const LabRequest = require("./models/LabRequest");
const Medicine = require("./models/Medicine");
const Dispensing = require("./models/Dispensing");
const Invoice = require("./models/Invoice");
const Employee = require("./models/Employee");
const Ward = require("./models/Ward");
const Bed = require("./models/Bed");
const Admission = require("./models/Admission");
// AuditLog is deliberately not required here. The log is append-only, and the
// seed honours that too: reseeding clears every other collection but leaves
// the history of who did what untouched.
const { LAB_STATUSES } = require("./constants/lab");
const { ROLES } = require("./constants/roles");
const { RECORD_STATUSES } = require("./constants/medicalRecord");
const { APPOINTMENT_STATUSES } = require("./constants/appointment");
const {
  todayInClinic,
  weekdayOf,
  nowMinutesInClinic,
  toMinutes,
  clinicMidnight,
} = require("./utils/datetime");

// =============================================================================
// DEMO DATA ONLY. Every person, phone number, email and address in this file
// is invented. Phone numbers use the impossible "+94 00" prefix and emails use
// example.com, a domain reserved for documentation, so nothing here can reach
// a real person. Never put real patient data in this file.
//
// The demo accounts all share SEED_PASSWORD. They exist for demonstration and
// must be changed (reseed with a new SEED_PASSWORD) before any real use.
// =============================================================================

// ------------------------------------------------------------------- the guard

// The seed empties every collection it touches. It refuses to do that to any
// database that is not on this machine, or in production, unless --force is
// given: pointing .env at Atlas must not make an absent-minded `npm run seed`
// wipe the live demo.
function describeTarget(uri) {
  const m = String(uri || "").match(/^(mongodb(?:\+srv)?):\/\/(?:[^@/]*@)?([^/?]+)(?:\/([^?]*))?/);
  const host = m ? m[2] : "(unparseable)";
  const db = (m && m[3]) || "test";
  const isLocal = Boolean(m) && m[1] === "mongodb" && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
  return { host, db, isLocal };
}

function guard() {
  const force = process.argv.includes("--force");
  const target = describeTarget(process.env.MONGO_URI);
  const isProd = process.env.NODE_ENV === "production";

  if ((isProd || !target.isLocal) && !force) {
    console.error("\nRefusing to seed.\n");
    console.error(`  Target database : "${target.db}" on ${target.host}`);
    if (isProd) console.error("  NODE_ENV        : production");
    if (!target.isLocal) console.error("  This database is not on this computer (for example MongoDB Atlas).");
    console.error("\n  Seeding DELETES every patient, appointment, record, invoice and admission");
    console.error("  in that database and replaces them with demo data. The audit log is kept.\n");
    console.error("  If that is really what you want:  npm run seed -- --force\n");
    process.exit(1);
  }

  return target;
}

// ------------------------------------------------------------------ fixed data

const DEPARTMENTS = [
  { name: "General Medicine", description: "Outpatient consultations and general care" },
  { name: "Cardiology", description: "Heart and vascular conditions" },
  { name: "Paediatrics", description: "Care for infants, children and adolescents" },
  { name: "Orthopaedics", description: "Bones, joints and musculoskeletal injuries" },
];

// One login per role. The names say which role they are, so nobody mistakes a
// demo account for a person.
const STAFF_USERS = [
  ["admin", "Alice Admin", ROLES.ADMIN],
  ["nurse", "Nimal Nurse", ROLES.NURSE],
  ["receptionist", "Rita Reception", ROLES.RECEPTIONIST],
  ["lab", "Lahiru Lab", ROLES.LAB],
  ["pharmacist", "Priya Pharmacy", ROLES.PHARMACIST],
  ["accountant", "Asela Accounts", ROLES.ACCOUNTANT],
];

// Six doctors across the four departments. Every doctor profile needs its own
// login; "doctor" is the one the demo script uses, "doctor2" the second.
// Clinic hours all start at 08:00 or later: the dedicated case visits below use
// 07:30, so they can never collide with a generated slot.
// [username, name, department index, specialization, fee (Rs), slot minutes, weekdays, start, end, always works today]
const WEEKDAYS_MON_SAT = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const DOCTORS = [
  ["doctor", "Dr. David Perera", 1, "Interventional Cardiology", 3500, 30, WEEKDAYS_MON_SAT, "08:30", "12:30", true],
  ["doctor2", "Dr. Niluka Senanayake", 2, "General Paediatrics", 2500, 20, ["monday", "tuesday", "thursday", "friday", "saturday"], "14:00", "17:00", true],
  ["doctor3", "Dr. Ruwan Jayasinghe", 0, "General Medicine", 2000, 15, ["monday", "tuesday", "wednesday", "thursday", "friday"], "08:00", "12:00", false],
  ["doctor4", "Dr. Malini Fonseka", 0, "Family Medicine", 2000, 15, ["tuesday", "thursday", "saturday"], "13:00", "17:00", false],
  ["doctor5", "Dr. Chaminda Ratnayake", 1, "Clinical Cardiology", 4000, 30, ["wednesday", "friday"], "09:00", "13:00", false],
  ["doctor6", "Dr. Ishara Wijeratne", 3, "Orthopaedic Surgery", 3000, 20, ["monday", "wednesday", "friday"], "14:00", "17:00", false],
];

// 25 invented patients. Realistic names so the demo reads naturally; every
// contact detail is unmistakably fake. Indexes matter: the cases below refer
// to patients by position.
// [firstName, lastName, dob, gender, bloodGroup, town]
const PATIENTS = [
  ["Kamal", "Fernando", "1971-04-12", "male", "A+", "Colombo 03"],          // 0  draft (doctor), admission requested
  ["Shanika", "Jayawardena", "1995-09-30", "female", "O-", "Kadawatha"],
  ["Ruwan", "Silva", "1979-01-22", "male", "B+", "Negombo"],
  ["Dilani", "Rajapaksa", "2001-07-05", "female", "AB+", "Kurunegala"],
  ["Mohamed", "Rizwan", "1966-11-18", "male", "O+", "Kandy"],              // 4  hypertension
  ["Tharushi", "Perera", "2015-03-09", "female", "A-", "Matara"],          // 5  tonsillitis (child)
  ["Nuwan", "Bandara", "1992-06-27", "male", "B-", "Gampaha"],             // 6  knee sprain
  ["Ayesha", "Careem", "1984-12-02", "female", "AB-", "Colombo 06"],
  ["Sunil", "Gunasekara", "1958-08-14", "male", "O+", "Jaffna"],           // 8  diabetes
  ["Hiruni", "Wickramasinghe", "1990-02-21", "female", "A+", "Galle"],     // 9  dengue (discharged, unbilled)
  ["Chamari", "Dissanayake", "1987-05-16", "female", "B+", "Anuradhapura"],
  ["Pradeep", "Kumara", "1983-10-03", "male", "O+", "Ratnapura"],          // 11 gastritis
  ["Lakshman", "Herath", "1955-03-28", "male", "A+", "Badulla"],           // 12 angina, admitted
  ["Senuli", "Abeysekara", "2024-08-11", "female", "O+", "Panadura"],      // 13 bronchiolitis (infant)
  ["Dinuka", "Weerasinghe", "2019-12-01", "male", "B+", "Moratuwa"],       // 14 draft (doctor2, child)
  ["Fathima", "Nazeer", "1998-01-19", "female", "A-", "Beruwala"],
  ["Kasun", "Ranasinghe", "1989-07-07", "male", "AB+", "Kegalle"],
  ["Nadeesha", "Samarasinghe", "1976-09-25", "female", "O-", "Chilaw"],
  ["Tharindu", "Mendis", "2003-04-30", "male", "B-", "Horana"],
  ["Gayani", "Liyanage", "1969-06-14", "female", "A+", "Matale"],
  ["Ravi", "Shanmugam", "1961-02-08", "male", "O+", "Trincomalee"],
  ["Iresha", "Kulatunga", "1993-11-11", "female", "B+", "Avissawella"],
  ["Sahan", "Pathirana", "2000-08-22", "male", "A-", "Ambalangoda"],       // 22-24: registered this week,
  ["Madhavi", "Ekanayake", "1997-03-03", "female", "AB-", "Hambantota"],   //        so they only have
  ["Janaka", "Amarasinghe", "1980-12-19", "male", "O+", "Puttalam"],       //        today/future visits
];
const NEW_PATIENTS_FROM = 22;

const LAB_TESTS = [
  ["Full Blood Count", "FBC", 1200, "blood", "Hb 13-17 g/dL, WBC 4-11 x10^9/L, Platelets 150-400 x10^9/L"],
  ["Fasting Blood Sugar", "FBS", 450, "blood", "70-100 mg/dL"],
  ["Lipid Profile", "LIPID", 2800, "blood", "Total cholesterol < 200 mg/dL"],
  ["Liver Function Test", "LFT", 3200, "blood", "ALT 7-56 U/L, AST 10-40 U/L"],
  ["Renal Function Test", "RFT", 2900, "blood", "Creatinine 0.7-1.3 mg/dL"],
  ["Urine Full Report", "UFR", 650, "urine", "No protein, no glucose"],
  ["C-Reactive Protein", "CRP", 1800, "blood", "< 5 mg/L"],
  ["Thyroid Stimulating Hormone", "TSH", 2400, "blood", "0.4-4.0 mIU/L"],
];

// 15 medicines. The last three are deliberate alert cases: low stock,
// expiring within 30 days (still dispensable), and already expired.
// [name, generic, form, strength, unit price (Rs), quantity, reorder level, batch, expiry in days]
const MEDICINES = [
  ["Paracetamol", "Paracetamol", "tablet", "500 mg", 5, 1200, 200, "PCM-2291", 420],
  ["Amoxicillin", "Amoxicillin", "capsule", "250 mg", 14, 480, 100, "AMX-1180", 300],
  ["Atenolol", "Atenolol", "tablet", "25 mg", 9, 360, 80, "ATN-7741", 540],
  ["Amlodipine", "Amlodipine", "tablet", "5 mg", 11, 540, 100, "AML-3320", 610],
  ["Losartan", "Losartan potassium", "tablet", "50 mg", 13, 420, 90, "LOS-5108", 480],
  ["Aspirin", "Acetylsalicylic acid", "tablet", "75 mg", 4, 900, 150, "ASP-5512", 480],
  ["Metformin", "Metformin HCl", "tablet", "500 mg", 7, 760, 150, "MET-2043", 395],
  ["Glibenclamide", "Glibenclamide", "tablet", "5 mg", 6, 380, 80, "GLB-7720", 450],
  ["Omeprazole", "Omeprazole", "capsule", "20 mg", 16, 310, 60, "OMP-8890", 350],
  ["Salbutamol Inhaler", "Salbutamol", "inhaler", "100 mcg", 950, 45, 10, "SAL-1107", 330],
  ["Cetirizine", "Cetirizine", "tablet", "10 mg", 6, 620, 120, "CTZ-6654", 500],
  ["Diclofenac Gel", "Diclofenac diethylamine", "cream", "1%", 420, 70, 15, "DCF-3391", 365],
  ["Ceftriaxone", "Ceftriaxone", "injection", "1 g", 480, 8, 25, "CFT-9031", 260],
  ["Ibuprofen", "Ibuprofen", "tablet", "400 mg", 8, 280, 60, "IBU-4417", 18],
  ["Cough Syrup", "Dextromethorphan", "syrup", "100 ml", 320, 60, 20, "DXM-2250", -12],
];

// [name, type, department index or null, rupees per night, bed prefix, beds, beds out of service]
const WARDS = [
  ["General Ward", "general", 0, 2500, "G", 8, []],
  ["Intensive Care Unit", "icu", null, 15000, "I", 4, ["I-04"]],
  ["Paediatric Ward", "paediatric", 2, 3000, "P", 4, []],
];

// Eight people on the payroll. Seven are linked to logins; the porter has none,
// as a porter would not. The admin login stands for a system account, the usual
// reason a login exists with no person behind it.
// [firstName, lastName, jobTitle, department index or null, joinDate, username or null]
const EMPLOYEES = [
  ["Asela", "Fernando", "Accounts Officer", null, "2021-03-01", "accountant"],
  ["David", "Perera", "Consultant Cardiologist", 1, "2019-07-15", "doctor"],
  ["Niluka", "Senanayake", "Consultant Paediatrician", 2, "2020-11-02", "doctor2"],
  ["Nimal", "Bandara", "Staff Nurse", 0, "2022-01-10", "nurse"],
  ["Rita", "Gunasekara", "Front Desk Officer", null, "2023-05-22", "receptionist"],
  ["Lahiru", "Wijesinghe", "Medical Laboratory Technologist", null, "2021-09-13", "lab"],
  ["Priya", "Jayawardena", "Pharmacist", null, "2022-06-01", "pharmacist"],
  ["Sunil", "Rathnayake", "Hospital Porter", 3, "2024-02-19", null],
];

// The eight finished consultations. Five outpatient visits that get invoices,
// and three that led to admission. Each has prescriptions and lab results.
// Fake clinical detail only.
//   lab: [test code, result value, unit, flag, notes] ; status defaults to resulted
//   dispense: which prescription lines the pharmacy has already handed over
const CASES = [
  {
    key: "knee", doctor: "doctor6", patient: 6, daysAgo: 8, bill: "unpaid",
    chiefComplaint: "Right knee pain and swelling after a football tackle three days ago",
    vitals: { bloodPressure: "122/78", pulse: 76, temperature: 36.7, weight: 74, height: 176, spo2: 99 },
    diagnosis: "Grade I medial collateral ligament sprain, right knee",
    clinicalNotes: "Tender over medial joint line, no effusion, stable on stress testing.",
    treatmentPlan: "Rest, ice, compression. Analgesia. Physiotherapy referral. Review in two weeks.",
    prescriptions: [
      { medicineName: "Ibuprofen", dose: "400 mg", frequency: "Three times daily after food", durationDays: 5, instructions: "Stop if stomach pain" },
      { medicineName: "Diclofenac Gel", dose: "Thin layer", frequency: "Three times daily", durationDays: 10, instructions: "External use only" },
    ],
    lab: [["CRP", "3", "mg/L", "normal", "No significant inflammation."]],
    dispense: [0],
  },
  {
    key: "hypertension", doctor: "doctor5", patient: 4, daysAgo: 6, bill: "paid-card",
    chiefComplaint: "Routine review, on treatment for hypertension, occasional headaches",
    vitals: { bloodPressure: "148/92", pulse: 80, temperature: 36.6, weight: 82, height: 170, spo2: 98 },
    diagnosis: "Essential hypertension, suboptimally controlled",
    clinicalNotes: "Home readings 140-150 systolic. Adherent to amlodipine. No end-organ symptoms.",
    treatmentPlan: "Add losartan. Low-salt diet. Recheck renal function and potassium in two weeks.",
    prescriptions: [
      { medicineName: "Amlodipine", dose: "5 mg", frequency: "Once daily", durationDays: 30, instructions: "Evening dose" },
      { medicineName: "Losartan", dose: "50 mg", frequency: "Once daily", durationDays: 30, instructions: "Morning dose" },
    ],
    lab: [
      ["RFT", "1.0", "mg/dL", "normal", "Creatinine within range."],
      ["LIPID", "238", "mg/dL", "abnormal", "Total cholesterol raised."],
    ],
    dispense: [0, 1],
  },
  {
    key: "diabetes", doctor: "doctor4", patient: 8, daysAgo: 5, bill: "paid-cash-today",
    chiefComplaint: "Diabetes review, increased thirst for two weeks",
    vitals: { bloodPressure: "136/84", pulse: 78, temperature: 36.8, weight: 88, height: 168, spo2: 98 },
    diagnosis: "Type 2 diabetes mellitus, poorly controlled",
    clinicalNotes: "Fasting sugars above target on home monitoring. Feet intact. No hypoglycaemia.",
    treatmentPlan: "Increase metformin, add glibenclamide. Diet counselling. Review in one month.",
    prescriptions: [
      { medicineName: "Metformin", dose: "500 mg", frequency: "Twice daily with meals", durationDays: 30, instructions: "" },
      { medicineName: "Glibenclamide", dose: "5 mg", frequency: "Once daily with breakfast", durationDays: 30, instructions: "Do not skip meals" },
    ],
    lab: [
      ["FBS", "162", "mg/dL", "abnormal", "Above target."],
      ["UFR", "Glucose 1+", "", "abnormal", "Glycosuria, no protein."],
    ],
    dispense: [0, 1],
  },
  {
    key: "tonsillitis", doctor: "doctor2", patient: 5, daysAgo: 3, bill: "partial",
    chiefComplaint: "Fever and sore throat for three days",
    vitals: { bloodPressure: "100/64", pulse: 104, temperature: 38.3, weight: 31, height: 134, spo2: 98 },
    diagnosis: "Acute bacterial tonsillitis",
    clinicalNotes: "Tonsils inflamed with exudate. Tender cervical nodes. Chest clear.",
    treatmentPlan: "Antibiotic for five days, antipyretic as needed. Return if unable to swallow.",
    prescriptions: [
      { medicineName: "Amoxicillin", dose: "250 mg", frequency: "Three times daily", durationDays: 5, instructions: "Finish the course" },
      { medicineName: "Paracetamol", dose: "250 mg", frequency: "Every 6 hours if fever", durationDays: 3, instructions: "Not more than 4 doses a day" },
    ],
    lab: [
      ["FBC", "WBC 14.2", "x10^9/L", "abnormal", "Neutrophil leucocytosis."],
      ["CRP", "", "", "", "", "cancelled"],
    ],
    dispense: [0],
  },
  {
    key: "gastritis", doctor: "doctor3", patient: 11, daysAgo: 2, bill: "unpaid",
    chiefComplaint: "Burning upper abdominal pain after meals for a month",
    vitals: { bloodPressure: "126/80", pulse: 74, temperature: 36.6, weight: 71, height: 172, spo2: 99 },
    diagnosis: "Gastritis",
    clinicalNotes: "Epigastric tenderness, no guarding. No alarm features.",
    treatmentPlan: "Proton pump inhibitor for two weeks. Avoid NSAIDs and late meals.",
    prescriptions: [
      { medicineName: "Omeprazole", dose: "20 mg", frequency: "Once daily before breakfast", durationDays: 14, instructions: "" },
    ],
    lab: [["LFT", "ALT 28", "U/L", "normal", "Liver enzymes normal."]],
    dispense: [],
  },
  {
    key: "dengue", doctor: "doctor3", patient: 9, daysAgo: 4, inpatient: true,
    chiefComplaint: "High fever, body aches and vomiting for four days",
    vitals: { bloodPressure: "100/64", pulse: 108, temperature: 38.9, weight: 61, height: 164, spo2: 97 },
    diagnosis: "Dengue fever with warning signs",
    clinicalNotes: "Persistent vomiting, abdominal tenderness. Platelets falling. Needs monitoring and fluids.",
    treatmentPlan: "Admit. IV fluids, platelet count twice daily, paracetamol only, no NSAIDs.",
    prescriptions: [
      { medicineName: "Paracetamol", dose: "500 mg", frequency: "Every 6 hours", durationDays: 5, instructions: "Not more than 4 doses a day" },
    ],
    lab: [
      ["FBC", "Platelets 62", "x10^9/L", "critical", "Thrombocytopenia."],
      ["LFT", "ALT 112", "U/L", "abnormal", "Raised transaminases, consistent with dengue."],
    ],
    dispense: [0],
  },
  {
    key: "angina", doctor: "doctor", patient: 12, daysAgo: 1, inpatient: true,
    chiefComplaint: "Chest tightness at rest this morning, lasting 20 minutes",
    vitals: { bloodPressure: "152/90", pulse: 88, temperature: 36.7, weight: 79, height: 169, spo2: 97 },
    diagnosis: "Unstable angina, for observation",
    clinicalNotes: "Pain settled. No ECG changes on arrival. Needs serial monitoring.",
    treatmentPlan: "Admit for observation. Aspirin, beta blocker. Repeat ECG and bloods.",
    prescriptions: [
      { medicineName: "Aspirin", dose: "75 mg", frequency: "Once daily", durationDays: 30, instructions: "After food" },
      { medicineName: "Atenolol", dose: "25 mg", frequency: "Once daily", durationDays: 30, instructions: "Morning" },
    ],
    lab: [
      ["LIPID", "251", "mg/dL", "abnormal", "Raised total cholesterol."],
      ["FBC", "Hb 14.1", "g/dL", "normal", "Normal blood count."],
    ],
    dispense: [],
  },
  {
    key: "bronchiolitis", doctor: "doctor2", patient: 13, daysAgo: 2, inpatient: true,
    chiefComplaint: "Wheeze and poor feeding for two days",
    vitals: { pulse: 150, temperature: 37.9, weight: 9, spo2: 93 },
    diagnosis: "Acute bronchiolitis",
    clinicalNotes: "Subcostal recession, feeding less than half of usual amount.",
    treatmentPlan: "Admit for oxygen and feeding support. Review daily.",
    prescriptions: [
      { medicineName: "Paracetamol", dose: "120 mg", frequency: "Every 6 hours if fever", durationDays: 3, instructions: "Weight-based dose" },
    ],
    lab: [
      ["FBC", "WBC 9.8", "x10^9/L", "normal", "No leucocytosis."],
      ["CRP", "4", "mg/L", "normal", "Viral picture."],
    ],
    dispense: [],
  },
];

// Today's two open consultations, one per demo doctor. The first is where the
// demo requests admission and orders tests; both feed the lab worklist.
const DRAFTS = {
  doctor: {
    patient: 0,
    chiefComplaint: "Palpitations and dizziness since this morning",
    vitals: { bloodPressure: "138/86", pulse: 112, temperature: 36.8, weight: 77, height: 171, spo2: 97 },
    clinicalNotes: "Irregularly irregular pulse. Awaiting bloods.",
    lab: [["TSH", "requested", "urgent"], ["FBC", "sample_collected", "routine"]],
  },
  doctor2: {
    patient: 14,
    chiefComplaint: "Fever and ear pain for two days",
    vitals: { pulse: 118, temperature: 38.4, weight: 18, spo2: 98 },
    clinicalNotes: "Right tympanic membrane bulging.",
    lab: [["UFR", "requested", "routine"]],
  },
};

const REASONS = [
  "Routine follow-up",
  "Annual check-up",
  "Medication review",
  "New symptoms",
  "Test results review",
  "Post-discharge review",
];

// ---------------------------------------------------------------------- helpers

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// A Colombo wall-clock time `daysAgo` days back, as an instant.
function clinicTime(today, daysAgo, hh, mm = 0) {
  return new Date(clinicMidnight(addDays(today, -daysAgo)).getTime() + (hh * 60 + mm) * 60000);
}

// "+94 00 ..." does not exist: no Sri Lankan number starts with 00.
const fakePhone = (n) => `+94 00 000 ${String(n).padStart(4, "0")}`;
const fakeEmail = (first, last) => `${first}.${last}@example.com`.toLowerCase();

function endTimeFor(start, minutes) {
  const total = toMinutes(start) + minutes;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

// ------------------------------------------------------------------ the steps

async function seedPeople({ passwordHash, today }) {
  const tomorrow = addDays(today, 1);
  const departments = await Department.insertMany(DEPARTMENTS);

  const users = await User.insertMany([
    ...STAFF_USERS.map(([username, name, role]) => ({ username, name, role, passwordHash, active: true })),
    ...DOCTORS.map(([username, name]) => ({ username, name, role: ROLES.DOCTOR, passwordHash, active: true })),
  ]);
  const userBy = Object.fromEntries(users.map((u) => [u.username, u]));

  // The two demo doctors also work today and tomorrow whatever day the seed
  // runs, so the demo always has a clinic to show.
  const doctors = await Doctor.create(
    DOCTORS.map(([username, , dept, specialization, consultationFee, slotMinutes, days, startTime, endTime, always]) => {
      const workDays = always ? [...new Set([...days, weekdayOf(today), weekdayOf(tomorrow)])] : days;
      return {
        user: userBy[username]._id,
        department: departments[dept]._id,
        specialization,
        consultationFee,
        slotMinutes,
        availability: workDays.map((day) => ({ day, startTime, endTime })),
      };
    })
  );
  const doctorBy = Object.fromEntries(DOCTORS.map(([username], i) => [username, doctors[i]]));

  // Patients in one insert with their numbers already assigned, then the
  // counter set to match, so the next patient registered in the app is PT-0026.
  // Registration dates are spread over the last three months; the last three
  // registered this week.
  const patients = await Patient.insertMany(
    PATIENTS.map(([firstName, lastName, dob, gender, bloodGroup, town], i) => ({
      patientId: `PT-${String(i + 1).padStart(4, "0")}`,
      firstName,
      lastName,
      dob: new Date(dob),
      gender,
      bloodGroup,
      phone: fakePhone(1000 + i),
      email: fakeEmail(firstName, lastName),
      address: `No. ${10 + i}, Example Road, ${town}`,
      emergencyContact: { name: "Family contact (fictional)", phone: fakePhone(5000 + i) },
    }))
  );
  await Counter.findOneAndUpdate({ _id: "patientId" }, { $set: { seq: patients.length } }, { upsert: true });
  // Through the raw driver: Mongoose treats createdAt as immutable and silently
  // drops any update to it, even with timestamps turned off.
  await Patient.collection.bulkWrite(
    patients.map((p, i) => {
      const daysAgo = i >= NEW_PATIENTS_FROM ? 6 - (i - NEW_PATIENTS_FROM) * 2 : 95 - i * 3;
      const at = clinicTime(today, daysAgo, 9, 15);
      return { updateOne: { filter: { _id: p._id }, update: { $set: { createdAt: at, updatedAt: at } } } };
    })
  );

  return { departments, users, userBy, doctors, doctorBy, patients };
}

// Two weeks back and three days ahead, on each doctor's real clinic slots.
// Deterministic (no randomness), so the demo looks the same every time.
//   past days  completed, with every 10th visit a no-show and some cancelled
//   today      started slots completed, the latest one checked in, the rest scheduled
//   ahead      scheduled, with the odd cancellation
async function seedAppointments({ today, doctors, patients, receptionist }) {
  const { generateSlots } = require("./services/slot.service");
  const cutoff = nowMinutesInClinic();
  const rows = [];
  let n = 0;

  const draftPatientFor = {
    [String(doctors[0]._id)]: patients[DRAFTS.doctor.patient]._id,
    [String(doctors[1]._id)]: patients[DRAFTS.doctor2.patient]._id,
  };

  for (let offset = -14; offset <= 3; offset += 1) {
    const date = addDays(today, offset);
    const pool = offset < 0 ? patients.slice(0, NEW_PATIENTS_FROM) : patients;

    doctors.forEach((doctor, di) => {
      const slots = generateSlots(doctor, date);
      if (!slots.length) return;
      // Three visits a day per doctor, four today, spread across the session.
      const picks = [0, 2, 4, 6].slice(0, offset === 0 ? 4 : 3).map((k) => slots[k]).filter(Boolean);

      let checkedIn = false;
      picks.forEach((slot, pi) => {
        n += 1;
        let status;
        let patient = pool[(n * 7 + di) % pool.length]._id;

        if (offset < 0) {
          status = n % 10 === 0 ? APPOINTMENT_STATUSES.NO_SHOW : n % 13 === 0 ? APPOINTMENT_STATUSES.CANCELLED : APPOINTMENT_STATUSES.COMPLETED;
        } else if (offset > 0) {
          status = n % 9 === 0 ? APPOINTMENT_STATUSES.CANCELLED : APPOINTMENT_STATUSES.SCHEDULED;
        } else {
          const started = toMinutes(slot.startTime) <= cutoff;
          const nextStarted = picks[pi + 1] && toMinutes(picks[pi + 1].startTime) <= cutoff;
          // The latest started slot is the patient being seen now. Before the
          // session starts, the first slot stands for a patient who arrived early.
          const isCurrent = (started && !nextStarted) || (!checkedIn && pi === 0 && !started);
          status = started ? APPOINTMENT_STATUSES.COMPLETED : APPOINTMENT_STATUSES.SCHEDULED;
          if (isCurrent && !checkedIn) {
            status = APPOINTMENT_STATUSES.CHECKED_IN;
            checkedIn = true;
            // The demo doctors' current patients are the ones the demo script names.
            if (draftPatientFor[String(doctor._id)]) patient = draftPatientFor[String(doctor._id)];
          }
        }

        const released = status === APPOINTMENT_STATUSES.CANCELLED || status === APPOINTMENT_STATUSES.NO_SHOW;
        rows.push({
          patient,
          doctor: doctor._id,
          date,
          startTime: slot.startTime,
          endTime: slot.endTime,
          reason: REASONS[n % REASONS.length],
          status,
          isActive: !released,
          cancelReason: status === APPOINTMENT_STATUSES.CANCELLED ? "Patient rescheduled by phone" : "",
          createdBy: receptionist._id,
        });
      });
    });
  }

  return Appointment.insertMany(rows);
}

async function seedCatalogue(today) {
  const labTests = await LabTest.insertMany(
    LAB_TESTS.map(([name, code, price, sampleType, referenceRange]) => ({ name, code, price, sampleType, referenceRange }))
  );
  const medicines = await Medicine.insertMany(
    MEDICINES.map(([name, genericName, form, strength, unitPrice, quantity, reorderLevel, batchNo, days]) => ({
      name,
      genericName,
      form,
      strength,
      unitPrice,
      quantity,
      reorderLevel,
      batchNo,
      expiryDate: addDays(today, days),
    }))
  );
  return { labTests, medicines, testBy: Object.fromEntries(labTests.map((t) => [t.code, t])) };
}

// The eight finished consultations, each on its own visit at 07:30 (an early
// clinic slot no generated appointment uses), with lab results already back.
async function seedCases({ today, doctorBy, userBy, patients, testBy, labUser, receptionist }) {
  const out = {};
  for (const c of CASES) {
    const doctor = doctorBy[c.doctor];
    const author = userBy[c.doctor];
    const date = addDays(today, -c.daysAgo);
    const patient = patients[c.patient];

    const appointment = await Appointment.create({
      patient: patient._id,
      doctor: doctor._id,
      date,
      startTime: "07:30",
      endTime: endTimeFor("07:30", doctor.slotMinutes),
      reason: "Unwell, needs assessment",
      status: APPOINTMENT_STATUSES.COMPLETED,
      isActive: true,
      createdBy: receptionist._id,
    });

    const record = await MedicalRecord.create({
      chiefComplaint: c.chiefComplaint,
      vitals: c.vitals,
      diagnosis: c.diagnosis,
      clinicalNotes: c.clinicalNotes,
      treatmentPlan: c.treatmentPlan,
      prescriptions: c.prescriptions,
      status: RECORD_STATUSES.FINAL,
      patient: patient._id,
      doctor: doctor._id,
      appointment: appointment._id,
      visitDate: date,
      finalizedAt: clinicTime(today, c.daysAgo, 11),
      addenda: [],
      createdBy: author._id,
    });

    // Ordered during the visit, resulted later the same day.
    for (const [code, value, unit, flag, notes, state] of c.lab) {
      const test = testBy[code];
      const cancelled = state === "cancelled";
      await LabRequest.create({
        patient: patient._id,
        doctor: doctor._id,
        medicalRecord: record._id,
        test: test._id,
        priceAtRequest: test.price,
        priority: c.inpatient ? "urgent" : "routine",
        clinicalNote: c.chiefComplaint.slice(0, 120),
        status: cancelled ? LAB_STATUSES.CANCELLED : LAB_STATUSES.RESULTED,
        ...(cancelled
          ? { cancelReason: "Duplicate order" }
          : {
              collectedBy: labUser._id,
              collectedAt: clinicTime(today, c.daysAgo, 8, 15),
              resultValue: value,
              resultUnit: unit,
              resultNotes: notes,
              flag,
              resultedBy: labUser._id,
              resultedAt: clinicTime(today, c.daysAgo, 10, 30),
            }),
      });
    }

    out[c.key] = { record, case: c, patient, doctor, author };
  }
  return out;
}

// Today's open consultations, on the checked-in visits of the two demo doctors.
async function seedDrafts({ today, appointments, doctorBy, userBy, patients, testBy, labUser }) {
  const drafts = {};
  for (const [username, d] of Object.entries(DRAFTS)) {
    const doctor = doctorBy[username];
    const appointment = appointments.find(
      (a) => String(a.doctor) === String(doctor._id) && a.date === today && a.status === APPOINTMENT_STATUSES.CHECKED_IN
    );
    if (!appointment) continue;

    const record = await MedicalRecord.create({
      chiefComplaint: d.chiefComplaint,
      vitals: d.vitals,
      clinicalNotes: d.clinicalNotes,
      diagnosis: "",
      treatmentPlan: "",
      prescriptions: [],
      status: RECORD_STATUSES.DRAFT,
      patient: patients[d.patient]._id,
      doctor: doctor._id,
      appointment: appointment._id,
      visitDate: today,
      finalizedAt: null,
      addenda: [],
      createdBy: userBy[username]._id,
    });

    for (const [code, state, priority] of d.lab) {
      const test = testBy[code];
      await LabRequest.create({
        patient: record.patient,
        doctor: doctor._id,
        medicalRecord: record._id,
        test: test._id,
        priceAtRequest: test.price,
        priority,
        clinicalNote: d.chiefComplaint,
        status: state,
        ...(state === LAB_STATUSES.SAMPLE_COLLECTED && { collectedBy: labUser._id, collectedAt: new Date() }),
      });
    }
    drafts[username] = record;
  }
  return drafts;
}

// Through the real pharmacy service, so stock movements and Dispensing rows are
// produced exactly as the app produces them.
async function seedDispensing({ cases, medicines, pharmacist }) {
  const { dispense } = require("./services/pharmacy.service");
  let count = 0;
  for (const { record, case: c } of Object.values(cases)) {
    for (const lineIndex of c.dispense) {
      const line = record.prescriptions[lineIndex];
      const medicine = medicines.find((m) => m.name === line.medicineName);
      await dispense(
        {
          medicalRecord: String(record._id),
          prescriptionLineId: String(line._id),
          medicine: String(medicine._id),
          quantity: Math.min(30, Math.max(1, line.durationDays || 1)),
        },
        pharmacist
      );
      count += 1;
    }
  }
  return count;
}

// Invoices through the real invoice service, oldest visit first so the numbers
// run in date order. Dates are then moved back to the visit day so reports and
// the revenue chart show takings spread over the fortnight; one payment is
// today, so "Revenue today" is never zero.
async function seedInvoices({ today, cases, accountant }) {
  const invoiceService = require("./services/invoice.service");
  const billed = Object.values(cases)
    .filter((x) => x.case.bill)
    .sort((a, b) => b.case.daysAgo - a.case.daysAgo);

  const created = [];
  for (const { record, case: c } of billed) {
    const invoice = await invoiceService.create({ medicalRecord: String(record._id) }, accountant);
    const raisedAt = clinicTime(today, c.daysAgo, 11, 30);
    // Raw driver for the same reason as patients: createdAt is immutable to Mongoose.
    await Invoice.collection.updateOne({ _id: invoice._id }, { $set: { createdAt: raisedAt, updatedAt: raisedAt } });

    let paidAt = null;
    if (c.bill === "paid-card") {
      await invoiceService.addPayment(invoice._id, { amount: invoice.balance, method: "card", reference: "DEMO-CARD-0001" }, accountant);
      paidAt = clinicTime(today, c.daysAgo, 11, 40);
    } else if (c.bill === "paid-cash-today") {
      await invoiceService.addPayment(invoice._id, { amount: invoice.balance, method: "cash", reference: "" }, accountant);
      paidAt = new Date(Date.now() - 5 * 60000);
    } else if (c.bill === "partial") {
      await invoiceService.addPayment(invoice._id, { amount: Math.round(invoice.balance * 0.4), method: "cash", reference: "" }, accountant);
      paidAt = clinicTime(today, c.daysAgo, 11, 40);
    }
    if (paidAt) {
      await Invoice.collection.updateOne({ _id: invoice._id }, { $set: { "payments.0.receivedAt": paidAt } });
    }

    created.push(await invoiceService.getById(invoice._id));
  }
  return created;
}

async function seedWards(departments) {
  const wards = [];
  const beds = {};
  for (const [name, type, dept, dailyRate, prefix, count, broken] of WARDS) {
    const ward = await Ward.create({ name, type, department: dept === null ? null : departments[dept]._id, dailyRate });
    wards.push(ward);
    for (let i = 1; i <= count; i += 1) {
      const label = `${prefix}-${String(i).padStart(2, "0")}`;
      beds[label] = await Bed.create({ ward: ward._id, label, outOfService: broken.includes(label) });
      beds[label].wardDoc = ward;
    }
  }
  return { wards, beds };
}

function stayIn(bed, from, to = null) {
  return {
    _id: new mongoose.Types.ObjectId(),
    ward: bed.wardDoc._id,
    bed: bed._id,
    wardName: bed.wardDoc.name,
    bedLabel: bed.label,
    ratePerNight: bed.wardDoc.dailyRate,
    from,
    to,
  };
}

// One admission in each state, at fixed whole days back so the picture is the
// same at any hour:
//   ADM-0001 discharged: 1 night ICU then 2 nights General, NOT yet invoiced,
//            so "Create invoice" shows a bill with bed nights
//   ADM-0002 admitted, General Ward (the demo doctor's own inpatient)
//   ADM-0003 discharge ordered, Paediatric Ward
//   ADM-0004 requested from today's open consultation, waiting for a bed
async function seedAdmissions({ today, cases, drafts, beds, userBy, receptionist, nurse }) {
  const nextNo = async () => `ADM-${String(await Counter.next("admissionNo")).padStart(4, "0")}`;
  const base = (x) => ({ patient: x.record.patient, medicalRecord: x.record._id, doctor: x.doctor._id, requestedBy: x.author._id });
  const out = [];

  {
    const x = cases.dengue;
    const icu = stayIn(beds["I-01"], clinicTime(today, 4, 15), clinicTime(today, 3, 10));
    const general = stayIn(beds["G-01"], clinicTime(today, 3, 10), clinicTime(today, 1, 11));
    out.push(
      await Admission.create({
        ...base(x), admissionNo: await nextNo(), wardType: "icu", urgency: "urgent", status: "discharged",
        isActive: false, holdsBed: false, stays: [icu, general],
        requestedAt: clinicTime(today, 4, 12), admittedBy: receptionist._id, admittedAt: icu.from,
        dischargeOrderedBy: x.author._id, dischargeOrderedAt: clinicTime(today, 1, 9),
        dischargedBy: nurse._id, dischargedAt: general.to,
      })
    );
  }
  {
    const x = cases.angina;
    const stay = stayIn(beds["G-02"], clinicTime(today, 1, 13));
    out.push(
      await Admission.create({
        ...base(x), admissionNo: await nextNo(), wardType: "general", urgency: "urgent", status: "admitted",
        isActive: true, holdsBed: true, currentStay: stay, currentBed: stay.bed, currentWard: stay.ward,
        requestedAt: clinicTime(today, 1, 11, 30), admittedBy: receptionist._id, admittedAt: stay.from,
      })
    );
  }
  {
    const x = cases.bronchiolitis;
    const stay = stayIn(beds["P-01"], clinicTime(today, 2, 12));
    out.push(
      await Admission.create({
        ...base(x), admissionNo: await nextNo(), wardType: "paediatric", status: "discharge_ordered",
        isActive: true, holdsBed: true, currentStay: stay, currentBed: stay.bed, currentWard: stay.ward,
        requestedAt: clinicTime(today, 2, 11), admittedBy: receptionist._id, admittedAt: stay.from,
        dischargeOrderedBy: x.author._id, dischargeOrderedAt: clinicTime(today, 1, 18),
      })
    );
  }
  if (drafts.doctor) {
    const record = drafts.doctor;
    out.push(
      await Admission.create({
        admissionNo: await nextNo(), patient: record.patient, medicalRecord: record._id, doctor: record.doctor,
        wardType: "general", urgency: "urgent", status: "requested", isActive: true, holdsBed: false,
        requestedBy: userBy.doctor._id, requestedAt: new Date(),
      })
    );
  }
  return out;
}

async function seedEmployees({ departments, userBy }) {
  const employeeService = require("./services/employee.service");
  const employees = [];
  for (const [firstName, lastName, jobTitle, dept, joinDate, username] of EMPLOYEES) {
    employees.push(
      await employeeService.create({
        firstName,
        lastName,
        jobTitle,
        department: dept === null ? "" : String(departments[dept]._id),
        phone: fakePhone(9000 + employees.length),
        email: fakeEmail(firstName, lastName),
        joinDate,
        user: username ? String(userBy[username]._id) : "",
      })
    );
  }
  return employees;
}

// ------------------------------------------------------------------------ main

async function seed() {
  const target = guard();
  await connectDB();

  const password = process.env.SEED_PASSWORD || "Demo@1234";
  const passwordHash = await User.hashPassword(password);
  const today = todayInClinic();

  await Promise.all(
    [User, Department, Doctor, Patient, Counter, Appointment, MedicalRecord, LabTest, LabRequest,
      Medicine, Dispensing, Invoice, Employee, Ward, Bed, Admission].map((m) => m.deleteMany({}))
  );

  // Indexes first, so every uniqueness rule (one booking per slot, one invoice
  // per visit, one patient per bed...) is in force before any data goes in.
  for (const m of [Appointment, MedicalRecord, Dispensing, LabTest, Invoice, Employee, Admission, Bed, Ward]) {
    await m.syncIndexes();
  }

  const people = await seedPeople({ passwordHash, today });
  const { departments, userBy, doctors, doctorBy, patients } = people;
  const receptionist = userBy.receptionist;

  const appointments = await seedAppointments({ today, doctors, patients, receptionist });
  const { labTests, medicines, testBy } = await seedCatalogue(today);
  const cases = await seedCases({ today, doctorBy, userBy, patients, testBy, labUser: userBy.lab, receptionist });
  const drafts = await seedDrafts({ today, appointments, doctorBy, userBy, patients, testBy, labUser: userBy.lab });
  const dispensed = await seedDispensing({ cases, medicines, pharmacist: userBy.pharmacist });
  const invoices = await seedInvoices({ today, cases, accountant: userBy.accountant });
  const { wards, beds } = await seedWards(departments);
  const admissions = await seedAdmissions({ today, cases, drafts, beds, userBy, receptionist, nurse: userBy.nurse });
  const employees = await seedEmployees({ departments, userBy });

  const allAppointments = await Appointment.countDocuments();
  const finals = await MedicalRecord.countDocuments({ status: RECORD_STATUSES.FINAL });
  const draftCount = await MedicalRecord.countDocuments({ status: RECORD_STATUSES.DRAFT });
  const labCount = await LabRequest.countDocuments();

  console.log(`\nDemo data loaded into "${target.db}" on ${target.host} (fictional data only)\n`);
  console.log(`  ${departments.length} departments, ${doctors.length} doctors, ${patients.length} patients`);
  console.log(`  ${allAppointments} appointments (${addDays(today, -14)} to ${addDays(today, 3)})`);
  console.log(`  ${finals} finished consultations, ${draftCount} open today; ${labCount} lab requests`);
  console.log(`  ${labTests.length} lab tests, ${medicines.length} medicines (1 low stock, 1 expiring soon, 1 expired), ${dispensed} dispensings`);
  console.log(`  ${invoices.length} invoices (${invoices.map((i) => `${i.invoiceNo} ${i.status}`).join(", ")})`);
  console.log(`  ${wards.length} wards, ${Object.keys(beds).length} beds; ${admissions.length} admissions (${admissions.map((a) => `${a.admissionNo} ${a.status}`).join(", ")})`);
  console.log(`  ${employees.length} employees; audit log left untouched (append-only)`);

  console.log("\n  DEMO ACCOUNTS - for demonstration only. Change SEED_PASSWORD and reseed before any real use.\n");
  console.log("  username      role            password");
  console.log("  ------------  --------------  -------------");
  for (const [username, , role] of STAFF_USERS.slice(0, 1)) console.log(`  ${username.padEnd(12)}  ${role.padEnd(14)}  ${password}`);
  console.log(`  ${"doctor".padEnd(12)}  ${"doctor".padEnd(14)}  ${password}   (also doctor2 ... doctor6)`);
  for (const [username, , role] of STAFF_USERS.slice(1)) console.log(`  ${username.padEnd(12)}  ${role.padEnd(14)}  ${password}`);
  console.log("");

  await mongoose.disconnect();
}

seed().catch(async (err) => {
  console.error("Seed failed:", err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
