// Checked once at startup. A missing JWT_SECRET used to let the server boot and
// then fail every login with a 500; a missing CLIENT_ORIGIN made cors fall back
// to "*", which browsers refuse for credentialed requests, so every cookie
// call failed with no message pointing at the cause. Failing here, before the
// port opens, turns both into one clear line in the deploy log.

const REQUIRED_ALWAYS = ["MONGO_URI", "JWT_SECRET"];
const REQUIRED_IN_PRODUCTION = ["CLIENT_ORIGIN"];

// A short secret makes a forged token a brute-force problem rather than an
// impossibility. 32 characters is the floor; the generation command in
// docs/DEPLOYMENT.md produces 64.
const MIN_SECRET_LENGTH = 32;

function validateEnv(env = process.env) {
  const isProd = env.NODE_ENV === "production";
  const problems = [];

  const required = [...REQUIRED_ALWAYS, ...(isProd ? REQUIRED_IN_PRODUCTION : [])];
  for (const name of required) {
    if (!env[name] || !String(env[name]).trim()) problems.push(`${name} is not set`);
  }

  if (env.JWT_SECRET && env.JWT_SECRET.length < MIN_SECRET_LENGTH) {
    problems.push(`JWT_SECRET must be at least ${MIN_SECRET_LENGTH} characters`);
  }

  // The example value from .env.example must never reach a real deployment.
  if (isProd && env.JWT_SECRET === "replace_with_a_long_random_string") {
    problems.push("JWT_SECRET is still the placeholder from .env.example");
  }

  if (isProd && env.CLIENT_ORIGIN?.split(",").some((o) => o.trim() === "*")) {
    problems.push("CLIENT_ORIGIN cannot be * when cookies are used");
  }

  return problems;
}

function assertEnv() {
  const problems = validateEnv();
  if (problems.length) {
    console.error("Refusing to start. Environment problems:");
    problems.forEach((p) => console.error(`  - ${p}`));
    process.exit(1);
  }
}

module.exports = { assertEnv, validateEnv };
