import client from "./client";

// One factory per REST resource; all three endpoints share the same shape.
function createResourceApi(path) {
  return {
    list: (params) => client.get(path, { params }).then((r) => r.data),
    get: (id) => client.get(`${path}/${id}`).then((r) => r.data.data),
    create: (body) => client.post(path, body).then((r) => r.data.data),
    update: (id, body) => client.patch(`${path}/${id}`, body).then((r) => r.data.data),
    deactivate: (id) => client.delete(`${path}/${id}`).then((r) => r.data),
  };
}

export const departmentsApi = createResourceApi("/departments");
export const patientsApi = createResourceApi("/patients");

export const doctorsApi = {
  ...createResourceApi("/doctors"),
  // Free slots for one doctor on one date, computed server-side from their
  // availability minus existing bookings.
  slots: (id, date) =>
    client.get(`/doctors/${id}/slots`, { params: { date } }).then((r) => r.data.data),
};

// Appointments are not plain CRUD: status moves, rescheduling and cancelling
// are separate endpoints because each has its own rules and permissions.
export const appointmentsApi = {
  list: (params) => client.get("/appointments", { params }).then((r) => r.data),
  get: (id) => client.get(`/appointments/${id}`).then((r) => r.data.data),
  book: (body) => client.post("/appointments", body).then((r) => r.data.data),
  reschedule: (id, body) =>
    client.patch(`/appointments/${id}/reschedule`, body).then((r) => r.data.data),
  setStatus: (id, status) =>
    client.patch(`/appointments/${id}/status`, { status }).then((r) => r.data.data),
  cancel: (id, cancelReason) =>
    client.patch(`/appointments/${id}/cancel`, { cancelReason }).then((r) => r.data.data),
};

export const recordsApi = {
  get: (id) => client.get(`/records/${id}`).then((r) => r.data.data),
  // Returns null when the appointment has no record yet, so the consultation
  // screen can decide between reopening a draft and starting one.
  byAppointment: (appointmentId) =>
    client.get(`/records/by-appointment/${appointmentId}`).then((r) => r.data.data),
  create: (appointment) => client.post("/records", { appointment }).then((r) => r.data.data),
  update: (id, body) => client.patch(`/records/${id}`, body).then((r) => r.data.data),
  finalize: (id) => client.patch(`/records/${id}/finalize`).then((r) => r.data.data),
  addAddendum: (id, note) =>
    client.post(`/records/${id}/addenda`, { note }).then((r) => r.data.data),
  forPatient: (patientId, params) =>
    client.get(`/patients/${patientId}/records`, { params }).then((r) => r.data),
  labRequests: (recordId) =>
    client.get(`/records/${recordId}/lab-requests`).then((r) => r.data.data),
};

export const labTestsApi = createResourceApi("/lab-tests");

export const labRequestsApi = {
  list: (params) => client.get("/lab-requests", { params }).then((r) => r.data),
  get: (id) => client.get(`/lab-requests/${id}`).then((r) => r.data.data),
  create: (body) => client.post("/lab-requests", body).then((r) => r.data.data),
  collect: (id) => client.patch(`/lab-requests/${id}/collect`).then((r) => r.data.data),
  result: (id, body) => client.patch(`/lab-requests/${id}/result`, body).then((r) => r.data.data),
  cancel: (id, cancelReason) =>
    client.patch(`/lab-requests/${id}/cancel`, { cancelReason }).then((r) => r.data.data),
};

export const medicinesApi = {
  ...createResourceApi("/medicines"),
  restock: (id, body) => client.patch(`/medicines/${id}/restock`, body).then((r) => r.data.data),
};

// Billing is not plain CRUD either: an invoice is built from a visit, and
// every change to it is a named action with its own permission.
export const invoicesApi = {
  list: (params) => client.get("/invoices", { params }).then((r) => r.data),
  get: (id) => client.get(`/invoices/${id}`).then((r) => r.data.data),
  // Finalised visits that have no invoice yet.
  billable: () => client.get("/invoices/billable").then((r) => r.data.data),
  create: (medicalRecord) =>
    client.post("/invoices", { medicalRecord }).then((r) => r.data.data),
  sync: (id) => client.post(`/invoices/${id}/sync`).then((r) => r.data),
  addPayment: (id, body) => client.post(`/invoices/${id}/payments`, body).then((r) => r.data),
  discount: (id, body) => client.patch(`/invoices/${id}/discount`, body).then((r) => r.data.data),
  void: (id, voidReason) =>
    client.patch(`/invoices/${id}/void`, { voidReason }).then((r) => r.data.data),
  // PDFs are plain links rather than fetches: the browser's own viewer handles
  // them, and the session cookie goes with the request either way.
  pdfUrl: (id) => `${client.defaults.baseURL}/invoices/${id}/pdf`,
  receiptUrl: (id, paymentId) =>
    `${client.defaults.baseURL}/invoices/${id}/payments/${paymentId}/pdf`,
};

// One list-shaped API per report, so a report table can use the same paging
// hook as every other table. The CSV is a link, like the PDFs: the browser
// downloads it with the session cookie and no blob handling is needed.
function reportApi(type) {
  return {
    list: (params) => client.get(`/reports/${type}`, { params }).then((r) => r.data),
    csvUrl: (from, to) =>
      `${client.defaults.baseURL}/reports/${type}?${new URLSearchParams({ from, to, format: "csv" })}`,
  };
}

export const reportsApi = {
  patients: reportApi("patients"),
  appointments: reportApi("appointments"),
  revenue: reportApi("revenue"),
};

export const employeesApi = createResourceApi("/employees");

// List only. The audit log has no other endpoint, by design.
export const auditLogsApi = {
  list: (params) => client.get("/audit-logs", { params }).then((r) => r.data),
};

export const wardsApi = createResourceApi("/wards");
export const bedsApi = createResourceApi("/beds");

// Every step of an admission is its own endpoint, because each belongs to a
// different role: the doctor requests, the desk admits, the ward transfers.
export const admissionsApi = {
  list: (params) => client.get("/admissions", { params }).then((r) => r.data),
  get: (id) => client.get(`/admissions/${id}`).then((r) => r.data.data),
  bedBoard: () => client.get("/admissions/bed-board").then((r) => r.data.data),
  request: (body) => client.post("/admissions", body).then((r) => r.data.data),
  admit: (id, bed) => client.patch(`/admissions/${id}/admit`, { bed }).then((r) => r.data.data),
  transfer: (id, bed) => client.patch(`/admissions/${id}/transfer`, { bed }).then((r) => r.data.data),
  orderDischarge: (id) => client.patch(`/admissions/${id}/order-discharge`).then((r) => r.data.data),
  discharge: (id) => client.patch(`/admissions/${id}/discharge`).then((r) => r.data.data),
  cancel: (id, cancelReason) =>
    client.patch(`/admissions/${id}/cancel`, { cancelReason }).then((r) => r.data.data),
};

export const dashboardApi = {
  summary: () => client.get("/dashboard").then((r) => r.data.data),
  revenue7Days: () => client.get("/dashboard/revenue-7-days").then((r) => r.data.data),
};

export const pharmacyApi = {
  queue: (params) => client.get("/pharmacy/prescriptions", { params }).then((r) => r.data),
  queueItem: (id) => client.get(`/pharmacy/prescriptions/${id}`).then((r) => r.data.data),
  dispense: (body) => client.post("/pharmacy/dispense", body).then((r) => r.data.data),
  dispensings: (params) => client.get("/pharmacy/dispensings", { params }).then((r) => r.data),
  alerts: () => client.get("/pharmacy/alerts").then((r) => r.data.data),
};
