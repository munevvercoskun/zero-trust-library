

import { randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, describe, expect, it } from "vitest";
import { createUser, findUserByEmail } from "../../src/users.js";

const url = process.env.AUTH_TEST_DB_URL;
// CI must never skip these silently. GitHub Actions sets CI=true.
if (process.env.CI && !url) throw new Error("AUTH_TEST_DB_URL must be set in CI");
const HASH = "$argon2id$v=19$m=65536,t=3,p=4$dGVzdA$dGVzdA";

function testEmail() { //a new random email for every test, so tests never collide with each other or with your own data
  return `${randomUUID()}@itest.example`;
}

describe.skipIf(!url)("users table (real database)", () => { //no URL means the whole block is skipped
  const pool = new pg.Pool({ connectionString: url, max: 2 });

  afterAll(async () => { //deletes only the rows these tests created, then closes the pool.
    await pool.query("DELETE FROM users WHERE lower(email) LIKE '%@itest.example'");
    await pool.end();
  });

    it("creates a user and finds it again", async () => {
    const email = testEmail();
    expect(await createUser(pool, { email, name: "Test", passwordHash: HASH })).toBe(true);
    const found = await findUserByEmail(pool, email);
    expect(found).toMatchObject({ role: "member", passwordHash: HASH, isActive: true });
  });

  it("refuses a second account with the same email", async () => {
    const email = testEmail();
    await createUser(pool, { email, name: "Test", passwordHash: HASH });
    expect(await createUser(pool, { email, name: "Test", passwordHash: HASH })).toBe(false);
  });

  it("treats emails as case-insensitive", async () => {
    const email = testEmail();
    await createUser(pool, { email, name: "Test", passwordHash: HASH });
    expect(await createUser(pool, { email: email.toUpperCase(), name: "Test", passwordHash: HASH })).toBe(false);
    expect(await findUserByEmail(pool, email.toUpperCase())).not.toBeNull();
  });

  it("returns null for an unknown email", async () => {
    expect(await findUserByEmail(pool, testEmail())).toBeNull();
  });

  it("rejects a password that is not an argon2id hash", async () => {
    await expect(createUser(pool, { email: testEmail(), name: "Test", passwordHash: "plaintext" }))
      .rejects.toMatchObject({ code: "23514" });
  });

  it("does not let the service role drop the table", async () => {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await expect(client.query("DROP TABLE users")).rejects.toMatchObject({ code: "42501" });
    } finally {
      await client.query("ROLLBACK");
      client.release();
    }
  });
});
