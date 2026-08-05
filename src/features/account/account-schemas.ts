/**
 * Account validation schemas — XR-2, Q8:A.
 *
 * The password minimum is 12 characters. Note the login schema deliberately does
 * NOT report which field failed on a credential mismatch — that is AR-3, and it
 * is enforced at the component level. Schema validation here only rejects
 * obviously malformed input before any hashing work is done.
 */
import { z } from 'zod';

export const loginSchema = z.object({
  username: z.string().trim().min(1, { message: 'Enter your username.' }).max(100),
  password: z.string().min(1, { message: 'Enter your password.' }),
});

/** Provisioning only (AR-6). Stricter than login, since it sets the password. */
export const provisionAccountSchema = z.object({
  username: z.string().trim().min(1).max(100),
  password: z
    .string()
    .min(12, { message: 'Choose a password of at least 12 characters.' })
    .max(1024),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type ProvisionAccountInput = z.infer<typeof provisionAccountSchema>;
