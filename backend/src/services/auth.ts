import { eq } from 'drizzle-orm';

import { db } from '../db/index.js';
import { User, users } from '../db/schema.js';
import { InvalidCredentialsError, UsernameTakenError } from '../lib/errors.js';
import { signToken } from '../lib/jwt.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import type { z } from '../lib/zod.js';
import { authResponseSchema, userSchema } from '../openapi/models.js';
import { loginSchema, signupSchema } from '../schemas/auth.js';

function toPublicUser(user: Pick<User, 'id' | 'name' | 'createdAt' | 'updatedAt'>): z.infer<typeof userSchema> {
  return {
    id: user.id,
    name: user.name,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function signup(input: z.infer<typeof signupSchema>): Promise<z.infer<typeof authResponseSchema>> {
  const { name, password } = input;
  const passwordHash = await hashPassword(password);
  const [user] = await db
    .insert(users)
    .values({ name, passwordHash })
    .onConflictDoNothing({ target: users.name })
    .returning({
      id: users.id,
      name: users.name,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    });

  if (!user) {
    throw new UsernameTakenError();
  }

  const token = signToken(user.id, user.name);
  return { token, user: toPublicUser(user) };
}

export async function login(input: z.infer<typeof loginSchema>): Promise<z.infer<typeof authResponseSchema>> {
  const { name, password } = input;
  const [user] = await db.select().from(users).where(eq(users.name, name));

  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    throw new InvalidCredentialsError();
  }

  const token = signToken(user.id, user.name);
  return {
    token,
    user: toPublicUser(user),
  };
}
