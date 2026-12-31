import { generateKeyPairSync } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const privatePath = process.argv[2] ?? "../../secrets/auth-jwt-private.pem";
const publicPath = process.argv[3] ?? "../../secrets/auth-jwt-public.pem";

const { privateKey, publicKey } = generateKeyPairSync("ed25519", {
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});

mkdirSync(dirname(privatePath), { recursive: true });
writeFileSync(privatePath, privateKey, { mode: 0o600, flag: "wx" });
writeFileSync(publicPath, publicKey, { flag: "wx" });
console.log(`Wrote ${privatePath} and ${publicPath}`);
