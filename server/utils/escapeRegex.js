// Characters that would otherwise be interpreted as regex syntax when user input
// is used in a $regex query. Without this, a search for "a.*b" would run as a
// pattern rather than a literal, and inputs like "(((" would throw.
const SPECIAL = /[.*+?^${}()|[\]\\]/g;

const MAX_SEARCH_LENGTH = 100;

function escapeRegex(input) {
  return String(input).slice(0, MAX_SEARCH_LENGTH).replace(SPECIAL, "\\$&");
}

module.exports = { escapeRegex, MAX_SEARCH_LENGTH };
