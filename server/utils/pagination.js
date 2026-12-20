const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

function parsePagination(query) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);

  const requested = parseInt(query.limit, 10) || DEFAULT_LIMIT;
  // Capped so a client cannot ask for the whole collection in one request.
  const limit = Math.min(Math.max(1, requested), MAX_LIMIT);

  return { page, limit, skip: (page - 1) * limit };
}

function paginatedResult({ items, total, page, limit }) {
  return {
    items,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit) || 1,
    },
  };
}

module.exports = { parsePagination, paginatedResult, DEFAULT_LIMIT, MAX_LIMIT };
