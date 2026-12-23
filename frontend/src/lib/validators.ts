import { z } from 'zod'

export const roleValues = ['care_manager', 'data_engineer'] as const

export const engineerExample = 'example_name@dataengineer.com'

function checkEngineerEmail({ role, email }: { role: string; email: string }, ctx: z.RefinementCtx) {
  if (role === 'data_engineer' && email &&
    (email.indexOf('@') > 64 || !/^[a-z0-9]+(?:[._-][a-z0-9]+)*@dataengineer\.com$/i.test(email))) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['email'],
      message: 'Use a Data Engineer email such as ' + engineerExample,
    })
  }
}

export const loginSchema = z.object({
  role: z.enum(roleValues),
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
  keepSignedIn: z.boolean(),
}).superRefine(checkEngineerEmail)

export type LoginValues = z.infer<typeof loginSchema>

export const passwordSchema = z
  .string()
  .min(1, 'Password is required')
  .min(8, 'Password must be at least 8 characters')

export const registerSchema = z
  .object({
    role: z.enum(roleValues),
    fullName: z.string().min(1, 'Full name is required'),
    email: z.string().trim().min(1, 'Work email is required').email('Enter a valid email address'),
    organisation: z.string().min(1, 'Organisation is required'),
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Confirm your password'),
    acceptTerms: z.literal(true, {
      errorMap: () => ({ message: 'You must accept the terms to continue' }),
    }),
  })
  .superRefine(checkEngineerEmail)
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
