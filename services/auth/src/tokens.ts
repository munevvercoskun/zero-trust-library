import { SignJWT, jwtVerify, type CryptoKey, type KeyObject } from "jose";

type Key = CryptoKey | KeyObject;
export type AccessClaims = { sub: string; role: "member" | "librarian" | "admin" };

const ISSUER = "zero-trust-library/auth";
const AUDIENCE = "zero-trust-library/api";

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
