import type { Credentials, Registration } from './model'

export const emailPattern = /^[a-z\d.!#$%&'*+/=?^_`{|}~-]+@(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+[a-z]{2,63}$/i
const passwordPattern = /^(?=.*\p{Lu})(?=.*\p{Ll})(?=.*[0-9])\S{8,128}$/u
const namePattern = /^[\p{L}\p{M}]+(?:[ '\u2019-][\p{L}\p{M}]+)+$/u

export const passwordRequirements = 'Използвай от 8 до 128 знака без интервали, с поне една главна буква, една малка буква и една цифра.'

export interface AuthErrors {
  name?: string
  email?: string
  password?: string
  confirmation?: string
  classId?: string
}

export function validateLogin({ email, password }: Credentials): AuthErrors {
  const errors: AuthErrors = {}
  const localPart = email.split('@')[0]

  if (!emailPattern.test(email) || email.length > 254 || localPart.length > 64 ||
      localPart.startsWith('.') || localPart.endsWith('.') || localPart.includes('..')) {
    errors.email = 'Въведи валиден имейл адрес.'
  }
  if (!passwordPattern.test(password)) {
    errors.password = passwordRequirements
  }
  return errors
}

export function validateRegistration(
  fields: Registration,
  confirmation: string,
  classIds: string[],
): AuthErrors {
  const errors = validateLogin(fields)
  if (fields.name.length < 3 || fields.name.length > 80 || !namePattern.test(fields.name)) {
    errors.name = 'Въведи име и фамилия, като използваш букви.'
  }
  if (!confirmation || fields.password !== confirmation) {
    errors.confirmation = 'Двете пароли трябва да съвпадат.'
  }
  if (!classIds.includes(fields.classId)) {
    errors.classId = 'Избери своя клас.'
  }
  return errors
}
