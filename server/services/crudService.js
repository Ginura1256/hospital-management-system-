const ApiError = require("../utils/ApiError");
const { escapeRegex } = require("../utils/escapeRegex");
const { parsePagination, paginatedResult } = require("../utils/pagination");

// Copies only declared fields off the request body. Anything else a client sends
// is dropped, so fields like active, patientId or _id cannot be mass-assigned.
function pick(body, allowed) {
  const out = {};
  for (const field of allowed) {
    if (body[field] !== undefined) out[field] = body[field];
  }
  return out;
}

function createCrudService({
  model,
  allowedFields,
  searchFields = [],
  populate = [],
  defaultSort = { createdAt: -1 },
  label = "Resource",
}) {
  async function list(query = {}) {
    const { page, limit, skip } = parsePagination(query);

    const filter = {};

    // Soft-deleted rows are hidden unless asked for explicitly.
    if (query.includeInactive !== "true") filter.active = true;

    if (query.q && searchFields.length) {
      const pattern = new RegExp(escapeRegex(query.q), "i");
      filter.$or = searchFields.map((field) => ({ [field]: pattern }));
    }

    for (const [key, value] of Object.entries(query.filters || {})) {
      if (value !== undefined && value !== "") filter[key] = value;
    }

    const [items, total] = await Promise.all([
      model.find(filter).populate(populate).sort(defaultSort).skip(skip).limit(limit),
      model.countDocuments(filter),
    ]);

    return paginatedResult({ items, total, page, limit });
  }

  async function getById(id) {
    const doc = await model.findById(id).populate(populate);
    if (!doc) throw ApiError.notFound(`${label} not found`);
    return doc;
  }

  async function create(body) {
    return model.create(pick(body, allowedFields.create));
  }

  async function update(id, body) {
    const doc = await model.findByIdAndUpdate(id, pick(body, allowedFields.update), {
      returnDocument: "after",
      runValidators: true,
    }).populate(populate);

    if (!doc) throw ApiError.notFound(`${label} not found`);
    return doc;
  }

  async function deactivate(id) {
    const doc = await model.findByIdAndUpdate(id, { active: false }, { returnDocument: "after" });
    if (!doc) throw ApiError.notFound(`${label} not found`);
    return doc;
  }

  return { list, getById, create, update, deactivate, pick };
}

module.exports = { createCrudService, pick };
