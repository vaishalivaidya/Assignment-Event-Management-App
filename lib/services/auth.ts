import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { AppError, isUniqueViolation } from "@/lib/errors";
import type { LoginInput, SignupInput } from "@/lib/validation/auth";
import type { Actor } from "@/lib/auth/guards";

const BCRYPT_ROUNDS = 10;
// Compared against when the email is unknown, so a login takes the same time
// whether or not the account exists (no user enumeration by timing).
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", BCRYPT_ROUNDS);

const actorSelect = { id: true, name: true, email: true, role: true } as const;

export async function signup(input: SignupInput): Promise<Actor> {
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  try {
    return await prisma.user.create({
      data: { name: input.name, email: input.email, role: input.role, passwordHash },
      select: actorSelect,
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError("EMAIL_TAKEN", "An account with this email already exists.", {
        email: ["An account with this email already exists."],
      });
    }
    throw error;
  }
}

export async function login(input: LoginInput): Promise<Actor> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: { ...actorSelect, passwordHash: true },
  });
  const isValid = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !isValid) {
    throw new AppError("INVALID_CREDENTIALS", "Email or password is incorrect.");
  }
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}
