import { z } from 'zod';

const email = z.string().trim().email().max(255).transform((value) => value.toLowerCase());
const password = z.string().min(10).regex(/[A-Za-z]/, 'Password must include a letter').regex(/[0-9]/, 'Password must include a digit');

export const registerSchema = z.object({
  email,
  password,
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  studentNumber: z.string().trim().min(1).max(50),
  phone: z.string().trim().max(30).optional(),
}).strict();

export const loginSchema = z.object({ email, password: z.string().min(1) }).strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
