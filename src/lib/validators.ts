import { z } from 'zod'

export const roleValues = ['care_manager', 'data_engineer'] as const

export const loginSchema = z.object({
  role: z.enum(roleValues),
  email: z.string().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
  keepSignedIn: z.boolean(),
})

export type LoginValues = z.infer<typeof loginSchema>

export const passwordSchema = z
  .string()
  .min(1, 'Password is required')
  // The real password rule is not decided yet — see [PASSWORD RULE] hint in the UI.
  .min(8, 'Password must be at least 8 characters ([PASSWORD RULE])')

export const registerSchema = z
  .object({
    role: z.enum(roleValues),
    fullName: z.string().min(1, 'Full name is required'),
    email: z.string().min(1, 'Work email is required').email('Enter a valid email address'),
    organisation: z.string().min(1, 'Organisation is required'),
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Confirm your password'),
    acceptTerms: z.literal(true, {
      errorMap: () => ({ message: 'You must accept the terms to continue' }),
    }),
  })
  .superRefine((values, ctx) => {
    if (values.confirmPassword !== values.password) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['confirmPassword'],
        message: 'Passwords do not match',
      })
    }
  })

export type RegisterValues = z.infer<typeof registerSchema>

/** 0–4 password strength score: length, mixed case, digit, symbol. */
export function passwordStrength(password: string): number {
  if (!password) return 0
  let score = 0
  if (password.length >= 8) score += 1
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1
  if (/\d/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password)) score += 1
  return score
}

export const strengthLabels = ['Weak', 'Fair', 'Good', 'Strong'] as const
