export const palettes = {
  green: { label: 'Зелено', light: '#78ED2F', dark: '#8ADD50' },
  purple: { label: 'Лилаво', light: '#CC95FC', dark: '#C69AF5' },
  blue: { label: 'Синьо', light: '#4979EA', dark: '#7C9CFF' },
  yellow: { label: 'Жълто', light: '#FFEF30', dark: '#E8DB54' },
  red: { label: 'Червено', light: '#FF513D', dark: '#FF7866' },
} as const

export type Accent = keyof typeof palettes
export type Mode = 'light' | 'dark'
// guest: профил без роля, напр. учител, чиято заявка още чака одобрение
export type Role = 'student' | 'teacher' | 'admin' | 'teacher_admin' | 'guest'
export type ActivityKind = 'event' | 'club'
export type PersonKind = 'teacher' | 'student'

export const roleLabels: Record<Role, string> = {
  student: 'Ученик',
  teacher: 'Учител',
  admin: 'Администратор',
  teacher_admin: 'Учител-администратор',
  guest: 'Без роля',
}

// "Аз съм: Ученик / Учител / Админ-учител" във формата за регистрация
export type AccountType = 'student' | 'teacher' | 'admin_teacher'

export const accountTypeLabels: Record<AccountType, string> = {
  student: 'Ученик',
  teacher: 'Учител',
  admin_teacher: 'Админ-учител',
}

export type RequestStatus = 'pending' | 'approved' | 'rejected'

// Заявка на учител, която админът одобрява или отказва
export interface RoleRequest {
  id: string
  name: string
  email: string
  classLabel?: string
  createdAt: string
}

// Профил без роля вижда само началото, събитията, новините и личните страници.
export const guestPaths = ['/', '/sabitia', '/novini', '/interesi', '/za-men']

export function hasTeachingSchedule(role: Role | undefined): boolean {
  return role === 'teacher' || role === 'teacher_admin'
}

export function canManageAppearance(role: Role | undefined): boolean {
  return role === 'admin' || role === 'teacher_admin'
}

export interface SchoolClass {
  id: string
  label: string
}

export interface Interest {
  id: string
  label: string
  description: string
}

export interface Subject {
  id: string
  label: string
}

export interface School {
  name: string
  year: string
  accent: Accent
  classes: SchoolClass[]
  interests: Interest[]
  subjects: Subject[]
}

export interface User {
  id: string
  name: string
  email: string
  role: Role
  classId: string | null
  interestIds: string[]
  // Последната заявка за роля "учител" (само за профили без роля)
  request?: RequestStatus
}

export type Preferences = Partial<Pick<User, 'classId' | 'interestIds'>>

export interface Lesson {
  id: string
  date: string
  period: number
  subjectId: string
  subject: string
  // Small line under the subject, e.g. "група 1"
  detail?: string
  teacherName?: string
  classLabel?: string
  room: string
  startsAt: string
  endsAt: string
}

export interface Person {
  id: string
  name: string
  kind: PersonKind
  subtitle: string
}

interface Entry {
  id: string
  title: string
  summary: string
  description: string
  image?: string
  imageAlt?: string
  interestIds: string[]
  subjectIds: string[]
}

export interface News extends Entry {
  publishedAt: string
}

export interface Activity extends Entry {
  kind: ActivityKind
  date?: string
  time: string
  recurrence?: string
  location: string
  contact: string
}

export interface ActivitySession {
  id: string
  date: string
  title: string
  startsAt: string
  endsAt: string
  location: string
  contact?: string
}

export type Content = News | Activity

export interface Credentials {
  email: string
  password: string
}

export interface Registration extends Credentials {
  name: string
  accountType: AccountType
  // Ученик: своят клас. Учител: класът, на който е класен ръководител ('' = не е класен).
  classId: string
  adminCode: string
}

export const schoolZone = 'Europe/Sofia'
const dayKey = new Intl.DateTimeFormat('sv-SE', {
  timeZone: schoolZone, year: 'numeric', month: '2-digit', day: '2-digit',
})

export function schoolToday(): string {
  return dayKey.format(new Date())
}

function dateAtNoon(date: string): Date {
  return new Date(date + 'T12:00:00Z')
}

export function addDays(date: string, count: number): string {
  const utc = dateAtNoon(date)
  utc.setUTCDate(utc.getUTCDate() + count)
  return utc.toISOString().slice(0, 10)
}

export function weekday(date: string): number {
  return dateAtNoon(date).getUTCDay()
}

export function mondayOf(date: string): string {
  return addDays(date, -((weekday(date) + 6) % 7))
}

export function formatDay(date: string, options: Intl.DateTimeFormatOptions): string {
  return dateAtNoon(date).toLocaleDateString('bg-BG', { ...options, timeZone: 'UTC' })
}

export function formatNewsDate(
  date: string,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' },
): string {
  return new Date(date).toLocaleDateString('bg-BG', { ...options, timeZone: schoolZone })
}

export function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toLocaleUpperCase('bg-BG')
}

export function capitalize(value: string): string {
  return value.charAt(0).toLocaleUpperCase('bg-BG') + value.slice(1)
}

export function searchTerms(value: string): string[] {
  return value.normalize('NFKC').toLocaleLowerCase('bg-BG').trim().split(/\s+/).filter(Boolean)
}

export function containsTerms(value: string, terms: string[]): boolean {
  const normalized = value.normalize('NFKC').toLocaleLowerCase('bg-BG')
  return terms.every((term) => normalized.includes(term))
}

export function matchesInterests(content: Content, ids: string[]): boolean {
  return content.interestIds.some((id) => ids.includes(id))
}

export function newestFirst(news: News[]): News[] {
  return [...news].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
}

export function sortLessons(lessons: Lesson[]): Lesson[] {
  return [...lessons].sort((a, b) =>
    a.date.localeCompare(b.date) || a.startsAt.localeCompare(b.startsAt) || a.period - b.period,
  )
}
