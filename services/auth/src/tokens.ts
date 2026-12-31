import { createPrivateKey, createPublicKey, type KeyObject } from "node:crypto"; //jose's KeyObject is only a type description. Node's createPublicKey needs Node's real KeyObject
import { readFileSync } from "node:fs";
import { SignJWT, jwtVerify, type CryptoKey } from "jose";


type Key = CryptoKey | KeyObject;
export type AccessClaims = { sub: string; role: "member" | "librarian" | "admin" };

const ISSUER = "zero-trust-library/auth";
const AUDIENCE = "zero-trust-library/api";


export function loadPrivateKey(path: string): KeyObject {  //an RSA key file would load fine, but sign with the wrong algorithm. Better to refuse at startup than fail on the first login
  const key = createPrivateKey(readFileSync(path, "utf8"));
  if (key.asymmetricKeyType !== "ed25519") {
    throw new Error(`${path} is not an Ed25519 private key`);
  }
  return key;
}

export function publicKeyFrom(privateKey: KeyObject): KeyObject {
  return createPublicKey(privateKey);
}

export async function signAccessToken(claims: AccessClaims, privateKey: Key): Promise<string> {
  return new SignJWT({ role: claims.role })
    .setProtectedHeader({ alg: "EdDSA" })
    .setSubject(claims.sub)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(privateKey);
}

export async function verifyAccessToken(token: string, publicKey: Key): Promise<AccessClaims | null> {
  try {
    const { payload } = await jwtVerify(token, publicKey, {
      algorithms: ["EdDSA"],
      issuer: ISSUER,
      audience: AUDIENCE,
    });
    if (typeof payload.sub !== "string") return null;
    const role = payload.role;
    if (role !== "member" && role !== "librarian" && role !== "admin") return null;
    return { sub: payload.sub, role };
  } catch {
    return null;
  }
}
