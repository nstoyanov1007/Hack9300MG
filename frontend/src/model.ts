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

// Кой добавя събития и школи (базата проверява същото в create_event / create_club)
export function canPublish(role: Role | undefined): boolean {
  return role === 'teacher' || role === 'teacher_admin' || role === 'admin'
}

// Часовете на звънеца. Базата пази само номера на часа. 9. и 10. са за школите следобед.
export const bells: Record<number, [string, string]> = {
  0: ['07:10', '07:55'], // нулев час
  1: ['08:00', '08:45'], 2: ['08:55', '09:40'], 3: ['09:50', '10:35'], 4: ['10:55', '11:40'],
  5: ['11:50', '12:35'], 6: ['12:45', '13:30'], 7: ['13:40', '14:25'], 8: ['14:35', '15:20'],
  9: ['15:30', '16:15'], 10: ['16:25', '17:10'],
}

// day: 1 = понеделник ... 7 = неделя (както в базата)
export const weekdayLabels: Record<number, string> = {
  1: 'Понеделник', 2: 'Вторник', 3: 'Сряда', 4: 'Четвъртък', 5: 'Петък', 6: 'Събота', 7: 'Неделя',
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

// Училище в списъка при регистрация, с неговите класове
export interface SchoolOption {
  id: string
  name: string
  classes: SchoolClass[]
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
  // person id на организатора (събитие) или учителя (школа): той може да го изтрие
  ownerId?: string
  // влезлият потребител е записан
  joined?: boolean
  // школа: кога се събира всяка седмица (day: 1 = понеделник)
  meetings?: { day: number; start: string; end: string }[]
  // събитие: кога свършва
  endTime?: string
}

// Цветовете, които ученикът е избрал за предметите: subjectId -> '#RRGGBB'
export type SubjectColors = Record<string, string>

export const subjectColorPresets = [
  '#FF513D', '#FF8A3D', '#FFC83D', '#78ED2F', '#2FBF71', '#1FB5A8',
  '#3DB7FF', '#4979EA', '#7C5CFF', '#CC95FC', '#FF6FB5', '#8D6E63',
]

export interface Room {
  id: string
  label: string
}

export interface Photo {
  file: File
  alt: string
}

export interface EventDraft {
  title: string
  description: string
  date: string // 2026-12-20
  time: string // 14:30
  durationMinutes: number
  roomId: string
  interestIds: string[]
  photo?: Photo
}

// Един ден от седмицата, в който се събира школата
export interface ClubSlot {
  day: number // 1 = понеделник ... 7 = неделя
  start: string // 15:30
  duration: number // минути
}

export interface ClubDraft {
  name: string
  description: string
  roomId: string
  slots: ClubSlot[]
  // по тях учениците филтрират школите ("Само моите интереси")
  interestIds: string[]
  photo?: Photo
}

export interface ActivitySession {
  id: string
  kind: ActivityKind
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
  schoolId: string
  // Ученик: своят клас. Учител: класът, на който е класен ръководител ('' = не е класен).
  classId: string
  adminCode: string
}

// '15:30' + 90 минути -> '17:00'
export function addMinutes(time: string, minutes: number): string {
  const [hours, mins] = time.split(':').map(Number)
  const total = (hours * 60 + mins + minutes) % (24 * 60)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

// Продължителност за показване: 90 -> '1 ч 30 мин'
export function durationLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return [hours && `${hours} ч`, rest && `${rest} мин`].filter(Boolean).join(' ')
}

// Случайно id (UUID v4). crypto.randomUUID има само на https:// и localhost,
// а getRandomValues работи и когато сайтът е отворен през IP адрес (http://192.168…).
export function randomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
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
