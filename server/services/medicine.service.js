const Medicine = require("../models/Medicine");
const ApiError = require("../utils/ApiError");
const { createCrudService } = require("./crudService");
const { todayInClinic } = require("../utils/datetime");
const { EXPIRY_WARNING_DAYS, PHARMACY_LIMITS } = require("../constants/pharmacy");

const ALLOWED = [
  "name",
  "genericName",
  "form",
  "strength",
  "unitPrice",
  "quantity",
  "reorderLevel",
  "batchNo",
  "expiryDate",
];

// quantity is writable on create and through restock only. Leaving it out of
// the update list keeps stock movements auditable: every change is either an
// explicit restock or a dispense, never a quiet edit.
const UPDATE_ALLOWED = ALLOWED.filter((field) => field !== "quantity");

const base = createCrudService({
  model: Medicine,
  allowedFields: { create: ALLOWED, update: UPDATE_ALLOWED },
  searchFields: ["name", "genericName", "batchNo"],
  defaultSort: { name: 1 },
  label: "Medicine",
});

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// Derived, never stored: a stored flag would go stale the moment the clock
// passed midnight with nothing writing to the document.
function withFlags(medicine) {
  const today = todayInClinic();
  const horizon = addDays(today, EXPIRY_WARNING_DAYS);
  const m = medicine.toObject ? medicine.toObject() : medicine;

  return {
    ...m,
    expired: m.expiryDate < today,
    expiringSoon: m.expiryDate >= today && m.expiryDate <= horizon,
    lowStock: m.quantity <= m.reorderLevel,
  };
}

async function list(query) {
  const result = await base.list(query);
  return { ...result, items: result.items.map(withFlags) };
}

async function getById(id) {
  return withFlags(await base.getById(id));
}

// Stock only ever moves through $inc, so two restocks landing together both
// count instead of one overwriting the other.
async function restock(id, body) {
  const quantity = Number(body.quantity);
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw ApiError.badRequest("Restock quantity must be a positive number");
  }
  if (quantity > PHARMACY_LIMITS.MAX_QUANTITY) {
    throw ApiError.badRequest("Restock quantity is too large");
  }

  const update = { $inc: { quantity } };
  const set = {};
  if (body.batchNo !== undefined) set.batchNo = body.batchNo;
  if (body.expiryDate !== undefined) set.expiryDate = body.expiryDate;
  if (Object.keys(set).length) update.$set = set;

  const medicine = await Medicine.findOneAndUpdate({ _id: id }, update, {
    returnDocument: "after",
    runValidators: true,
  });

  if (!medicine) throw ApiError.notFound("Medicine not found");
  return withFlags(medicine);
}

// The three alert conditions, defined once. alerts() needs the documents, the
// dashboard needs only the counts, and sharing the filters is what stops the
// two from drifting into disagreeing about what "low stock" means.
function alertFilters(today = todayInClinic()) {
  const horizon = addDays(today, EXPIRY_WARNING_DAYS);

  return {
    lowStock: { active: true, $expr: { $lte: ["$quantity", "$reorderLevel"] } },
    expiringSoon: { active: true, expiryDate: { $gte: today, $lte: horizon } },
    expired: { active: true, expiryDate: { $lt: today } },
  };
}

// Counts without loading the documents: the dashboard shows three numbers and
// has no use for the rows behind them.
async function alertCounts() {
  const filters = alertFilters();

  const [lowStock, expiringSoon, expired] = await Promise.all([
    Medicine.countDocuments(filters.lowStock),
    Medicine.countDocuments(filters.expiringSoon),
    Medicine.countDocuments(filters.expired),
  ]);

  return { lowStock, expiringSoon, expired };
}

async function alerts() {
  const filters = alertFilters();

  const [lowStock, expiringSoon, expired] = await Promise.all([
    Medicine.find(filters.lowStock).sort({ quantity: 1 }),
    Medicine.find(filters.expiringSoon).sort({ expiryDate: 1 }),
    Medicine.find(filters.expired).sort({ expiryDate: 1 }),
  ]);

  return {
    windowDays: EXPIRY_WARNING_DAYS,
    lowStock: lowStock.map(withFlags),
    expiringSoon: expiringSoon.map(withFlags),
    expired: expired.map(withFlags),
    counts: {
      lowStock: lowStock.length,
      expiringSoon: expiringSoon.length,
      expired: expired.length,
    },
  };
}

module.exports = {
  ...base,
  list,
  getById,
  restock,
  alerts,
  alertCounts,
  withFlags,
  ALLOWED,
};
