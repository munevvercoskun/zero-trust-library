//vi.mock: swaps verifyPassword for a version that still does the real check

import { beforeAll, describe, expect, it, vi } from "vitest";
import { hashPassword, verifyPassword } from "../src/passwords.js";
import { verifyCredentials } from "../src/credentials.js";
import type { UserForLogin } from "../src/users.js";



vi.mock("../src/passwords.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/passwords.js")>();
  return { ...real, verifyPassword: vi.fn(real.verifyPassword) };
});

const PASSWORD = "correct horse battery staple";
let mona: UserForLogin;

beforeAll(async () => {
  mona = { id: "11111111-1111-1111-1111-111111111111", role: "member", passwordHash: await hashPassword(PASSWORD), isActive: true };
});

function storeWith(user: UserForLogin | null) {
  return vi.fn(async (_email: string) => user);
}

describe("verifyCredentials", () => {
  it("returns only id and role for the right password", async () => {
    const result = await verifyCredentials(storeWith(mona), "mona@example.com", PASSWORD);
    expect(result).toEqual({ id: mona.id, role: "member" });
  });

  it("returns null for the wrong password", async () => {
    const result = await verifyCredentials(storeWith(mona), "mona@example.com", "wrong password here");
    expect(result).toBeNull();
  });

  it("returns null for an unknown email", async () => {
    const result = await verifyCredentials(storeWith(null), "nobody@example.com", PASSWORD);
    expect(result).toBeNull();
  });

  it("returns null for an inactive user, even with the right password", async () => {
    const inactiveUser = { ...mona, isActive: false };
    const result = await verifyCredentials(storeWith(inactiveUser), "mona@example.com", PASSWORD);
    expect(result).toBeNull();
  });

  it("still checks a hash when the email is unknown", async () => {
    vi.mocked(verifyPassword).mockClear(); //mockClear(): resets the counter.tells TypeScript "this is a mock"
    await verifyCredentials(storeWith(null), "nobody@example.com", PASSWORD);
    expect(verifyPassword).toHaveBeenCalledOnce();
  });


});
