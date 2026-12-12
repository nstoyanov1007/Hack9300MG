 // Чете и записва данните на портала директно в Supabase.
// Функциите връщат същите типове като демо данните (model.ts),
// така че страниците работят без промени.
// Таблиците са описани в database_prompt.txt / supabase/migrations.

import { createClient, type AuthError, type User as AuthUser } from '@supabase/supabase-js'
import {
  addDays, canManageAppearance, containsTerms, palettes, schoolToday, schoolZone, searchTerms, sortLessons, weekday,
  type Accent, type Activity, type ActivityKind, type ActivitySession, type Credentials, type Lesson, type News,
  type Person, type PersonKind, type Preferences, type Registration, type Role, type School, type User,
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

// Базата пази само номера на часа, затова часовете на звънеца са тук.
const bells: Record<number, [string, string]> = {
  1: ['08:00', '08:45'], 2: ['08:55', '09:40'], 3: ['09:50', '10:35'], 4: ['10:55', '11:40'],
  5: ['11:50', '12:35'], 6: ['12:45', '13:30'], 7: ['13:40', '14:25'], 8: ['14:35', '15:20'],
}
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
  return 'student'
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
    over_request_rate_limit: 'Твърде много опити. Изчакай и опитай отново.',
    over_email_send_rate_limit: 'Твърде много опити. Изчакай и опитай отново.',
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
  return {
    id: String(row.person_id),
    name: fullName(person),
    email: authUser.email ?? '',
    role: toRole(person.person_roles.map((entry) => entry.roles?.name ?? '')),
    classId: person.student_classes[0] ? String(person.student_classes[0].class_id) : null,
    interestIds: person.person_interests.map((entry) => String(entry.interest_id)),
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

// Групите не са свързани директно с клас, затова класът на групата
// се взима от учениците в нея (student_groups -> student_classes -> class).
async function groupClassLabels(groupIds: number[], signal?: AbortSignal): Promise<Map<number, string>> {
  const labels = new Map<number, string>()
  if (!groupIds.length) return labels
  const members = await rows<{
    group_id: number
    persons: { student_classes: { classes: { graduation_year: number; letter: string } | null }[] } | null
  }>(withSignal(db().from('student_groups')
    .select('group_id, persons(student_classes(classes(graduation_year, letter)))')
    .in('group_id', groupIds), signal))
  for (const member of members) {
    const entry = member.persons?.student_classes[0]?.classes
    if (entry && !labels.has(member.group_id)) labels.set(member.group_id, classLabel(entry))
  }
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

// Keeps only the student's own group when a class is split ("група 1" / "група 2").
// A student who is in none of the groups of that subject still sees all of them.
function ownGroupsOnly(periods: PeriodRow[], ownGroupIds: Set<number>): PeriodRow[] {
  const key = (period: PeriodRow) => `${period.groups?.subjects?.subject_id}:${period.groups?.preparation}`
  const assigned = new Set(periods.filter((period) => period.groups?.name && ownGroupIds.has(period.group_id)).map(key))
  return periods.filter((period) => !period.groups?.name || ownGroupIds.has(period.group_id) || !assigned.has(key(period)))
}

// studentId: show the timetable as this student sees it (only their own groups).
async function classSchedule(
  classId: number, from: string, to: string, signal?: AbortSignal, studentId?: number,
): Promise<Lesson[]> {
  const [classRows, students] = await Promise.all([
    rows<{ graduation_year: number; letter: string }>(withSignal(db().from('classes')
      .select('graduation_year, letter').eq('class_id', classId), signal)),
    rows<{ student_id: number }>(withSignal(db().from('student_classes')
      .select('student_id').eq('class_id', classId), signal)),
  ])
  if (!students.length) return []

  const memberships = await rows<{ student_id: number; group_id: number }>(withSignal(db().from('student_groups')
    .select('student_id, group_id').in('student_id', students.map((entry) => entry.student_id)), signal))
  const classPeriods = await periodsWhere('group_id', unique(memberships.map((entry) => entry.group_id)), signal)
  const periods = studentId === undefined ? classPeriods : ownGroupsOnly(classPeriods,
    new Set(memberships.filter((entry) => entry.student_id === studentId).map((entry) => entry.group_id)))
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
  subjects: { subject_id: number; subject_name: string; images: ImageRow } | null
  persons: Name
  periods: { day_of_week: number; period_number: number; rooms: { name: string } | null }[]
}

const clubColumns =
  'group_id, subjects!inner(subject_id, subject_name, extracurricular, images(url, alt_text)), ' +
  'persons(first_name, last_name), periods(day_of_week, period_number, rooms(name))'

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
    const [schools, interests, subjects] = await Promise.all([
      rows<{ school_id: number; name: string }>(withSignal(db().from('schools')
        .select('school_id, name').order('school_id').limit(1), signal)),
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

  async session(_signal?: AbortSignal): Promise<User | null> {
    const profile = await currentProfile()
    // Акаунт без човек в базата: излизаме, за да може да се влезе с друг.
    if (!profile && (await db().auth.getSession()).data.session) await db().auth.signOut()
    return profile
  },

  async login({ email, password }: Credentials): Promise<User> {
    const { data, error } = await db().auth.signInWithPassword({ email, password })
    if (error) throw authError(error)
    return profileOrSignOut(data.user)
  },

  async register(fields: Registration): Promise<User> {
    // Тригерът в базата създава persons, users, ролята student и класа.
    const { data, error } = await db().auth.signUp({
      email: fields.email,
      password: fields.password,
      options: { data: { name: fields.name, class_id: fields.classId } },
    })
    if (error) throw authError(error)
    if (!data.session || !data.user) {
      throw new NoticeError('Профилът е създаден. Потвърди имейла си от писмото, което ти изпратихме, и после влез.')
    }
    return profileOrSignOut(data.user)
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

  async schedule(classId: string, from: string, to: string, signal?: AbortSignal): Promise<Lesson[]> {
    // A student looking at their own class sees only their own groups.
    const profile = await currentProfile()
    const studentId = profile?.role === 'student' && profile.classId === classId ? Number(profile.id) : undefined
    return classSchedule(Number(classId), from, to, signal, studentId)
  },

  async teachingSchedule(userId: string, from: string, to: string, signal?: AbortSignal): Promise<Lesson[]> {
    return teacherSchedule(Number(userId), from, to, signal)
  },

  async enrolledActivities(userId: string, from: string, to: string, signal?: AbortSignal): Promise<ActivitySession[]> {
    const memberships = await rows<{ group_id: number }>(withSignal(db().from('student_groups')
      .select('group_id').eq('student_id', Number(userId)), signal))
    if (!memberships.length) return []
    const clubs = await rows<ClubRow>(withSignal(clubsQuery().in('group_id', memberships.map((entry) => entry.group_id)), signal))

    const sessions: ActivitySession[] = []
    for (let date = from; date <= to; date = addDays(date, 1)) {
      for (const club of clubs) {
        for (const period of club.periods.filter((entry) => entry.day_of_week === dbDay(date))) {
          const [startsAt, endsAt] = bell(period.period_number)
          sessions.push({
            id: `${club.group_id}-${date}-${period.period_number}`, date,
            title: club.subjects?.subject_name ?? '', startsAt, endsAt,
            location: period.rooms?.name ?? '', contact: fullName(club.persons) || undefined,
          })
        }
      }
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
    const [studentClass] = await rows<{ class_id: number }>(withSignal(db().from('student_classes')
      .select('class_id').eq('student_id', Number(id)), signal))
    return studentClass
      ? classSchedule(studentClass.class_id, date, date, signal, Number(id))
      : teacherSchedule(Number(id), date, date, signal)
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
    if (kind === 'event') {
      const events = await rows<{
        event_id: number; title: string; start_time: string; images: ImageRow
        rooms: { name: string } | null; persons: Name
        event_interests: { interest_id: number }[]; event_subjects: { subject_id: number }[]
      }>(withSignal(db().from('events')
        .select('event_id, title, start_time, images(url, alt_text), rooms(name), persons(first_name, last_name), ' +
          'event_interests(interest_id), event_subjects(subject_id)')
        .gte('start_time', schoolToday()).order('start_time'), signal))
      return events.map((entry): Activity => {
        const start = new Date(entry.start_time)
        return {
          id: `event-${entry.event_id}`, kind: 'event', title: entry.title, summary: '', description: '',
          ...imageFields(entry.images),
          date: sofiaDate.format(start), time: sofiaTime.format(start),
          location: entry.rooms?.name ?? '', contact: fullName(entry.persons),
          interestIds: entry.event_interests.map((tag) => String(tag.interest_id)),
          subjectIds: entry.event_subjects.map((tag) => String(tag.subject_id)),
        }
      })
    }

    const clubs = await rows<ClubRow>(withSignal(clubsQuery(), signal))
    return clubs.map((club): Activity => {
      const periods = [...club.periods].sort((a, b) => a.day_of_week - b.day_of_week || a.period_number - b.period_number)
      const subject = club.subjects?.subject_name ?? ''
      return {
        id: `club-${club.group_id}`, kind: 'club', title: subject,
        summary: `Извънкласни занимания по ${subject.toLocaleLowerCase('bg-BG')}.`, description: '',
        ...imageFields(club.subjects?.images ?? null),
        recurrence: unique(periods.map((entry) => weekdayNames[entry.day_of_week])).join(', '),
        time: periods[0] ? bell(periods[0].period_number)[0] : '',
        location: periods[0]?.rooms?.name ?? '', contact: fullName(club.persons),
        interestIds: [], subjectIds: club.subjects ? [String(club.subjects.subject_id)] : [],
      }
    })
  },
}
