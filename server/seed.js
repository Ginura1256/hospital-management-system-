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
const { ROLE_LIST, ROLES } = require("./constants/roles");
const { RECORD_STATUSES } = require("./constants/medicalRecord");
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

// Fake staff, eight people. Seven are linked by username to seeded logins; the
// porter has no login, as a porter would not. The admin login is left without
// an employee record on purpose: it stands for a system account, which is the
// usual reason a login exists with no person on the payroll behind it.
// [firstName, lastName, jobTitle, department index or null, phone, joinDate, username or null]
const EMPLOYEES = [
  ["Asela", "Fernando", "Accounts Officer", null, "0771000001", "2021-03-01", "accountant"],
  ["David", "Perera", "Consultant Cardiologist", 1, "0771000002", "2019-07-15", "doctor"],
  ["Niluka", "Senanayake", "Consultant Paediatrician", 2, "0771000003", "2020-11-02", "doctor2"],
  ["Nimal", "Bandara", "Staff Nurse", 0, "0771000004", "2022-01-10", "nurse"],
  ["Rita", "Gunasekara", "Front Desk Officer", null, "0771000005", "2023-05-22", "receptionist"],
  ["Lahiru", "Wijesinghe", "Medical Laboratory Technologist", null, "0771000006", "2021-09-13", "lab"],
  ["Priya", "Jayawardena", "Pharmacist", null, "0771000007", "2022-06-01", "pharmacist"],
  ["Sunil", "Rathnayake", "Hospital Porter", 3, "0771000008", "2024-02-19", null],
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
async function seedAppointments({ patients, doctors, createdBy, yesterday, today, tomorrow }) {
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
    // Yesterday is entirely in the past, so its slots exist whatever the clock
    // says. Today's history depends on how far into the day the seed runs, and
    // at 09:00 there is almost none; these keep the finished-visit count — and
    // therefore the billable visits — the same at any hour.
    const pastSlots = generateSlots(doctor, yesterday);
    for (let i = 0; i < 2 && i < pastSlots.length; i += 1) {
      await place(
        doctor,
        yesterday,
        pastSlots[i].startTime,
        pastSlots[i].endTime,
        APPOINTMENT_STATUSES.COMPLETED
      );
    }

    const todaySlots = generateSlots(doctor, today);
    const past = todaySlots.filter((s) => toMinutes(s.startTime) <= cutoff);
    const upcoming = todaySlots.filter((s) => toMinutes(s.startTime) > cutoff);

    // Earlier today: finished and in-progress visits. The API refuses to book
    // into the past, but seeding a day that has already partly happened is
    // what makes the day view look real at any hour. Two completed visits per
    // doctor, so there are enough finalised records to bill.
    const history = [
      APPOINTMENT_STATUSES.COMPLETED,
      APPOINTMENT_STATUSES.COMPLETED,
      APPOINTMENT_STATUSES.CHECKED_IN,
    ];
    let checkedIn = false;
    for (let i = 0; i < history.length && i < past.length; i += 1) {
      await place(doctor, today, past[i].startTime, past[i].endTime, history[i]);
      if (history[i] === APPOINTMENT_STATUSES.CHECKED_IN) checkedIn = true;
    }

    // Before the first slot of the day has started there is no past to put a
    // checked-in visit in, and without one there is no draft consultation, so
    // the lab worklist and the consultation screen have nothing to show. A
    // patient who has arrived early for a later slot is checked in exactly
    // like this, so the first upcoming slot takes that role instead.
    const later = [...upcoming];
    if (!checkedIn && later.length) {
      const slot = later.shift();
      await place(doctor, today, slot.startTime, slot.endTime, APPOINTMENT_STATUSES.CHECKED_IN);
    }

    // Later today, when the clinic is still open.
    if (later.length) {
      await place(
        doctor,
        today,
        later[0].startTime,
        later[0].endTime,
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

// Fake clinical detail only. Never seed real patient information.
// Split by status so a final appointment always gets a final template: pairing
// both lists by index would hand a completed visit the draft's empty diagnosis.
const FINAL_TEMPLATES = [
  {
    status: RECORD_STATUSES.FINAL,
    chiefComplaint: "Intermittent chest tightness on exertion for two weeks",
    vitals: { bloodPressure: "138/86", pulse: 82, temperature: 36.8, weight: 74, height: 171, spo2: 98 },
    diagnosis: "Stable angina, suspected",
    clinicalNotes:
      "Symptoms reproducible on moderate exertion, relieved by rest. Heart sounds normal, no murmur. ECG shows no acute change.",
    treatmentPlan: "Start antianginal therapy. Exercise ECG in two weeks. Advise on salt and activity.",
    prescriptions: [
      { medicineName: "Atenolol", dose: "25 mg", frequency: "Once daily", durationDays: 30, instructions: "Take in the morning" },
      { medicineName: "Aspirin", dose: "75 mg", frequency: "Once daily", durationDays: 30, instructions: "After food" },
    ],
    addendum: "Exercise ECG booked for the 14th. Patient informed by phone.",
  },
  {
    status: RECORD_STATUSES.FINAL,
    chiefComplaint: "Routine review, on treatment for hypertension",
    vitals: { bloodPressure: "126/80", pulse: 74, temperature: 36.6, weight: 68, height: 165, spo2: 99 },
    diagnosis: "Essential hypertension, controlled",
    clinicalNotes: "Blood pressure at target. No side effects reported. Adherent to medication.",
    treatmentPlan: "Continue current dose. Review in three months.",
    prescriptions: [
      { medicineName: "Amlodipine", dose: "5 mg", frequency: "Once daily", durationDays: 90, instructions: "Evening dose" },
    ],
  },
  {
    status: RECORD_STATUSES.FINAL,
    chiefComplaint: "Fever and sore throat for three days",
    vitals: { bloodPressure: "110/70", pulse: 96, temperature: 38.1, weight: 22, height: 118, spo2: 98 },
    diagnosis: "Acute tonsillitis",
    clinicalNotes: "Tonsils inflamed with exudate. Cervical nodes tender. Chest clear.",
    treatmentPlan: "Antibiotics for five days, antipyretics as needed. Review if fever persists.",
    prescriptions: [
      { medicineName: "Amoxicillin", dose: "250 mg", frequency: "Three times daily", durationDays: 5, instructions: "After meals" },
      { medicineName: "Paracetamol", dose: "250 mg", frequency: "As needed", durationDays: 3, instructions: "Maximum four doses a day" },
    ],
  },
];

const DRAFT_TEMPLATES = [
  {
    status: RECORD_STATUSES.DRAFT,
    chiefComplaint: "Persistent dry cough for ten days",
    vitals: { bloodPressure: "118/76", pulse: 88, temperature: 37.4, spo2: 97 },
    diagnosis: "",
    clinicalNotes: "Chest clear on auscultation. No fever at presentation.",
    treatmentPlan: "",
    prescriptions: [],
  },
];

// Records attach to appointments that are already finished or in progress:
// a completed visit carries a final record, a checked-in one an open draft.
async function seedRecords({ appointments, authorByDoctorId }) {
  // Round-robin across doctors. Appointments are created doctor by doctor, so
  // taking the first three completed ones would give every record to the first
  // doctor and hand the paediatric template to the cardiologist.
  const interleaveByDoctor = (list) => {
    const byDoctor = new Map();
    for (const appointment of list) {
      const key = String(appointment.doctor);
      if (!byDoctor.has(key)) byDoctor.set(key, []);
      byDoctor.get(key).push(appointment);
    }

    const queues = [...byDoctor.values()];
    const out = [];
    for (let round = 0; out.length < list.length; round += 1) {
      for (const queue of queues) {
        if (queue[round]) out.push(queue[round]);
      }
    }
    return out;
  };

  const completed = interleaveByDoctor(appointments.filter((a) => a.status === "completed"));
  const checkedIn = appointments.filter((a) => a.status === "checked_in");

  // Paired by status rather than by position, so a short list of past slots
  // early in the morning produces fewer records instead of mismatched ones.
  const targets = [
    ...completed.slice(0, FINAL_TEMPLATES.length).map((a, i) => [a, FINAL_TEMPLATES[i]]),
    ...checkedIn.slice(0, DRAFT_TEMPLATES.length).map((a, i) => [a, DRAFT_TEMPLATES[i]]),
  ];

  const created = [];

  for (const [appointment, template] of targets) {
    const { addendum, status, ...fields } = template;
    // The author is the doctor who saw the patient, not whoever ran the seed.
    const author = authorByDoctorId[String(appointment.doctor)];

    created.push(
      await MedicalRecord.create({
        ...fields,
        status,
        patient: appointment.patient,
        doctor: appointment.doctor,
        appointment: appointment._id,
        visitDate: appointment.date,
        finalizedAt: status === RECORD_STATUSES.FINAL ? new Date() : null,
        addenda:
          addendum && status === RECORD_STATUSES.FINAL
            ? [{ note: addendum, addedBy: author._id, addedAt: new Date() }]
            : [],
        createdBy: author._id,
      })
    );
  }

  return created;
}

const LAB_TESTS = [
  ["Full Blood Count", "FBC", 1200, "blood", "Hb 13-17 g/dL, WBC 4-11 x10^9/L"],
  ["Fasting Blood Sugar", "FBS", 450, "blood", "70-100 mg/dL"],
  ["Lipid Profile", "LIPID", 2800, "blood", "Total cholesterol < 200 mg/dL"],
  ["Liver Function Test", "LFT", 3200, "blood", "ALT 7-56 U/L, AST 10-40 U/L"],
  ["Renal Function Test", "RFT", 2900, "blood", "Creatinine 0.7-1.3 mg/dL"],
  ["Urine Full Report", "UFR", 650, "urine", "No protein, no glucose"],
  ["C-Reactive Protein", "CRP", 1800, "blood", "< 5 mg/L"],
  ["Thyroid Stimulating Hormone", "TSH", 2400, "blood", "0.4-4.0 mIU/L"],
];

// name, generic, form, strength, unitPrice, quantity, reorderLevel, batch, expiry offset in days
const MEDICINES = [
  ["Paracetamol", "Paracetamol", "tablet", "500 mg", 5, 1200, 200, "PCM-2291", 420],
  ["Amoxicillin", "Amoxicillin", "capsule", "250 mg", 14, 480, 100, "AMX-1180", 300],
  ["Atenolol", "Atenolol", "tablet", "25 mg", 9, 360, 80, "ATN-7741", 540],
  ["Amlodipine", "Amlodipine", "tablet", "5 mg", 11, 540, 100, "AML-3320", 610],
  ["Aspirin", "Acetylsalicylic acid", "tablet", "75 mg", 4, 900, 150, "ASP-5512", 480],
  ["Metformin", "Metformin HCl", "tablet", "500 mg", 7, 760, 150, "MET-2043", 395],
  ["Omeprazole", "Omeprazole", "capsule", "20 mg", 16, 310, 60, "OMP-8890", 350],
  ["Salbutamol Inhaler", "Salbutamol", "inhaler", "100 mcg", 950, 45, 10, "SAL-1107", 330],
  ["Cetirizine", "Cetirizine", "tablet", "10 mg", 6, 620, 120, "CTZ-6654", 500],
  // Deliberate alert cases, so the pharmacy badges have something to show.
  ["Ceftriaxone", "Ceftriaxone", "injection", "1 g", 480, 8, 25, "CFT-9031", 260],
  ["Ibuprofen", "Ibuprofen", "tablet", "400 mg", 8, 280, 60, "IBU-4417", 18],
  ["Cough Syrup", "Dextromethorphan", "syrup", "100 ml", 320, 60, 20, "DXM-2250", -12],
];

function expiryIn(days) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// Three requests in three different states, so the lab worklist tabs are all
// populated on a fresh seed.
async function seedLab({ tests, records, labUser }) {
  // A draft only, never a fallback to another record. Lab requests can only be
  // ordered while a consultation is a draft; putting a "requested" test on a
  // final record would be seed data the application could never produce.
  const draft = records.find((r) => r.status === RECORD_STATUSES.DRAFT);
  if (!draft) {
    console.warn("  (no draft consultation to attach worklist lab requests to)");
    return [];
  }

  const picks = [tests[0], tests[1], tests[6]];
  const states = [LAB_STATUSES.REQUESTED, LAB_STATUSES.SAMPLE_COLLECTED, LAB_STATUSES.RESULTED];
  const created = [];

  for (let i = 0; i < picks.length; i += 1) {
    const test = picks[i];
    const status = states[i];

    created.push(
      await LabRequest.create({
        patient: draft.patient,
        doctor: draft.doctor,
        medicalRecord: draft._id,
        test: test._id,
        priceAtRequest: test.price,
        priority: i === 2 ? "urgent" : "routine",
        clinicalNote: "Persistent cough, rule out infection",
        status,
        ...(status !== LAB_STATUSES.REQUESTED && {
          collectedBy: labUser._id,
          collectedAt: new Date(),
        }),
        ...(status === LAB_STATUSES.RESULTED && {
          resultValue: "8.4",
          resultUnit: "mg/L",
          resultNotes: "Mildly raised, consistent with a viral illness.",
          flag: "abnormal",
          resultedBy: labUser._id,
          resultedAt: new Date(),
        }),
      })
    );
  }

  // One resulted test on a finalised visit as well, so the first invoice has a
  // laboratory line and the bill shows more than a consultation fee.
  const billable = records.find((r) => r.status === RECORD_STATUSES.FINAL);
  if (billable) {
    created.push(
      await LabRequest.create({
        patient: billable.patient,
        doctor: billable.doctor,
        medicalRecord: billable._id,
        test: tests[2]._id,
        priceAtRequest: tests[2].price,
        priority: "routine",
        clinicalNote: "Baseline lipids before starting therapy",
        status: LAB_STATUSES.RESULTED,
        collectedBy: labUser._id,
        collectedAt: new Date(),
        resultValue: "214",
        resultUnit: "mg/dL",
        resultNotes: "Total cholesterol above target. Dietary advice given.",
        flag: "abnormal",
        resultedBy: labUser._id,
        resultedAt: new Date(),
      })
    );
  }

  return created;
}

// Dispenses one prescription line through the real pharmacy service, so the
// stock movement, the Dispensing row and the resulting pharmacy charge are
// produced by the code under test rather than written by hand.
async function seedDispensing({ records, medicines, pharmacistUser }) {
  const { dispense } = require("./services/pharmacy.service");

  const record = records.find(
    (r) => r.status === RECORD_STATUSES.FINAL && r.prescriptions?.length
  );
  if (!record) return [];

  const line = record.prescriptions[0];
  const medicine = medicines.find((m) => m.name === line.medicineName);
  if (!medicine) return [];

  await dispense(
    {
      medicalRecord: String(record._id),
      prescriptionLineId: String(line._id),
      medicine: String(medicine._id),
      quantity: line.durationDays || 10,
    },
    pharmacistUser
  );

  return Dispensing.find({ medicalRecord: record._id });
}

// Three invoices in three states, raised through the invoice service itself:
// the charge builder, the counters and the atomic payment all run exactly as
// they do in the application. One paid, one part-paid, one untouched.
async function seedInvoices({ records, accountantUser }) {
  const invoiceService = require("./services/invoice.service");

  const finals = records.filter((r) => r.status === RECORD_STATUSES.FINAL);
  const created = [];

  for (let i = 0; i < finals.length && i < 3; i += 1) {
    const invoice = await invoiceService.create(
      { medicalRecord: String(finals[i]._id) },
      accountantUser
    );

    if (i === 0) {
      // Settled in full.
      await invoiceService.addPayment(
        invoice._id,
        { amount: invoice.balance, method: "card", reference: "CARD-4417" },
        accountantUser
      );
    } else if (i === 1) {
      // Part-paid: enough to move it to "partial" and leave a real balance.
      await invoiceService.addPayment(
        invoice._id,
        { amount: Math.max(1, Math.round(invoice.balance * 0.4)), method: "cash", reference: "" },
        accountantUser
      );
    }

    created.push(await invoiceService.getById(invoice._id));
  }

  return created;
}

// --------------------------------------------------------------- admissions

// [name, type, department index or null, rupees per night, bed prefix, beds, beds out of service]
const WARDS = [
  ["General Ward", "general", 0, 2500, "G", 8, []],
  ["Intensive Care Unit", "icu", null, 15000, "I", 4, ["I-04"]],
  ["Paediatric Ward", "paediatric", 2, 3000, "P", 4, []],
];

async function seedWards(departments) {
  const wards = [];
  const beds = {};
  for (const [name, type, dept, dailyRate, prefix, count, broken] of WARDS) {
    const ward = await Ward.create({
      name,
      type,
      department: dept === null ? null : departments[dept]._id,
      dailyRate,
    });
    wards.push(ward);
    for (let i = 1; i <= count; i += 1) {
      const label = `${prefix}-${String(i).padStart(2, "0")}`;
      beds[label] = await Bed.create({ ward: ward._id, label, outOfService: broken.includes(label) });
      beds[label].wardDoc = ward;
    }
  }
  return { wards, beds };
}

// Fake inpatient consultations. Clinical text lives here, in the record, and
// never on the admission.
const INPATIENT_TEMPLATES = {
  dengue: {
    chiefComplaint: "High fever, body aches and vomiting for four days",
    vitals: { bloodPressure: "100/64", pulse: 108, temperature: 38.9, weight: 61, height: 164, spo2: 97 },
    diagnosis: "Dengue fever with warning signs",
    clinicalNotes: "Persistent vomiting, abdominal tenderness. Platelets falling. Needs monitoring and fluids.",
    treatmentPlan: "Admit. IV fluids, platelet count twice daily, paracetamol only, no NSAIDs.",
    prescriptions: [
      { medicineName: "Paracetamol", dose: "500 mg", frequency: "Every 6 hours", durationDays: 5, instructions: "Not more than 4 doses a day" },
    ],
  },
  pneumonia: {
    chiefComplaint: "Cough with fever and breathlessness for five days",
    vitals: { bloodPressure: "122/78", pulse: 102, temperature: 38.4, weight: 70, height: 172, spo2: 92 },
    diagnosis: "Community-acquired pneumonia",
    clinicalNotes: "Crackles right lower zone. Oxygen saturation 92% on air.",
    treatmentPlan: "Admit. Oxygen to keep saturation above 94%, IV antibiotics, chest X-ray.",
    prescriptions: [],
  },
  bronchiolitis: {
    chiefComplaint: "Wheeze and poor feeding for two days",
    vitals: { pulse: 150, temperature: 37.9, weight: 9, spo2: 93 },
    diagnosis: "Acute bronchiolitis",
    clinicalNotes: "Subcostal recession, feeding less than half of usual amount.",
    treatmentPlan: "Admit for oxygen and feeding support. Review daily.",
    prescriptions: [],
  },
};

// A Colombo wall-clock time `daysAgo` days back, as an instant.
function clinicTime(today, daysAgo, hh, mm = 0) {
  const { clinicMidnight } = require("./utils/datetime");
  return new Date(clinicMidnight(addDays(today, -daysAgo)).getTime() + (hh * 60 + mm) * 60000);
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

// One admission in each state. All past times are fixed whole days back, so
// the seed produces the same picture at any hour it is run:
//   ADM-0001 discharged       4 days ago: 1 night ICU, then 2 nights General,
//                             on a finished visit with NO invoice yet, so
//                             "Create invoice" shows a bill with bed nights
//   ADM-0002 admitted         yesterday, General Ward
//   ADM-0003 discharge ordered  2 days ago, Paediatric Ward
//   ADM-0004 requested        today's open consultation, waiting for a bed
async function seedAdmissions({ today, doctors, authorByDoctorId, patients, beds, draftRecord, receptionist, nurse }) {
  const [cardiologist, paediatrician] = doctors;
  const busy = new Set(draftRecord ? [String(draftRecord.patient)] : []);
  const pickPatient = () => {
    const p = [...patients].reverse().find((x) => !busy.has(String(x._id)));
    busy.add(String(p._id));
    return p;
  };

  // A finished visit for each inpatient: a completed appointment at a time no
  // other seeded appointment uses, and its final record.
  async function inpatientVisit(doctor, daysAgo, startTime, endTime, template) {
    const author = authorByDoctorId[String(doctor._id)];
    const date = addDays(today, -daysAgo);
    const patient = pickPatient();
    const appointment = await Appointment.create({
      patient: patient._id,
      doctor: doctor._id,
      date,
      startTime,
      endTime,
      reason: "Unwell, needs assessment",
      status: APPOINTMENT_STATUSES.COMPLETED,
      isActive: true,
      createdBy: receptionist._id,
    });
    const record = await MedicalRecord.create({
      ...INPATIENT_TEMPLATES[template],
      status: RECORD_STATUSES.FINAL,
      patient: patient._id,
      doctor: doctor._id,
      appointment: appointment._id,
      visitDate: date,
      finalizedAt: clinicTime(today, daysAgo, Number(startTime.slice(0, 2)) + 1),
      addenda: [],
      createdBy: author._id,
    });
    return { record, author };
  }

  const nextNo = async () => `ADM-${String(await Counter.next("admissionNo")).padStart(4, "0")}`;
  const created = [];

  // ADM-0001: discharged, with a transfer, ready to bill.
  {
    const { record, author } = await inpatientVisit(cardiologist, 4, "11:00", "11:30", "dengue");
    const icu = stayIn(beds["I-01"], clinicTime(today, 4, 15), clinicTime(today, 3, 10));
    const general = stayIn(beds["G-01"], clinicTime(today, 3, 10), clinicTime(today, 1, 11));
    created.push(
      await Admission.create({
        admissionNo: await nextNo(),
        patient: record.patient,
        medicalRecord: record._id,
        doctor: cardiologist._id,
        wardType: "icu",
        urgency: "urgent",
        status: "discharged",
        isActive: false,
        holdsBed: false,
        stays: [icu, general],
        requestedBy: author._id,
        requestedAt: clinicTime(today, 4, 12),
        admittedBy: receptionist._id,
        admittedAt: icu.from,
        dischargeOrderedBy: author._id,
        dischargeOrderedAt: clinicTime(today, 1, 9),
        dischargedBy: nurse._id,
        dischargedAt: general.to,
      })
    );
  }

  // ADM-0002: in a General Ward bed since yesterday.
  {
    const { record, author } = await inpatientVisit(cardiologist, 1, "12:30", "13:00", "pneumonia");
    const stay = stayIn(beds["G-02"], clinicTime(today, 1, 16));
    created.push(
      await Admission.create({
        admissionNo: await nextNo(),
        patient: record.patient,
        medicalRecord: record._id,
        doctor: cardiologist._id,
        wardType: "general",
        status: "admitted",
        isActive: true,
        holdsBed: true,
        currentStay: stay,
        currentBed: stay.bed,
        currentWard: stay.ward,
        requestedBy: author._id,
        requestedAt: clinicTime(today, 1, 13),
        admittedBy: receptionist._id,
        admittedAt: stay.from,
      })
    );
  }

  // ADM-0003: the doctor has said the child may go; the ward has not yet
  // completed the discharge.
  {
    const { record, author } = await inpatientVisit(paediatrician, 2, "16:00", "16:20", "bronchiolitis");
    const stay = stayIn(beds["P-01"], clinicTime(today, 2, 17));
    created.push(
      await Admission.create({
        admissionNo: await nextNo(),
        patient: record.patient,
        medicalRecord: record._id,
        doctor: paediatrician._id,
        wardType: "paediatric",
        status: "discharge_ordered",
        isActive: true,
        holdsBed: true,
        currentStay: stay,
        currentBed: stay.bed,
        currentWard: stay.ward,
        requestedBy: author._id,
        requestedAt: clinicTime(today, 2, 16, 30),
        admittedBy: receptionist._id,
        admittedAt: stay.from,
        dischargeOrderedBy: author._id,
        dischargeOrderedAt: clinicTime(today, 1, 18),
      })
    );
  }

  // ADM-0004: requested from today's open consultation, waiting for a bed.
  if (draftRecord) {
    created.push(
      await Admission.create({
        admissionNo: await nextNo(),
        patient: draftRecord.patient,
        medicalRecord: draftRecord._id,
        doctor: draftRecord.doctor,
        wardType: "general",
        urgency: "urgent",
        status: "requested",
        isActive: true,
        holdsBed: false,
        requestedBy: authorByDoctorId[String(draftRecord.doctor)]._id,
        requestedAt: new Date(),
      })
    );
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
    MedicalRecord.deleteMany({}),
    LabTest.deleteMany({}),
    LabRequest.deleteMany({}),
    Medicine.deleteMany({}),
    Dispensing.deleteMany({}),
    Invoice.deleteMany({}),
    Employee.deleteMany({}),
    Ward.deleteMany({}),
    Bed.deleteMany({}),
    Admission.deleteMany({}),
  ]);

  // Builds the unique partial index before anything is inserted, so the
  // double-booking guard is provably in place rather than assumed.
  await Appointment.syncIndexes();
  await MedicalRecord.syncIndexes();
  await Dispensing.syncIndexes();
  await LabTest.syncIndexes();
  // One invoice per visit, and unique invoice numbers.
  await Invoice.syncIndexes();
  // One employee per login.
  await Employee.syncIndexes();
  // One patient per bed, one active admission per patient and per visit.
  await Admission.syncIndexes();
  await Bed.syncIndexes();
  await Ward.syncIndexes();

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
  const yesterday = addDays(today, -1);
  // Availability is unioned with these weekdays so the demo always has slots on
  // the days it seeds, whatever day of the week it is run.
  const coverDays = [weekdayOf(yesterday), weekdayOf(today), weekdayOf(tomorrow)];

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
    yesterday,
    today,
    tomorrow,
  });

  const labTests = await LabTest.insertMany(
    LAB_TESTS.map(([name, code, price, sampleType, referenceRange]) => ({
      name,
      code,
      price,
      sampleType,
      referenceRange,
    }))
  );

  const medicines = await Medicine.insertMany(
    MEDICINES.map(
      ([name, genericName, form, strength, unitPrice, quantity, reorderLevel, batchNo, days]) => ({
        name,
        genericName,
        form,
        strength,
        unitPrice,
        quantity,
        reorderLevel,
        batchNo,
        expiryDate: expiryIn(days),
      })
    )
  );

  const records = await seedRecords({
    appointments,
    authorByDoctorId: {
      [String(cardiologist._id)]: doctorUser,
      [String(paediatrician._id)]: secondDoctorUser,
    },
  });

  const labRequests = await seedLab({
    tests: labTests,
    records,
    labUser: users.find((u) => u.role === ROLES.LAB),
  });

  const dispensings = await seedDispensing({
    records,
    medicines,
    pharmacistUser: users.find((u) => u.role === ROLES.PHARMACIST),
  });

  // Last: an invoice reads the charges that the three steps above produced.
  const invoices = await seedInvoices({
    records,
    accountantUser: users.find((u) => u.role === ROLES.ACCOUNTANT),
  });

  // Through the employee service, so EMP- numbers come from the counter and
  // the reference checks run exactly as they do for the admin screen.
  const employeeService = require("./services/employee.service");
  const employees = [];
  for (const [firstName, lastName, jobTitle, dept, phone, joinDate, username] of EMPLOYEES) {
    const user = username ? users.find((u) => u.username === username) : null;
    employees.push(
      await employeeService.create({
        firstName,
        lastName,
        jobTitle,
        department: dept === null ? "" : String(departments[dept]._id),
        phone,
        email: `${firstName}.${lastName}@citygeneral.example`.toLowerCase(),
        joinDate,
        user: user ? String(user._id) : "",
      })
    );
  }

  // After invoices on purpose: the discharged admission's visit must stay
  // unbilled, so the demo has a bill with bed nights waiting to be raised.
  const { wards, beds } = await seedWards(departments);
  const admissions = await seedAdmissions({
    today,
    doctors: [cardiologist, paediatrician],
    authorByDoctorId: {
      [String(cardiologist._id)]: doctorUser,
      [String(paediatrician._id)]: secondDoctorUser,
    },
    patients,
    beds,
    draftRecord: records.find((r) => r.status === RECORD_STATUSES.DRAFT),
    receptionist: users.find((u) => u.role === ROLES.RECEPTIONIST),
    nurse: users.find((u) => u.role === ROLES.NURSE),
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
  console.log(`  ${appointments.length} appointments (${yesterday} to ${tomorrow})`);
  const finalCount = records.filter((r) => r.status === RECORD_STATUSES.FINAL).length;
  console.log(`  ${records.length} medical records (${finalCount} final, ${records.length - finalCount} draft)`);
  console.log(`  ${labTests.length} lab tests, ${labRequests.length} lab requests`);
  console.log(
    `  ${medicines.length} medicines (1 low stock, 1 expiring soon, 1 expired)`
  );
  console.log(`  ${dispensings.length} dispensing(s)`);

  if (invoices.length) {
    const states = invoices.map((i) => `${i.invoiceNo} ${i.status}`).join(", ");
    console.log(`  ${invoices.length} invoices (${states})\n`);
  } else {
    console.log("  0 invoices (no finalised visits to bill)\n");
  }

  const linked = employees.filter((e) => e.user).length;
  console.log(
    `  ${employees.length} employees (${employees[0].employeeId} to ${employees[employees.length - 1].employeeId}, ${linked} linked to a login)`
  );
  console.log(
    `  ${wards.length} wards, ${Object.keys(beds).length} beds (${Object.values(beds).filter((b) => b.outOfService).length} out of service)`
  );
  console.log(`  ${admissions.length} admissions (${admissions.map((a) => `${a.admissionNo} ${a.status}`).join(", ")})`);
  console.log("  audit log left untouched (append-only)\n");

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
