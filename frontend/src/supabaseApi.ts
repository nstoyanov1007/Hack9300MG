 // Чете и записва данните на портала директно в Supabase.
// Функциите връщат същите типове като демо данните (model.ts),
// така че страниците работят без промени.
// Таблиците са описани в database_prompt.txt / supabase/migrations.

import { createClient, type AuthError, type User as AuthUser } from '@supabase/supabase-js'
import {
  addDays, addMinutes, bells, randomId, canManageAppearance, containsTerms, palettes, schoolToday, schoolZone, searchTerms, sortLessons, weekday,
  type Accent, type Activity, type ActivityKind, type ActivitySession, type ClubDraft, type Credentials, type EventDraft,
  type Lesson, type News, type Person, type PersonKind, type Photo, type Preferences, type Registration, type RequestStatus,
  type Role, type RoleRequest, type Room, type School, type SchoolOption, type SubjectColors, type User,
} from './model'

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? ''
const publishableKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ?? ''

export const isSupabase = Boolean(url && publishableKey)
const client = isSupabase ? createClient(url, publishableKey) : null

// Не е грешка: действието е успешно, но потребителят трябва да направи още една стъпка.
// Страниците го показват като съобщение, а не като червена грешка.
export class NoticeError extends Error {}

function db() {
  if (!client) throw new Error('Supabase is not configured')
  return client
}

// ---------------------------------------------------------------------
// Помощни функции
// ---------------------------------------------------------------------

// Базата пази само номера на часа, затова часовете на звънеца са в model.ts.
const bell = (period: number): [string, string] => bells[period] ?? ['', '']

// В базата day_of_week е 1 = понеделник ... 7 = неделя, а weekday() дава 0 = неделя.
const dbDay = (date: string) => weekday(date) || 7

const weekdayNames: Record<number, string> = {
  1: 'Всеки понеделник', 2: 'Всеки вторник', 3: 'Всяка сряда', 4: 'Всеки четвъртък',
  5: 'Всеки петък', 6: 'Всяка събота', 7: 'Всяка неделя',
}

type Name = { first_name: string; last_name: string } | null

function fullName(person: Name): string {
  return person ? [person.first_name, person.last_name].filter(Boolean).join(' ') : ''
}

// Учебната година свършва през лятото: през декември 2026 тя е 2026/2027.
function schoolYearEnd(): number {
  const today = schoolToday()
  const year = Number(today.slice(0, 4))
  return today.slice(5, 7) < '09' ? year : year + 1
}

// Класът се пази като година на завършване + буква. 2028 'А' през 2026/27 е 11. А клас.
function classLabel(entry: { graduation_year: number; letter: string }): string {
  return `${12 - (entry.graduation_year - schoolYearEnd())}. ${entry.letter} клас`
}

function toRole(names: string[]): Role {
  const admin = names.some((name) => ['admin', 'teacherAdmin', 'headAdmin'].includes(name))
  const teacher = names.some((name) => ['teacher', 'lector', 'teacherAdmin'].includes(name))
  if (admin && teacher) return 'teacher_admin'
  if (admin) return 'admin'
  if (teacher) return 'teacher'
  if (names.includes('student')) return 'student'
  return 'guest' // напр. учител, чиято заявка чака одобрение
}

function firstSentence(text: string): string {
  return text.match(/^.*?[.!?](?=\s|$)/s)?.[0] ?? text
}

const sofiaDate = new Intl.DateTimeFormat('sv-SE', { timeZone: schoolZone, year: 'numeric', month: '2-digit', day: '2-digit' })
const sofiaTime = new Intl.DateTimeFormat('en-GB', { timeZone: schoolZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

function unique<T>(values: T[]): T[] {
  return [...new Set(values)]
}

// Изпълнява заявка и връща редовете. Грешките от базата са на английски,
// затова страницата показва общото съобщение, а подробностите отиват в конзолата.
async function rows<T>(query: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const { data, error } = await query
  if (error) {
    console.error(error)
    throw new Error(error.message)
  }
  return (data ?? []) as T[]
}

function withSignal<Q extends { abortSignal(signal: AbortSignal): Q }>(query: Q, signal?: AbortSignal): Q {
  return signal ? query.abortSignal(signal) : query
}

function authError(error: AuthError): Error {
  console.error(error)
  const messages: Record<string, string> = {
    invalid_credentials: 'Имейлът или паролата са неправилни.',
    user_already_exists: 'Вече има профил с този имейл.',
    email_exists: 'Вече има профил с този имейл.',
    email_not_confirmed: 'Потвърди имейла си, преди да влезеш.',
    weak_password: 'Паролата е твърде слаба.',
    over_request_rate_limit: 'Твърде много заявки. Изчакай поне минута, преди да опиташ отново.',
    over_email_send_rate_limit: 'Достигнат е лимитът за изпращане на имейли. Провери пощата си и папка „Спам“. Ако няма писмо, опитай по-късно.',
  }
  return new Error(messages[error.code ?? ''] ?? 'Услугата е временно недостъпна. Опитай отново.')
}

// ---------------------------------------------------------------------
// Профил на логнатия потребител (users -> persons -> роли, клас, интереси)
// ---------------------------------------------------------------------

interface ProfileRow {
  person_id: number
  persons: {
    first_name: string
    last_name: string
    person_roles: { roles: { name: string } | null }[]
    student_classes: { class_id: number }[]
    person_interests: { interest_id: number }[]
  } | null
}

async function loadProfile(authUser: AuthUser): Promise<User | null> {
  const [row] = await rows<ProfileRow>(db().from('users')
    .select('person_id, persons(first_name, last_name, person_roles(roles(name)), student_classes(class_id), person_interests(interest_id))')
    .eq('user_id', authUser.id))
  if (!row?.persons) return null

  const person = row.persons
  const role = toRole(person.person_roles.map((entry) => entry.roles?.name ?? ''))
  // Профил без роля: показваме докъде е заявката му за учител
  const [request] = role === 'guest' ? await rows<{ status: RequestStatus }>(db().from('role_requests')
    .select('status').eq('person_id', row.person_id).order('created_at', { ascending: false }).limit(1)) : []
  return {
    id: String(row.person_id),
    name: fullName(person),
    email: authUser.email ?? '',
    role,
    classId: person.student_classes[0] ? String(person.student_classes[0].class_id) : null,
    interestIds: person.person_interests.map((entry) => String(entry.interest_id)),
    request: request?.status,
  }
}

async function currentProfile(): Promise<User | null> {
  const { data, error } = await db().auth.getSession()
  if (error) throw authError(error)
  return data.session ? loadProfile(data.session.user) : null
}

async function profileOrSignOut(authUser: AuthUser): Promise<User> {
  const profile = await loadProfile(authUser)
  if (profile) return profile
  await db().auth.signOut()
  throw new Error('Профилът не е свързан с човек от училището. Свържи се с администратор.')
}

// ---------------------------------------------------------------------
// Учебна програма (Period + groups + subject + rooms + Substitutions)
// ---------------------------------------------------------------------

type Preparation = 'general' | 'extended' | 'profile'

// ПП = профилирана подготовка, РП = разширена подготовка: "Информатика (ПП)"
const preparationTags: Record<Preparation, string> = { general: '', extended: ' (РП)', profile: ' (ПП)' }

function lessonTitle(subject: string, preparation: Preparation): string {
  return subject + preparationTags[preparation]
}

interface PeriodRow {
  period_id: number
  group_id: number
  day_of_week: number
  period_number: number
  rooms: { name: string } | null
  groups: {
    teacher_id: number | null
    name: string | null
    preparation: Preparation
    subjects: { subject_id: number; subject_name: string; extracurricular: boolean } | null
    persons: Name
  } | null
}

interface SubstitutionRow {
  period_id: number
  date: string
  teacher_id: number
  persons: Name
}

const periodColumns =
  'period_id, group_id, day_of_week, period_number, rooms(name), ' +
  'groups(teacher_id, name, preparation, subjects(subject_id, subject_name, extracurricular), persons(first_name, last_name))'

async function periodsWhere(column: 'group_id' | 'period_id', ids: number[], signal?: AbortSignal): Promise<PeriodRow[]> {
  if (!ids.length) return []
  const periods = await rows<PeriodRow>(withSignal(db().from('periods').select(periodColumns).in(column, ids), signal))
  // Извънкласните групи се показват като дейности, не в програмата.
  return periods.filter((period) => !period.groups?.subjects?.extracurricular)
}

async function substitutionsFor(periodIds: number[], from: string, to: string, signal?: AbortSignal): Promise<SubstitutionRow[]> {
  if (!periodIds.length) return []
  return rows<SubstitutionRow>(withSignal(db().from('substitutions')
    .select('period_id, date, teacher_id, persons(first_name, last_name)')
    .in('period_id', periodIds).gte('date', from).lte('date', to), signal))
}

// Класът на всяка група идва от groups.class_id (клубовете нямат клас).
async function groupClassLabels(groupIds: number[], signal?: AbortSignal): Promise<Map<number, string>> {
  const labels = new Map<number, string>()
  if (!groupIds.length) return labels
  const groups = await rows<{ group_id: number; classes: { graduation_year: number; letter: string } | null }>(
    withSignal(db().from('groups').select('group_id, classes(graduation_year, letter)').in('group_id', groupIds), signal))
  for (const group of groups) if (group.classes) labels.set(group.group_id, classLabel(group.classes))
  return labels
}

// Превръща седмичните часове в уроци за всяка дата от from до to.
function expandLessons(
  periods: PeriodRow[], substitutions: SubstitutionRow[], from: string, to: string,
  labels: Map<number, string>, keep: (teacherId: number | null) => boolean,
): Lesson[] {
  const lessons: Lesson[] = []
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const day = dbDay(date)
    for (const period of periods) {
      if (period.day_of_week !== day || !period.groups) continue
      const substitution = substitutions.find((entry) => entry.period_id === period.period_id && entry.date === date)
      if (!keep(substitution ? substitution.teacher_id : period.groups.teacher_id)) continue
      const [startsAt, endsAt] = bell(period.period_number)
      lessons.push({
        id: `${period.period_id}-${date}`, date, period: period.period_number,
        subjectId: String(period.groups.subjects?.subject_id ?? ''),
        subject: lessonTitle(period.groups.subjects?.subject_name ?? '', period.groups.preparation),
        detail: period.groups.name ?? undefined, // "група 1" when the class is split
        teacherName: fullName(substitution ? substitution.persons : period.groups.persons) || undefined,
        classLabel: labels.get(period.group_id),
        room: period.rooms?.name ?? '', startsAt, endsAt,
      })
    }
  }
  return sortLessons(lessons)
}

// A student's own timetable: their class, but only their own groups. null = not a student in a class.
async function studentSchedule(studentId: number, from: string, to: string, signal?: AbortSignal): Promise<Lesson[] | null> {
  const [studentClass] = await rows<{ class_id: number }>(withSignal(db().from('student_classes')
    .select('class_id').eq('student_id', studentId), signal))
  return studentClass ? classSchedule(studentClass.class_id, from, to, signal, studentId) : null
}

// Keeps only the student's own group when a class is split ("група 1" / "група 2").
// Every student has a group in each split subject: a trigger on student_classes takes care of it.
function ownGroupsOnly(periods: PeriodRow[], ownGroupIds: Set<number>): PeriodRow[] {
  return periods.filter((period) => !period.groups?.name || ownGroupIds.has(period.group_id))
}

// The class timetable comes from the groups of that class (groups.class_id).
// studentId: show it as this student sees it (only their own groups).
async function classSchedule(
  classId: number, from: string, to: string, signal?: AbortSignal, studentId?: number,
): Promise<Lesson[]> {
  const [classRows, groups, memberships] = await Promise.all([
    rows<{ graduation_year: number; letter: string }>(withSignal(db().from('classes')
      .select('graduation_year, letter').eq('class_id', classId), signal)),
    rows<{ group_id: number }>(withSignal(db().from('groups').select('group_id').eq('class_id', classId), signal)),
    studentId === undefined ? Promise.resolve([]) : rows<{ group_id: number }>(withSignal(db().from('student_groups')
      .select('group_id').eq('student_id', studentId), signal)),
  ])
  const classPeriods = await periodsWhere('group_id', groups.map((entry) => entry.group_id), signal)
  const periods = studentId === undefined ? classPeriods
    : ownGroupsOnly(classPeriods, new Set(memberships.map((entry) => entry.group_id)))
  const substitutions = await substitutionsFor(periods.map((entry) => entry.period_id), from, to, signal)

  const label = classRows[0] ? classLabel(classRows[0]) : undefined
  const labels = new Map(periods.map((entry) => [entry.group_id, label ?? '']))
  return expandLessons(periods, substitutions, from, to, labels, () => true)
}

async function teacherSchedule(personId: number, from: string, to: string, signal?: AbortSignal): Promise<Lesson[]> {
  const [groups, coverRows] = await Promise.all([
    rows<{ group_id: number }>(withSignal(db().from('groups').select('group_id').eq('teacher_id', personId), signal)),
    rows<{ period_id: number }>(withSignal(db().from('substitutions')
      .select('period_id').eq('teacher_id', personId).gte('date', from).lte('date', to), signal)),
  ])
  const [own, covered] = await Promise.all([
    periodsWhere('group_id', groups.map((entry) => entry.group_id), signal),
    periodsWhere('period_id', unique(coverRows.map((entry) => entry.period_id)), signal),
  ])
  const periods = [...own, ...covered.filter((entry) => !own.some((item) => item.period_id === entry.period_id))]
  const [substitutions, labels] = await Promise.all([
    substitutionsFor(periods.map((entry) => entry.period_id), from, to, signal),
    groupClassLabels(unique(periods.map((entry) => entry.group_id)), signal),
  ])
  return expandLessons(periods, substitutions, from, to, labels, (teacherId) => teacherId === personId)
}

// ---------------------------------------------------------------------
// Извънкласни групи (subject.extracurricular = true) като клубове
// ---------------------------------------------------------------------

// Linked row from the images table (null when there is no image)
type ImageRow = { url: string; alt_text: string | null } | null

function imageFields(image: ImageRow) {
  return { image: image?.url, imageAlt: image?.alt_text ?? '' }
}

interface ClubRow {
  group_id: number
  teacher_id: number | null
  subjects: { subject_id: number; subject_name: string; description: string | null; images: ImageRow } | null
  persons: Name
  periods: ClubPeriod[]
  club_interests: { interest_id: number }[]
}

interface ClubPeriod {
  day_of_week: number
  period_number: number | null
  start_time: string | null // '15:30:00'
  duration_min: number | null
  rooms: { name: string } | null
}

// person_id на влезлия потребител (null без вход)
async function myPersonId(signal?: AbortSignal): Promise<number | null> {
  const { data: { session } } = await db().auth.getSession()
  if (!session) return null
  const [row] = await rows<{ person_id: number }>(withSignal(db().from('users')
    .select('person_id').eq('user_id', session.user.id), signal))
  return row?.person_id ?? null
}

// Продължителност на събитие от базата ('01:30:00') -> минути; без продължителност - 1 час
function intervalMinutes(value: string | null): number {
  const match = value?.match(/^(\d+):(\d{2})/)
  return match ? Number(match[1]) * 60 + Number(match[2]) : 60
}

interface EventRow {
  event_id: number; title: string; description: string | null; start_time: string; duration: string | null
  organiser_id: number | null; images: ImageRow; rooms: { name: string } | null; persons: Name
  event_interests: { interest_id: number }[]
}

const eventColumns = 'event_id, title, description, start_time, duration, organiser_id, images(url, alt_text), rooms(name), ' +
  'persons(first_name, last_name), event_interests(interest_id)'

// Дата, начало и край на събитието по часовото време в София
function eventTimes(entry: EventRow): { date: string; start: string; end: string } {
  const start = new Date(entry.start_time)
  const time = sofiaTime.format(start)
  return { date: sofiaDate.format(start), start: time, end: addMinutes(time, intervalMinutes(entry.duration)) }
}

// Новите школи имат начален час и продължителност; старите - номер на учебен час
function clubTimes(period: ClubPeriod): [string, string] {
  if (period.start_time && period.duration_min) {
    const start = period.start_time.slice(0, 5)
    return [start, addMinutes(start, period.duration_min)]
  }
  return bell(period.period_number ?? 0)
}

const clubColumns =
  'group_id, teacher_id, subjects!inner(subject_id, subject_name, extracurricular, description, images(url, alt_text)), ' +
  'persons(first_name, last_name), periods(day_of_week, period_number, start_time, duration_min, rooms(name)), ' +
  'club_interests(interest_id)'

// Качва снимката в bucket "photos" и връща публичния ѝ URL
async function uploadPhoto(photo: Photo | undefined): Promise<{ url: string | null; alt: string | null }> {
  if (!photo) return { url: null, alt: null }
  const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[photo.file.type]
  if (!extension) throw new Error('Снимката трябва да е JPG, PNG или WEBP.')
  if (photo.file.size > 5 * 1024 * 1024) throw new Error('Снимката трябва да е до 5 MB.')
  const path = `${randomId()}.${extension}`
  const { error } = await db().storage.from('photos').upload(path, photo.file, { contentType: photo.file.type })
  if (error) {
    console.error(error)
    throw new Error('Снимката не можа да се качи. Опитай отново.')
  }
  return { url: db().storage.from('photos').getPublicUrl(path).data.publicUrl, alt: photo.alt.trim() || null }
}

// Грешките от create_event / create_club са на български; другите са общи
function publishError(error: { code?: string; message: string }): Error {
  console.error(error)
  if (error.code === '42501' || error.code === '22023' || error.code === 'P0002') return new Error(error.message)
  if (error.code === '23514') return new Error('Провери деня и часа.')
  return new Error('Услугата е временно недостъпна. Опитай отново.')
}

function clubsQuery() {
  return db().from('groups').select(clubColumns).eq('subjects.extracurricular', true)
}

// ---------------------------------------------------------------------
// Цветът на портала: в базата няма място за него, затова се пази в браузъра.
// ---------------------------------------------------------------------

const accentKey = 'uchilishten-portal:accent'

function storedAccent(): Accent {
  try {
    const value = JSON.parse(localStorage.getItem(accentKey) ?? '"green"') as string
    return value in palettes ? value as Accent : 'green'
  } catch {
    return 'green'
  }
}

// ---------------------------------------------------------------------
// API за страниците: същите функции и типове като в api.ts
// ---------------------------------------------------------------------

export async function setNewsDevice(device: string, enabled: boolean) {
  const { error } = await db().rpc('set_news_device', { device, enabled })
  if (error) throw error
}

export const supabaseApi = {
  async school(signal?: AbortSignal): Promise<School> {
    // Училището на влезлия потребител; без вход - първото
    const { data: { session } } = await db().auth.getSession()
    const mine = session ? (await rows<{ persons: { school_id: number | null } | null }>(withSignal(db().from('users')
      .select('persons(school_id)').eq('user_id', session.user.id), signal)))[0]?.persons?.school_id ?? null : null
    const schoolQuery = db().from('schools').select('school_id, name')
    const [schools, interests, subjects] = await Promise.all([
      rows<{ school_id: number; name: string }>(withSignal(
        (mine === null ? schoolQuery : schoolQuery.eq('school_id', mine)).order('school_id').limit(1), signal)),
      rows<{ interest_id: number; name: string }>(withSignal(db().from('interests')
        .select('interest_id, name').order('name'), signal)),
      rows<{ subject_id: number; subject_name: string }>(withSignal(db().from('subjects')
        .select('subject_id, subject_name').order('subject_name'), signal)),
    ])
    const school = schools[0]
    const classes = school ? await rows<{ class_id: number; graduation_year: number; letter: string }>(
      withSignal(db().from('classes').select('class_id, graduation_year, letter').eq('school_id', school.school_id)
        .order('graduation_year', { ascending: false }).order('letter'), signal)) : []
    const end = schoolYearEnd()

    return {
      name: school?.name ?? 'Училищен портал',
      year: `${end - 1}/${end}`,
      accent: storedAccent(),
      classes: classes.map((entry) => ({ id: String(entry.class_id), label: classLabel(entry) })),
      interests: interests.map((entry) => ({ id: String(entry.interest_id), label: entry.name, description: '' })),
      subjects: subjects.map((entry) => ({ id: String(entry.subject_id), label: entry.subject_name })),
    }
  },

  // Всички училища с класовете им, за избора при регистрация (четат се и без вход)
  async schools(signal?: AbortSignal): Promise<SchoolOption[]> {
    const [schools, classes] = await Promise.all([
      rows<{ school_id: number; name: string }>(withSignal(db().from('schools').select('school_id, name'), signal)),
      rows<{ class_id: number; school_id: number; graduation_year: number; letter: string }>(withSignal(db().from('classes')
        .select('class_id, school_id, graduation_year, letter')
        .order('graduation_year', { ascending: false }).order('letter'), signal)),
    ])
    return schools
      .map((school) => ({
        id: String(school.school_id), name: school.name,
        classes: classes.filter((entry) => entry.school_id === school.school_id)
          .map((entry) => ({ id: String(entry.class_id), label: classLabel(entry) })),
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'bg'))
  },

  async session(_signal?: AbortSignal): Promise<User | null> {
    const profile = await currentProfile()
    // Акаунт без човек в базата: излизаме, за да може да се влезе с друг.
    if (!profile && (await db().auth.getSession()).data.session) await db().auth.signOut()
    return profile
  },

  // Supabase пази един вход за всички раздели на браузъра. Ако в друг раздел се влезе
  // с друг акаунт, заявките оттук тръгват като него, затова страницата трябва да разбере.
  onSessionChange(callback: () => void): () => void {
    const { data } = db().auth.onAuthStateChange((event) => {
      // setTimeout: Supabase не позволява нови заявки вътре в този callback
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') setTimeout(callback, 0)
    })
    return () => data.subscription.unsubscribe()
  },

  async login({ email, password }: Credentials): Promise<User> {
    const { data, error } = await db().auth.signInWithPassword({ email, password })
    if (error) throw authError(error)
    return profileOrSignOut(data.user)
  },

  async register(fields: Registration): Promise<User> {
    const { accountType } = fields

    // Админ-учител: първо проверяваме кода. Тази функция брои грешните опити
    // (тригерът не може, защото при грешка базата отменя и записа на опита).
    if (accountType === 'admin_teacher') {
      const { data: check, error: checkError } = await db().rpc('check_registration_code', {
        p_email: fields.email, p_code: fields.adminCode, p_school_id: Number(fields.schoolId),
      })
      if (checkError) {
        console.error(checkError)
        throw new Error('Услугата е временно недостъпна. Опитай отново.')
      }
      const { valid, attempts_left: left } = check as { valid: boolean; attempts_left: number }
      if (!valid) {
        throw new Error(left <= 0
          ? 'Регистрацията е отказана: 5 грешни опита с кода. Свържи се с администратора.'
          : `Грешна админ парола за това училище. ${left === 1 ? 'Остава 1 опит.' : `Остават ${left} опита.`}`)
      }
    }

    // Тригерите в базата създават persons, users и според вида акаунт:
    // ученик -> роля student и клас; учител -> заявка за одобрение; админ-учител -> ролите от кода.
    const { data, error } = await db().auth.signUp({
      email: fields.email,
      password: fields.password,
      options: {
        data: {
          name: fields.name,
          account_type: accountType,
          school_id: fields.schoolId,
          ...(accountType === 'student'
            ? { class_id: fields.classId }
            : { homeroom_class_id: fields.classId || null }),
          ...(accountType === 'admin_teacher' ? { admin_code: fields.adminCode } : {}),
        },
      },
    })
    if (error) {
      // Тригерът отказа (напр. кодът току-що е използван от друг): Supabase връща обща грешка
      if (accountType === 'admin_teacher' && (error.status ?? 0) >= 500) {
        console.error(error)
        throw new Error('Админ паролата не беше приета. Провери я или поискай нова.')
      }
      throw authError(error)
    }
    if (!data.session || !data.user) {
      throw new NoticeError(accountType === 'teacher'
        ? 'Профилът е създаден. Потвърди имейла си от писмото, което ти изпратихме, и после влез. Ролята „учител“ ще получиш, когато администратор одобри заявката ти.'
        : 'Профилът е създаден. Потвърди имейла си от писмото, което ти изпратихме, и после влез.')
    }
    return profileOrSignOut(data.user)
  },

  // Чакащите заявки на учители. RLS показва всички заявки само на админите.
  async roleRequests(signal?: AbortSignal): Promise<RoleRequest[]> {
    const requests = await rows<{
      request_id: number; email: string; created_at: string
      persons: Name; classes: { graduation_year: number; letter: string } | null
    }>(withSignal(db().from('role_requests')
      .select('request_id, email, created_at, persons!role_requests_person_id_fkey(first_name, last_name), classes(graduation_year, letter)')
      .eq('status', 'pending').order('created_at'), signal))
    return requests.map((entry) => ({
      id: String(entry.request_id), name: fullName(entry.persons), email: entry.email,
      classLabel: entry.classes ? classLabel(entry.classes) : undefined, createdAt: entry.created_at,
    }))
  },

  // Одобрява или отказва. Правата се проверяват в базата (decide_role_request).
  // Връща дали е изпратен имейл на учителя.
  async decideRoleRequest(id: string, approve: boolean): Promise<{ emailSent: boolean }> {
    const { error } = await db().rpc('decide_role_request', { p_request_id: Number(id), p_approve: approve })
    if (error) {
      console.error(error)
      throw new Error(error.code === '42501' ? 'Нямаш права да одобряваш заявки.'
        : error.message === 'Заявката вече е обработена.' ? error.message
        : 'Услугата е временно недостъпна. Опитай отново.')
    }
    const { data, error: mailError } = await db().functions.invoke('notify-role-decision', { body: { requestId: Number(id) } })
    if (mailError) console.error(mailError)
    return { emailSent: Boolean((data as { sent?: boolean } | null)?.sent) }
  },

  async logout(): Promise<void> {
    const { error } = await db().auth.signOut()
    if (error) throw authError(error)
  },

  async preferences(changes: Preferences): Promise<User> {
    const profile = await currentProfile()
    if (!profile) throw new Error('Влез в профила си отново.')
    const personId = Number(profile.id)

    if (changes.interestIds) {
      await rows(db().from('person_interests').delete().eq('person_id', personId))
      if (changes.interestIds.length) {
        await rows(db().from('person_interests').insert(
          changes.interestIds.map((id) => ({ person_id: personId, interest_id: Number(id) }))))
      }
    }
    if (changes.classId !== undefined) {
      await rows(db().from('student_classes').delete().eq('student_id', personId))
      if (changes.classId) {
        await rows(db().from('student_classes').insert({ student_id: personId, class_id: Number(changes.classId) }))
      }
    }

    const updated = await currentProfile()
    if (!updated) throw new Error('Влез в профила си отново.')
    return updated
  },

  async setAccent(accent: Accent): Promise<Accent> {
    const profile = await currentProfile()
    if (!canManageAppearance(profile?.role)) throw new Error('Нямаш права за промяна на цветовата гама.')
    localStorage.setItem(accentKey, JSON.stringify(accent))
    return accent
  },

  // The whole class: every group, so група 1 and група 2 can be in the same period.
  async schedule(classId: string, from: string, to: string, signal?: AbortSignal): Promise<Lesson[]> {
    return classSchedule(Number(classId), from, to, signal)
  },

  // Only the student's own lessons (their own група), never two at once.
  async mySchedule(userId: string, from: string, to: string, signal?: AbortSignal): Promise<Lesson[]> {
    return await studentSchedule(Number(userId), from, to, signal) ?? []
  },

  async teachingSchedule(userId: string, from: string, to: string, signal?: AbortSignal): Promise<Lesson[]> {
    return teacherSchedule(Number(userId), from, to, signal)
  },

  // Школите (всяка седмица) и събитията, за които човекът е записан, между from и to
  async enrolledActivities(userId: string, from: string, to: string, signal?: AbortSignal): Promise<ActivitySession[]> {
    const [memberships, participations] = await Promise.all([
      rows<{ group_id: number }>(withSignal(db().from('student_groups')
        .select('group_id').eq('student_id', Number(userId)), signal)),
      rows<{ events: EventRow | null }>(withSignal(db().from('event_participants')
        .select(`events(${eventColumns})`).eq('person_id', Number(userId)), signal)),
    ])
    const clubs = memberships.length
      ? await rows<ClubRow>(withSignal(clubsQuery().in('group_id', memberships.map((entry) => entry.group_id)), signal))
      : []

    const sessions: ActivitySession[] = []
    for (let date = from; date <= to; date = addDays(date, 1)) {
      for (const club of clubs) {
        for (const period of club.periods.filter((entry) => entry.day_of_week === dbDay(date))) {
          const [startsAt, endsAt] = clubTimes(period)
          sessions.push({
            id: `club-${club.group_id}-${date}-${startsAt}`, kind: 'club', date,
            title: club.subjects?.subject_name ?? '', startsAt, endsAt,
            location: period.rooms?.name ?? '', contact: fullName(club.persons) || undefined,
          })
        }
      }
    }
    for (const { events: event } of participations) {
      if (!event) continue
      const { date, start, end } = eventTimes(event)
      if (date < from || date > to) continue
      sessions.push({
        id: `event-${event.event_id}`, kind: 'event', date, title: event.title, startsAt: start, endsAt: end,
        location: event.rooms?.name ?? '', contact: fullName(event.persons) || undefined,
      })
    }
    return sessions
  },

  async people(q: string, kind: PersonKind | 'all', signal?: AbortSignal): Promise<Person[]> {
    const persons = await rows<{
      person_id: number
      first_name: string
      last_name: string
      person_roles: { roles: { name: string } | null }[]
      student_classes: { classes: { graduation_year: number; letter: string } | null }[]
      groups: { subjects: { subject_name: string } | null }[]
    }>(withSignal(db().from('persons').select(
      'person_id, first_name, last_name, person_roles(roles(name)), ' +
      'student_classes(classes(graduation_year, letter)), groups(subjects(subject_name))'), signal))

    const terms = searchTerms(q)
    return persons.flatMap((person): Person[] => {
      const roles = person.person_roles.map((entry) => entry.roles?.name ?? '')
      const personKind: PersonKind | null = roles.includes('student') ? 'student'
        : roles.some((name) => ['teacher', 'lector', 'teacherAdmin'].includes(name)) ? 'teacher' : null
      if (!personKind) return []
      const studentClass = person.student_classes[0]?.classes
      const subtitle = personKind === 'student'
        ? studentClass ? classLabel(studentClass) : ''
        : unique(person.groups.map((entry) => entry.subjects?.subject_name ?? '').filter(Boolean)).join(', ')
      return [{ id: String(person.person_id), name: fullName(person), kind: personKind, subtitle }]
    })
      .filter((person) => (kind === 'all' || person.kind === kind) && containsTerms(`${person.name} ${person.subtitle}`, terms))
      .sort((a, b) => a.name.localeCompare(b.name, 'bg'))
  },

  async personSchedule(id: string, date: string, signal?: AbortSignal): Promise<Lesson[]> {
    const lessons = await studentSchedule(Number(id), date, date, signal)
    return lessons ?? teacherSchedule(Number(id), date, date, signal)
  },

  async news(signal?: AbortSignal): Promise<News[]> {
    const news = await rows<{
      news_id: number; title: string; content: string; images: ImageRow; created_at: string
      news_interests: { interest_id: number }[]
    }>(withSignal(db().from('news').select('news_id, title, content, images(url, alt_text), created_at, news_interests(interest_id)')
      .order('created_at', { ascending: false }), signal))
    return news.map((entry) => ({
      id: String(entry.news_id), title: entry.title,
      summary: firstSentence(entry.content), description: entry.content,
      ...imageFields(entry.images),
      interestIds: entry.news_interests.map((tag) => String(tag.interest_id)),
      subjectIds: [], publishedAt: entry.created_at,
    }))
  },

  async activities(kind: ActivityKind, signal?: AbortSignal): Promise<Activity[]> {
    const me = await myPersonId(signal)
    if (kind === 'event') {
      const [events, mine] = await Promise.all([
        rows<EventRow>(withSignal(db().from('events').select(eventColumns)
          .gte('start_time', schoolToday()).order('start_time'), signal)),
        me === null ? [] : rows<{ event_id: number }>(withSignal(db().from('event_participants')
          .select('event_id').eq('person_id', me), signal)),
      ])
      const joined = new Set(mine.map((entry) => entry.event_id))
      return events.map((entry): Activity => {
        const { date, start, end } = eventTimes(entry)
        return {
          id: `event-${entry.event_id}`, kind: 'event', title: entry.title,
          summary: entry.description ? firstSentence(entry.description) : '', description: entry.description ?? '',
          ownerId: entry.organiser_id === null ? undefined : String(entry.organiser_id),
          ...imageFields(entry.images),
          date, time: start, endTime: end,
          location: entry.rooms?.name ?? '', contact: fullName(entry.persons),
          interestIds: entry.event_interests.map((tag) => String(tag.interest_id)),
          subjectIds: [],
          joined: joined.has(entry.event_id),
        }
      })
    }

    const [clubs, mine] = await Promise.all([
      rows<ClubRow>(withSignal(clubsQuery(), signal)),
      me === null ? [] : rows<{ group_id: number }>(withSignal(db().from('student_groups')
        .select('group_id').eq('student_id', me), signal)),
    ])
    const joined = new Set(mine.map((entry) => entry.group_id))
    return clubs.map((club): Activity => {
      const periods = [...club.periods].sort((a, b) =>
        a.day_of_week - b.day_of_week || clubTimes(a)[0].localeCompare(clubTimes(b)[0]))
      const subject = club.subjects?.subject_name ?? ''
      const description = club.subjects?.description ?? ''
      return {
        id: `club-${club.group_id}`, kind: 'club', title: subject,
        summary: description ? firstSentence(description) : `Извънкласни занимания по ${subject.toLocaleLowerCase('bg-BG')}.`,
        description,
        ownerId: club.teacher_id === null ? undefined : String(club.teacher_id),
        ...imageFields(club.subjects?.images ?? null),
        recurrence: unique(periods.map((entry) => weekdayNames[entry.day_of_week])).join(', '),
        time: periods[0] ? clubTimes(periods[0]).join('–') : '',
        location: periods[0]?.rooms?.name ?? '', contact: fullName(club.persons),
        interestIds: club.club_interests.map((tag) => String(tag.interest_id)),
        subjectIds: club.subjects ? [String(club.subjects.subject_id)] : [],
        joined: joined.has(club.group_id),
        meetings: periods.map((period) => {
          const [start, end] = clubTimes(period)
          return { day: period.day_of_week, start, end }
        }),
      }
    })
  },

  // Записване / отписване: проверките (влязъл, с роля, предстоящо събитие) са в базата
  async setEnrolled(activity: Activity, join: boolean): Promise<void> {
    const id = Number(activity.id.replace(/^(event|club)-/, ''))
    const { error } = activity.kind === 'club'
      ? await db().rpc(join ? 'join_club' : 'leave_club', { p_group_id: id })
      : await db().rpc(join ? 'join_event' : 'leave_event', { p_event_id: id })
    if (error) throw publishError(error)
  },

  // Цветовете на предметите, които ученикът си е избрал (RLS: само неговите)
  async subjectColors(userId: string, signal?: AbortSignal): Promise<SubjectColors> {
    const colors = await rows<{ subject_id: number; color_hex: string }>(withSignal(db().from('student_subject_colors')
      .select('subject_id, color_hex').eq('student_id', Number(userId)), signal))
    return Object.fromEntries(colors.map((entry) => [String(entry.subject_id), entry.color_hex.toUpperCase()]))
  },

  // color = null: връща цвета по подразбиране (трие реда)
  async setSubjectColor(subjectId: string, color: string | null): Promise<void> {
    const profile = await currentProfile()
    if (profile?.role !== 'student') throw new Error('Само учениците избират цветове на предметите.')
    const match = { student_id: Number(profile.id), subject_id: Number(subjectId) }
    if (color === null) {
      await rows(db().from('student_subject_colors').delete().match(match))
      return
    }
    await rows(db().from('student_subject_colors')
      .upsert({ ...match, color_hex: color }, { onConflict: 'student_id,subject_id' }))
  },

  async rooms(signal?: AbortSignal): Promise<Room[]> {
    const rooms = await rows<{ room_id: number; name: string }>(withSignal(db().from('rooms')
      .select('room_id, name'), signal))
    return rooms.map((entry) => ({ id: String(entry.room_id), label: entry.name }))
      .sort((a, b) => a.label.localeCompare(b.label, 'bg', { numeric: true }))
  },

  // create_event в базата проверява дали човекът е учител или админ
  async createEvent(draft: EventDraft): Promise<void> {
    const photo = await uploadPhoto(draft.photo)
    const { error } = await db().rpc('create_event', {
      p_title: draft.title, p_description: draft.description,
      p_start: `${draft.date} ${draft.time}`, p_duration_min: draft.durationMinutes,
      p_room_id: draft.roomId ? Number(draft.roomId) : null,
      p_image_url: photo.url, p_image_alt: photo.alt,
      // събитията имат само интереси (предметите се припокриваха с тях)
      p_interest_ids: draft.interestIds.map(Number), p_subject_ids: [],
    })
    if (error) throw publishError(error)
  },

  async createClub(draft: ClubDraft): Promise<void> {
    const photo = await uploadPhoto(draft.photo)
    const { error } = await db().rpc('create_club', {
      p_name: draft.name, p_description: draft.description,
      p_room_id: draft.roomId ? Number(draft.roomId) : null,
      p_image_url: photo.url, p_image_alt: photo.alt, p_slots: draft.slots,
      p_interest_ids: draft.interestIds.map(Number),
    })
    if (error) throw publishError(error)
  },

  // Събитие: RLS позволява на организатора и админите. Школа: delete_club проверява същото.
  async deleteActivity(activity: Activity): Promise<void> {
    const id = Number(activity.id.replace(/^(event|club)-/, ''))
    if (activity.kind === 'club') {
      const { error } = await db().rpc('delete_club', { p_group_id: id })
      if (error) throw publishError(error)
      return
    }
    const deleted = await rows(db().from('events').delete().eq('event_id', id).select('event_id'))
    if (!deleted.length) throw new Error('Можеш да триеш само своите събития.')
  },
}
