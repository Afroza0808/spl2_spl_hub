const { z } = require('zod');
const { passwordSchema } = require('../../shared/security/password');

const email = z
  .string({ required_error: 'Email is required' })
  .trim()
  .toLowerCase()
  .email('Enter a valid email address')
  .max(255);
const fullName = z.string({ required_error: 'Full name is required' }).trim().min(2).max(150);
const emptyToUndefined = (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v);
const phone = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .trim()
    .regex(/^\+?[0-9][0-9\s-]{6,19}$/, 'Enter a valid phone number')
    .optional(),
);

const common = { email, password: passwordSchema, fullName, phone };

// .strict(): unknown keys (for example "roles", "role", "accountStatus", "isAdmin") are rejected,
// so a client can never smuggle privileges into registration. Roles are decided by IIT Admin only.
const studentRegistration = z
  .object({
    accountType: z.literal('STUDENT'),
    ...common,
    rollNo: z
      .string()
      .trim()
      .regex(/^\d{3,12}$/, 'Roll number must be 3-12 digits'),
    batchNo: z.coerce.number({ invalid_type_error: 'Batch is required' }).int().min(1).max(999),
  })
  .strict();

const facultyRegistration = z
  .object({
    accountType: z.literal('FACULTY'),
    ...common,
    facultyRole: z.enum(['SUPERVISOR', 'EXAMINER', 'BOTH'], {
      errorMap: () => ({ message: 'Select Supervisor, Examiner or Both' }),
    }),
    designation: z.string().trim().min(2, 'Designation is required').max(120),
  })
  .strict();

const adminRegistration = z
  .object({
    accountType: z.literal('ADMIN'),
    ...common,
    office: z.string().trim().min(2, 'Office is required').max(150),
    justification: z.string().trim().min(10, 'Please give a short justification').max(500),
  })
  .strict();

const registerBody = z.discriminatedUnion('accountType', [
  studentRegistration,
  facultyRegistration,
  adminRegistration,
]);

const loginBody = z
  .object({
    email,
    // Do not apply the password policy at login (old passwords must still work); just bound it.
    password: z.string({ required_error: 'Password is required' }).min(1).max(200),
  })
  .strict();

const forgotPasswordBody = z.object({ email }).strict();

const resetPasswordBody = z
  .object({
    token: z.string({ required_error: 'Reset token is required' }).min(20).max(200),
    password: passwordSchema,
  })
  .strict();

module.exports = { registerBody, loginBody, forgotPasswordBody, resetPasswordBody };
