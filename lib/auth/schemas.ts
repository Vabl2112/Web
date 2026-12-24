import { type Entered, z } from "@/lib/zod"

/** The limits of the contract (`RegisterRequest`, `PasswordResetConfirmRequest`); the API checks them again and also the list of common passwords. */
export const MIN_PASSWORD_LENGTH = 10
export const MAX_PASSWORD_LENGTH = 128
export const MAX_NAME_LENGTH = 80
export const MAX_EMAIL_LENGTH = 254

const email = z
  .string()
  .trim()
  .min(1, "Введите адрес почты.")
  .max(MAX_EMAIL_LENGTH, "Адрес слишком длинный.")
  .email("Проверьте адрес почты.")

const newPassword = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `Не короче ${MIN_PASSWORD_LENGTH} символов.`)
  .max(MAX_PASSWORD_LENGTH, `Не длиннее ${MAX_PASSWORD_LENGTH} символов.`)

const name = z.string().trim().min(1, "Введите имя.").max(MAX_NAME_LENGTH, `Не длиннее ${MAX_NAME_LENGTH} символов.`)

const currentPassword = z.string().min(1, "Введите текущий пароль.").max(MAX_PASSWORD_LENGTH, `Не длиннее ${MAX_PASSWORD_LENGTH} символов.`)

const accepted = (message: string) => z.boolean().refine((value) => value, { message })

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Введите пароль.").max(MAX_PASSWORD_LENGTH, `Не длиннее ${MAX_PASSWORD_LENGTH} символов.`),
})

export const registerSchema = z.object({
  email,
  name,
  password: newPassword,
  consent: accepted("Нужно согласие на обработку персональных данных."),
  adult: accepted("Нужно подтвердить, что вам исполнилось 18 лет."),
})

export const forgotPasswordSchema = z.object({ email })

export const resetPasswordSchema = z
  .object({ password: newPassword, repeat: z.string() })
  .refine((values) => values.password === values.repeat, { path: ["repeat"], message: "Пароли не совпадают." })

// The settings of the account (ADR 0040 of the backend): the name at once, the password and the address with the current password.
export const nameSchema = z.object({ name })

export const changePasswordSchema = z
  .object({ current: currentPassword, password: newPassword, repeat: z.string() })
  .refine((values) => values.password === values.repeat, { path: ["repeat"], message: "Пароли не совпадают." })

export const changeEmailSchema = z.object({ email, current: currentPassword })

export type LoginValues = Entered<typeof loginSchema>
export type RegisterValues = Entered<typeof registerSchema>
export type ForgotPasswordValues = Entered<typeof forgotPasswordSchema>
export type ResetPasswordValues = Entered<typeof resetPasswordSchema>
export type NameValues = Entered<typeof nameSchema>
export type ChangePasswordValues = Entered<typeof changePasswordSchema>
export type ChangeEmailValues = Entered<typeof changeEmailSchema>
