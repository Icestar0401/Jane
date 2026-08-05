/**
 * Test setup. Loads .env so integration tests that spin up their own temporary
 * database still satisfy modules reading configuration at import time.
 *
 * Integration tests override DATABASE_URL with their own temp file, so this only
 * provides a baseline.
 */
import 'dotenv/config';

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = 'file:./data/planner.db';
}

// No SESSION_SECRET is set here: it is not used anywhere. Session tokens are random
// bytes stored in the database, so there is no cookie payload to sign.
