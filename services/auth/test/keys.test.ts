import { generateKeyPairSync } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadPrivateKey, publicKeyFrom, signAccessToken, verifyAccessToken } from "../src/tokens.js";

const dir = mkdtempSync(join(tmpdir(), "auth-keys-"));

function writeKey(name: string, type: "ed25519" | "rsa"): string {
  const { privateKey } = type === "rsa"
    ? generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } })
    : generateKeyPairSync("ed25519", { privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
  const path = join(dir, name);
  writeFileSync(path, privateKey);
  return path;
}

describe("loadPrivateKey", () => {
  it("loads an Ed25519 key that can sign and verify tokens", async () => {
    const privateKey = loadPrivateKey(writeKey("good.pem", "ed25519"));
    const claims = { sub: "11111111-1111-1111-1111-111111111111", role: "member" as const };
    const token = await signAccessToken(claims, privateKey);
    expect(await verifyAccessToken(token, publicKeyFrom(privateKey))).toEqual(claims);
  });

  it("refuses an RSA key", () => {
    expect(() => loadPrivateKey(writeKey("rsa.pem", "rsa"))).toThrow("not an Ed25519 private key"); //the arrow function lets the test catch the error instead of crashing.
  });

  it("refuses a missing file", () => {
    expect(() => loadPrivateKey(join(dir, "nope.pem"))).toThrow();
  });
});
