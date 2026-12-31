import { exportSPKI, generateKeyPair, SignJWT, UnsecuredJWT } from "jose";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { signAccessToken, verifyAccessToken } from "../src/tokens.js";

let keys: Awaited<ReturnType<typeof generateKeyPair>>;
let otherKeys: Awaited<ReturnType<typeof generateKeyPair>>;
const mona = { sub: "11111111-1111-1111-1111-111111111111", role: "member" as const };

beforeAll(async () => {
  keys = await generateKeyPair("EdDSA", { crv: "Ed25519" });
  otherKeys = await generateKeyPair("EdDSA", { crv: "Ed25519" });
});
afterEach(() => { vi.useRealTimers(); });

describe("access tokens", () => {
  it("round-trips sub and role", async () => {
    const token = await signAccessToken(mona, keys.privateKey);
    expect(await verifyAccessToken(token, keys.publicKey)).toEqual(mona);
  });

  it("rejects an expired token", async () => {
    vi.useFakeTimers();
    const token = await signAccessToken(mona, keys.privateKey);
    vi.setSystemTime(Date.now() + 16 * 60 * 1000);
    expect(await verifyAccessToken(token, keys.publicKey)).toBeNull();
    });

  //rejects a token signed with another key
  it("rejects a token signed with another key", async () => {
      const token = await signAccessToken(mona, otherKeys.privateKey);
      expect(await verifyAccessToken(token, keys.publicKey)).toBeNull();
  });

  it("rejects a changed payload", async () => {
  const [header, , signature] = (await signAccessToken(mona, keys.privateKey)).split(".");
  const forged = Buffer.from(JSON.stringify({
    ...mona, role: "admin", iss: "zero-trust-library/auth", aud: "zero-trust-library/api", exp: 9999999999,
  })).toString("base64url");
  expect(await verifyAccessToken(`${header}.${forged}.${signature}`, keys.publicKey)).toBeNull();
  });

  it("rejects alg none", async () => {
    const token = new UnsecuredJWT({ role: "admin" })
        .setSubject(mona.sub).setIssuer("zero-trust-library/auth").setAudience("zero-trust-library/api")
        .setExpirationTime("15m").encode();
    expect(await verifyAccessToken(token, keys.publicKey)).toBeNull();
  });

  it("rejects HS256 even with the public key as the secret", async () => {
    const pem = await exportSPKI(keys.publicKey);
    const token = await new SignJWT({ role: "admin" })
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(mona.sub).setIssuer("zero-trust-library/auth").setAudience("zero-trust-library/api")
        .setExpirationTime("15m")
        .sign(new TextEncoder().encode(pem));
    expect(await verifyAccessToken(token, keys.publicKey)).toBeNull();
  });

});
