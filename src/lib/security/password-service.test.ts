import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { compare } from "bcryptjs";
import { createPrisma } from "../db";
import { credentialVersion } from "../session-options";
import { applyPasswordReset, issuePasswordReset, resetHash } from "./password-service";

describe.skipIf(!process.env.DATABASE_URL_TEST)("password recovery database", () => {
  const db = createPrisma(process.env.DATABASE_URL_TEST ?? "postgresql://localhost:5432/unused_test");
  let id: string;
  const now = new Date();
  const password = "New test password 123!";
  beforeAll(async () => {
    id = (await db.user.create({ data: { name: "Recovery fixture", email: crypto.randomUUID() + "@example.invalid", passwordHash: "old-test-hash" } })).id;
  });
  afterAll(async () => {
    if (id) await db.user.delete({ where: { id } });
    await db.$disconnect();
  });
  it("hashes tokens, invalidates old links, and atomically revokes previous credentials", async () => {
    const old = await issuePasswordReset(db, id, now);
    const fresh = await issuePasswordReset(db, id, now);
    const row = await db.passwordResetToken.findUniqueOrThrow({ where: { id: fresh.id } });
    expect(row.tokenHash).toBe(resetHash(fresh.token));
    expect(row.tokenHash).not.toBe(fresh.token);
    expect(await applyPasswordReset(db, old.token, password, now)).toBe(false);
    const results = await Promise.all([applyPasswordReset(db, fresh.token, password, now), applyPasswordReset(db, fresh.token, password, now)]);
    expect(results.sort()).toEqual([false, true]);
    const user = await db.user.findUniqueOrThrow({ where: { id } });
    expect(await compare(password, user.passwordHash)).toBe(true);
    expect(credentialVersion(user.passwordHash)).not.toBe(credentialVersion("old-test-hash"));
    expect(await applyPasswordReset(db, fresh.token, password, now)).toBe(false);
  }, 20000);
  it("rejects expired links and oversized UTF-8 passwords", async () => {
    const expired = await issuePasswordReset(db, id, new Date(+now - 1800001));
    expect(await applyPasswordReset(db, expired.token, password, now)).toBe(false);
    const fresh = await issuePasswordReset(db, id, now);
    expect(await applyPasswordReset(db, fresh.token, "é".repeat(40), now)).toBe(false);
  });
});
