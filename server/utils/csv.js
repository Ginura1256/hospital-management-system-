// Hand-written rather than a dependency: the rules are short, and every one of
// them is a security or compatibility decision worth seeing in full.

// A spreadsheet treats a cell starting with any of these as a formula, so a
// patient registered as "=HYPERLINK(...)" would execute when accounts opens
// the export. = + - @ are the classic four; tab and carriage return are on
// OWASP's list too, because some spreadsheets strip them and then read what
// follows as a formula.
const FORMULA_TRIGGERS = /^[=+\-@\t\r]/;

// UTF-8 byte order mark. Without it Excel guesses the encoding as the system
// code page, and a name like "Senanayake" survives but "Ñuñez" does not.
const BOM = "\uFEFF";

function escapeCell(value) {
  if (value === null || value === undefined) return '""';

  let text = String(value);

  // Neutralise first, then quote: the leading apostrophe has to end up inside
  // the quotes, where the spreadsheet reads it as "this is text".
  if (FORMULA_TRIGGERS.test(text)) text = `'${text}`;

  // Every field quoted, with inner quotes doubled (RFC 4180). Quoting only
  // when needed is also valid, but always quoting cannot be gotten wrong by a
  // value containing a comma, a quote or a line break.
  return `"${text.replace(/"/g, '""')}"`;
}

/**
 * columns: [{ key, header }]
 * rows:    plain objects
 * Returns the full file as a string, CRLF line endings, BOM first.
 */
function toCsv(columns, rows, { note } = {}) {
  const lines = [columns.map((c) => escapeCell(c.header)).join(",")];

  for (const row of rows) {
    lines.push(columns.map((c) => escapeCell(row[c.key])).join(","));
  }

  // A trailing explanation, for example that the export was truncated. Put in
  // the first column so it is the first thing seen on that line.
  if (note) lines.push(escapeCell(note));

  return BOM + lines.join("\r\n") + "\r\n";
}

// Safe for a Content-Disposition filename: letters, digits, dot, dash, underscore.
function safeFilename(name) {
  return String(name).replace(/[^A-Za-z0-9._-]/g, "_");
}

module.exports = { toCsv, escapeCell, safeFilename, FORMULA_TRIGGERS };
