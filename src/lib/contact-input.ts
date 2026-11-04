import { z } from "zod";

const optional = (schema: z.ZodString) =>
  z
    .string()
    .trim()
    .transform((value) => value || null)
    .pipe(schema.nullable());

// Shared with the account profile: 7–15 digits, usual punctuation, no country inferred.
export const phoneText = z
  .string()
  .min(7)
  .max(30)
  .regex(/^\+?[0-9 ().-]+$/)
  .refine((value) => {
    const digits = value.replace(/\D/g, "");
    return digits.length >= 7 && digits.length <= 15;
  });

export const optionalPhone = optional(phoneText);

export const contactInput = z.object({
  personId: z.uuid(),
  email: optional(z.string().email().max(254)),
  phone: optionalPhone,
});
