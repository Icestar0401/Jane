/**
 * Typed environment access. Fails fast on missing required values rather than
 * discovering them at the first request.
 *
 * NFR-2.1: no local-only assumption is embedded in business logic. Paths,
 * lifetimes, and thresholds are configuration.
 * NFR-3.4: secrets come from the environment, never from source.
 */

function required(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === '') {
    throw new Error(
      `Required environment variable ${name} is not set. Copy .env.example to .env and fill it in.`,
    );
  }
  return value;
}

function intWithDefault(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Environment variable ${name} must be a positive integer, got "${raw}".`);
  }
  return parsed;
}

/**
 * TR-6, Q2:D — carried-over tasks newer than this are listed individually;
 * older ones are grouped behind a count. A named constant rather than a
 * literal, so it can be tuned without hunting through code.
 */
export const RECENT_CARRYOVER_WINDOW_DAYS = intWithDefault('RECENT_CARRYOVER_WINDOW_DAYS', 7);

/**
 * AR-4, Q9:A — sliding inactivity window. Suits a local single-user app where
 * the threat model is physical machine access. Worth shortening when this
 * becomes internet-facing on AWS.
 */
export const SESSION_LIFETIME_DAYS = intWithDefault('SESSION_LIFETIME_DAYS', 30);

/** FR-5.2 — 25MB per attachment. Enforced in the domain, used in Unit 2. */
export const MAX_ATTACHMENT_BYTES = 26_214_400;

/** Session cookie name. Not a secret. */
export const SESSION_COOKIE_NAME = 'planner_session';

export function databaseUrl(): string {
  return required('DATABASE_URL');
}

/**
 * Unit 2 — local attachment storage root. Becomes a private S3 bucket at the AWS
 * move (NFR-2.3); the port interface is unchanged by that swap.
 */
export function attachmentDir(): string {
  return process.env.ATTACHMENT_DIR ?? './attachments';
}

/** Maximum tags per entry. An implementation guard, not a stated requirement. */
export const MAX_TAGS_PER_ENTRY = 20;

// --- Unit 3: Amazon Bedrock -------------------------------------------------

export function awsRegion(): string {
  return process.env.AWS_REGION ?? 'us-east-1';
}

/**
 * The model that generates reflections. Required only when generation is actually
 * attempted, so the rest of the application runs without AWS configured at all.
 */
export function bedrockModelId(): string {
  return required('BEDROCK_MODEL_ID');
}

/** NFR-4.3 — generation is bounded so a hang becomes a clean failure (S14). */
export const REFLECTION_TIMEOUT_MS = intWithDefault('REFLECTION_TIMEOUT_MS', 30_000);

/** Token budget per horizon. Longer periods carry more context to summarise. */
export const REFLECTION_MAX_OUTPUT_TOKENS = intWithDefault('REFLECTION_MAX_OUTPUT_TOKENS', 1_200);

export const REFLECTION_TEMPERATURE = 0.4;

/** FR-4.1 — entry body bound. */
export const MAX_ENTRY_BODY_CHARS = 50_000;

/*
 * There is deliberately NO sessionSecret() here.
 *
 * An earlier version required SESSION_SECRET, and .env.example instructed users to
 * generate one. Nothing ever used it: session tokens are 32 random bytes stored in
 * the database and looked up directly, so there is no cookie payload to sign.
 * Requiring a value that nothing reads is misleading, so the requirement was removed
 * rather than left as decoration.
 *
 * If signed or stateless sessions are ever introduced, a secret becomes genuinely
 * necessary and belongs here then.
 */
