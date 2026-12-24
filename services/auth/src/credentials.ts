import { hashPassword, verifyPassword } from "./passwords.js";
import type { UserForLogin } from "./users.js";

export type FindUser = (email: string) => Promise<UserForLogin | null>;
export type VerifiedUser = { id: string; role: UserForLogin["role"] };

const DUMMY_HASH = await hashPassword("timing-equalizer-not-a-real-password");

export async function verifyCredentials(
  findUser: FindUser,
  email: string,
  password: string
): Promise<VerifiedUser | null> {

  const user = await findUser(email);
  // Always runs, even for unknown emails (against DUMMY_HASH), so every attempt
  // takes the same time. Nothing may return before this line.
  const passwordOk = await verifyPassword(user?.passwordHash ?? DUMMY_HASH, password);

  //if no user, or not active, or wrong password → null
  if (!user || !user.isActive || !passwordOk) return null;

  //return the user's id and role if everything checks out

  return { id: user.id, role: user.role };
}
