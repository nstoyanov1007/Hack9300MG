import {
  addDays, addMinutes, canManageAppearance, canPublish, randomId, containsTerms, schoolToday, searchTerms, sortLessons, weekday, weekdayLabels,
  type Accent, type Activity, type ActivityKind, type ActivitySession, type ClubDraft, type Credentials, type EventDraft,
  type Lesson, type News, type Person, type PersonKind, type Photo, type Preferences, type Registration, type Role,
  type RoleRequest, type Room, type School, type SchoolOption, type SubjectColors, type User,
} from './model'

const classes = Array.from({ length: 12 }, (_, index) => index + 1).flatMap((grade) => [
  { id: `class-${grade}-a`, label: `${grade}. А клас` },
  { id: `class-${grade}-b`, label: `${grade}. Б клас` },
])

const subjects = [
  { id: 'math', label: 'Математика', rooms: ['102', '104', '106', '205'],
    teachers: ['Ралица Димова', 'Никола Василев', 'Пламена Йорданова', 'Елена Георгиева'] },
  { id: 'bulgarian', label: 'Български език и литература', rooms: ['107', '109', '207', '208'],
    teachers: ['Диана Петкова', 'Ася Симова', 'Димитър Стоянов', 'Мария Иванова'] },
  { id: 'english', label: 'Английски език', rooms: ['111', '114', '210', '302'],
    teachers: ['Валерия Стефанова', 'Илияна Маркова', 'Виктория Костова', 'Теодора Петрова'] },
  { id: 'tech', label: 'Информационни технологии', rooms: ['STEM 1', 'STEM 2', 'STEM 3', 'STEM 4'],
    teachers: ['Симеон Димов', 'Анелия Борисова', 'Георги Драганов', 'Иван Димитров'] },
  { id: 'history', label: 'История и цивилизации', rooms: ['117', '119', '209', '303'],
    teachers: ['Анна Алексиева', 'Христо Михайлов', 'Ива Ангелова', 'Николай Николов'] },
  { id: 'sport', label: 'Физическо възпитание', rooms: ['Салон 1', 'Салон 2', 'Салон 3', 'Салон 4'],
    teachers: ['Десислава Янкова', 'Петър Илиев', 'Моника Велчева', 'Борис Тодоров'] },
]

const startTimes = ['08:00', '08:55', '09:50', '10:55', '11:50', '12:45']
const endTimes = ['08:45', '09:40', '10:35', '11:40', '12:35', '13:30']

const teacherList = subjects.flatMap((subject) => subject.teachers.map((name, group) => ({
  id: `teacher-${subject.id}-${group}`, kind: 'teacher' as const, name,
  subtitle: subject.label, group, subjectId: subject.id,
})))

const studentList = [
  { id: 'alex', name: 'Алекс Михайлов', classId: 'class-10-a' },
  { id: 'sofia', name: 'София Петрова', classId: 'class-10-b' },
  { id: 'martin', name: 'Мартин Димитров', classId: 'class-9-a' },
  { id: 'nina', name: 'Нина Стоянова', classId: 'class-8-a' },
  { id: 'victor', name: 'Виктор Георгиев', classId: 'class-11-a' },
]

const interests = [
  { id: 'tech', label: 'Технологии', description: 'Програмиране, роботика и дигитални проекти.' },
  { id: 'science', label: 'Наука', description: 'Експерименти, открития и състезания.' },
  { id: 'art', label: 'Изкуство', description: 'Рисуване, фотография и дизайн.' },
  { id: 'sport', label: 'Спорт', description: 'Отбори, тренировки и турнири.' },
  { id: 'languages', label: 'Езици', description: 'Разговорни клубове и чужди култури.' },
  { id: 'music', label: 'Музика', description: 'Репетиции, концерти и училищни изяви.' },
  { id: 'books', label: 'Литература', description: 'Книги, творческо писане и четения.' },
  { id: 'community', label: 'Доброволчество', description: 'Каузи и инициативи в училищната общност.' },
]

const demoProfiles: Record<Exclude<Role, 'guest'>, User> = {
  student: {
    id: 'alex', name: 'Алекс Михайлов', email: 'alex@example.com', role: 'student',
    classId: 'class-10-a', interestIds: ['tech', 'science', 'art'],
  },
  teacher: {
    id: 'teacher-math-3', name: 'Елена Георгиева', email: 'elena@example.com', role: 'teacher',
    classId: null, interestIds: ['science'],
  },
  teacher_admin: {
    id: 'teacher-english-3', name: 'Теодора Петрова', email: 'teodora@example.com', role: 'teacher_admin',
    classId: null, interestIds: ['languages'],
  },
  admin: {
    id: 'school-admin', name: 'Даниела Николова', email: 'admin@example.com', role: 'admin',
    classId: null, interestIds: [],
  },
}

const key = (part: string) => 'uchilishten-portal:demo:' + part

export function readLocal<T>(storageKey: string, fallback: T): T {
  try {
    const value = localStorage.getItem(storageKey)
    return value === null ? fallback : JSON.parse(value) as T
  } catch {
    return fallback
  }
}

export function demoSchool(): School {
  const today = schoolToday()
  const year = Number(today.slice(0, 4)) - (today.slice(5, 7) < '09' ? 1 : 0)
  return {
    name: 'Училищен портал',
    year: `${year}/${year + 1}`,
    accent: readLocal<Accent>(demoAccentKey, 'green'),
    classes, interests,
    subjects: [
      ...subjects.map(({ id, label }) => ({ id, label })),
      { id: 'science', label: 'Природни науки' },
      { id: 'art', label: 'Изобразително изкуство' },
      { id: 'music', label: 'Музика' },
    ],
  }
}

// В демо режима има само едно училище
export function demoSchools(): SchoolOption[] {
  return [{ id: 'demo', name: 'Демо училище', classes }]
}

export const demoAccentKey = key('accent')
export const demoSessionKey = key('session')

export function classLessons(classId: string, from: string, to: string): Lesson[] {
  const classIndex = classes.findIndex((entry) => entry.id === classId)
  if (classIndex < 0) return []

  const group = Math.floor(classIndex / subjects.length)
  const lessons: Lesson[] = []

  for (let date = from; date <= to; date = addDays(date, 1)) {
    const day = weekday(date)
    if (day === 0 || day === 6) continue

    for (const [index, startsAt] of startTimes.entries()) {
      const subject = subjects[(classIndex + index + day + 1) % subjects.length]
      lessons.push({
        id: `${classId}-${date}-${index + 1}`, date, period: index + 1,
        subjectId: subject.id, subject: subject.label,
        teacherName: subject.teachers[group], classLabel: classes[classIndex].label,
        room: subject.rooms[group], startsAt, endsAt: endTimes[index],
      })
    }
  }

  return lessons
}

function demoStudents() {
  const registered = demoAccounts().flatMap(({ user }) =>
    user.role === 'student' && user.classId ? [{ id: user.id, name: user.name, classId: user.classId }] : [],
  )
  return [...studentList, ...registered].map((student) => {
    const preferences = readLocal<Preferences>(key(`preferences:${student.id}`), {})
    return { ...student, classId: preferences.classId ?? student.classId }
  })
}

export function demoPeople(query: string, kind: PersonKind | 'all'): Person[] {
  const students = demoStudents().map((student) => ({
    id: student.id, kind: 'student' as const, name: student.name,
    subtitle: classes.find((entry) => entry.id === student.classId)?.label ?? '',
  }))
  const teachers = teacherList.map(({ id, kind, name, subtitle }) => ({ id, kind, name, subtitle }))
  const terms = searchTerms(query)
  return [...teachers, ...students]
    .filter((person) => (kind === 'all' || person.kind === kind) &&
      containsTerms(`${person.name} ${person.subtitle}`, terms))
    .sort((a, b) => a.name.localeCompare(b.name, 'bg'))
}

export function demoPersonLessons(id: string, date: string): Lesson[] {
  const student = demoStudents().find((person) => person.id === id)
  return student ? classLessons(student.classId, date, date) : demoTeachingSchedule(id, date, date)
}

export function demoTeachingSchedule(id: string, from: string, to: string): Lesson[] {
  const teacher = teacherList.find((person) => person.id === id)
  if (!teacher) return []
  const start = teacher.group * subjects.length
  const lessons = classes.slice(start, start + subjects.length)
    .flatMap((entry) => classLessons(entry.id, from, to))
    .filter((lesson) => lesson.subjectId === teacher.subjectId)
  return sortLessons(lessons)
}

const roboticsImage = { image: '/images/robotics.jpg', imageAlt: 'Сглобяване на електронна платка' }
const artImage = { image: '/images/art.jpg', imageAlt: 'Четки с цветни бои' }
const sportsImage = { image: '/images/basketball.jpg', imageAlt: 'Баскетболна топка под коша' }

export function demoNews(): News[] {
  const today = schoolToday()
  return [
    { id: 'basketball-cup', title: 'Записването за баскетболния турнир започна',
      summary: 'Събери отбор от съученици и се включи в турнира между класовете.',
      description: 'Турнирът ще се проведе във физкултурния салон. Запиши отбора си при учителя по физическо възпитание до деня преди турнира. За всяка паралелка има място за един отбор.',
      publishedAt: addDays(today, -3) + 'T09:30:00+02:00', interestIds: ['sport'], subjectIds: ['sport'], ...sportsImage },
    { id: 'robotics-win', title: 'Нашият отбор по роботика спечели първо място',
      summary: 'Учениците представиха автономен робот на регионалното STEM състезание.',
      description: 'В STEM кабинета шест ученици създадоха робот, който следва маршрут и разпознава препятствия. Журито отличи проекта за прецизното изпълнение. Отборът ще покаже робота и на следващата работилница по роботика.',
      publishedAt: today + 'T08:30:00+02:00', interestIds: ['tech', 'science'], subjectIds: ['tech', 'science'], ...roboticsImage },
    { id: 'science-lab', title: 'Отворена лаборатория по природни науки',
      summary: 'Ела да видиш експериментите на учениците и да пробваш част от тях.',
      description: 'В лабораторията по природни науки ще има демонстрации по химия, физика и биология. Учениците ще обяснят как са подготвили експериментите си и ще отговарят на въпроси.',
      publishedAt: addDays(today, -4) + 'T10:00:00+02:00', interestIds: ['science'], subjectIds: ['science'],
      image: '/images/science.jpg', imageAlt: 'Стъклени съдове в научна лаборатория' },
    { id: 'art-show', title: 'Откриваме изложбата „Цветове в училище“',
      summary: 'Виж рисунки, колажи и фотографии на ученици от различни класове.',
      description: 'Изложбата ще бъде подредена във фоайето на първия етаж. Всеки клас може да предложи до три творби. Донеси своята работа в кабинета по изобразително изкуство.',
      publishedAt: addDays(today, -1) + 'T11:00:00+02:00', interestIds: ['art', 'community'], subjectIds: ['art'], ...artImage },
    { id: 'book-donation', title: 'Книги за училищната библиотека',
      summary: 'Инициативата събира запазени книги за общия читателски кът.',
      description: 'Можеш да оставиш запазена художествена или научнопопулярна книга в библиотеката през голямото междучасие. През последната седмица на месеца ще подредим новите книги в читателския кът.',
      publishedAt: addDays(today, -6) + 'T08:00:00+02:00', interestIds: ['books', 'community'], subjectIds: ['bulgarian'] },
  ]
}

export function demoActivities(kind: ActivityKind): Activity[] {
  const today = schoolToday()
  const entries: Activity[] = [
    { id: 'robotics-workshop', kind: 'event', title: 'Работилница по роботика',
      summary: 'Построй и програмирай робот в екип с други ученици.',
      description: 'Ще работим с комплекти за учебна роботика в малки екипи. В края всеки екип ще тества робота си на общо трасе. Подходящо е и за ученици без опит.',
      date: addDays(today, 3), time: '14:30', location: 'STEM 4', contact: 'Иван Димитров',
      interestIds: ['tech', 'science'], subjectIds: ['tech', 'science'], ...roboticsImage },
    { id: 'colors-show', kind: 'event', title: 'Цветове в училище',
      summary: 'Откриване на изложба с рисунки, фотографии и колажи.',
      description: 'Участниците ще разкажат как са създали творбите си. Ела във фоайето и разгледай какво са подготвили съучениците ти.',
      date: addDays(today, 5), time: '14:00', location: 'Фоайе, етаж 1', contact: 'Валентина Колева',
      interestIds: ['art', 'community'], subjectIds: ['art'], ...artImage },
    { id: 'basketball-tournament', kind: 'event', title: 'Баскетболен турнир',
      summary: 'Състезание между отборите на класовете.',
      description: 'Събери отбор от съученици и съобщи имената му на учителя по физическо. Ела 15 минути преди началото за разпределението на мачовете.',
      date: addDays(today, 8), time: '13:45', location: 'Салон 4', contact: 'Борис Тодоров',
      interestIds: ['sport'], subjectIds: ['sport'], ...sportsImage },
    { id: 'math-challenge', kind: 'event', title: 'Математическо предизвикателство',
      summary: 'Решавай логически задачи в отбор от трима.',
      description: 'Предизвикателството е за ученици от 8. до 12. клас. На място ще получиш задачите и необходимите материали.',
      date: addDays(today, 10), time: '14:30', location: 'Кабинет 205', contact: 'Елена Георгиева',
      interestIds: ['science'], subjectIds: ['math'] },
    { id: 'code-club', kind: 'club', title: 'Клуб по програмиране',
      summary: 'Създавай малки игри и уеб приложения с други ученици.',
      description: 'Започваме с кратки практически задачи и преминаваме към проекти по избор. Можеш да се включиш през цялата година. Компютрите и материалите са в кабинета.',
      recurrence: 'Всеки вторник', time: '14:30', location: 'STEM 4', contact: 'Иван Димитров',
      interestIds: ['tech'], subjectIds: ['tech'], ...roboticsImage },
    { id: 'art-club', kind: 'club', title: 'Ателие по рисуване',
      summary: 'Изпробвай различни техники за рисуване и създай своя творба.',
      description: 'Ателието предлага задачи с молив, акварел и колаж. Донеси скицник, ако имаш. Материалите за първото занимание са осигурени.',
      recurrence: 'Всяка сряда', time: '14:15', location: 'Кабинет по изкуства', contact: 'Валентина Колева',
      interestIds: ['art'], subjectIds: ['art'], ...artImage },
    { id: 'basketball-practice', kind: 'club', title: 'Баскетбол след часовете',
      summary: 'Тренировки за начинаещи и напреднали с училищния отбор.',
      description: 'Тренировките започват с упражнения за подаване и стрелба, след което играем кратки мачове. Носи екип и чисти спортни обувки.',
      recurrence: 'Всеки четвъртък', time: '15:00', location: 'Салон 4', contact: 'Борис Тодоров',
      interestIds: ['sport'], subjectIds: ['sport'], ...sportsImage },
    { id: 'english-club', kind: 'club', title: 'Разговорен клуб по английски',
      summary: 'Упражнявай езика с игри, дискусии и кратки презентации.',
      description: 'На всяка среща избираме тема и говорим по двойки или в групи. Клубът е отворен за участници с различно ниво на английски.',
      recurrence: 'Всеки петък', time: '14:00', location: 'Кабинет 302', contact: 'Теодора Петрова',
      interestIds: ['languages'], subjectIds: ['english'] },
  ]
  const joined = new Set(demoEnrolledIds(demoSession()?.id))
  return [...entries, ...readLocal<Activity[]>(addedKey, [])]
    .filter((entry) => entry.kind === kind)
    .map((entry) => ({
      ...entry,
      meetings: entry.meetings ?? seededMeetings[entry.id],
      endTime: entry.endTime ?? (entry.kind === 'event' ? addMinutes(entry.time, 60) : undefined),
      joined: joined.has(entry.id),
    }))
}

// Кога се събират демо школите (day: 1 = понеделник)
const seededMeetings: Record<string, Activity['meetings']> = {
  'code-club': [{ day: 2, start: '14:30', end: '15:30' }],
  'art-club': [{ day: 3, start: '14:15', end: '15:00' }],
  'basketball-practice': [{ day: 4, start: '15:00', end: '16:00' }],
  'english-club': [{ day: 5, start: '14:00', end: '15:00' }],
}

// Записванията в демо режим: потребител -> id-та на школи и събития
const enrolledKey = key('enrolled')
// функция: demoProfiles е дефиниран по-надолу във файла
const defaultEnrollments = (): Record<string, string[]> => ({ [demoProfiles.student.id]: ['code-club', 'art-club', 'english-club'] })

function demoEnrolledIds(userId: string | undefined): string[] {
  if (!userId) return []
  return readLocal<Record<string, string[]>>(enrolledKey, defaultEnrollments())[userId] ?? []
}

export function demoSetEnrolled(activity: Activity, join: boolean): void {
  const user = demoSession()
  if (!user) throw new Error('Влез в профила си, за да се записваш.')
  if (activity.kind === 'club' && user.role !== 'student') throw new Error('За школите се записват само учениците.')
  const all = readLocal<Record<string, string[]>>(enrolledKey, defaultEnrollments())
  const ids = (all[user.id] ?? []).filter((id) => id !== activity.id)
  localStorage.setItem(enrolledKey, JSON.stringify({ ...all, [user.id]: join ? [...ids, activity.id] : ids }))
}

// Събития и школи, добавени от учители в демо режим (пазят се в браузъра)
const addedKey = key('added-activities')

export function demoRooms(): Room[] {
  const names = [...new Set(subjects.flatMap((subject) => subject.rooms))]
  return names.sort((a, b) => a.localeCompare(b, 'bg', { numeric: true })).map((name) => ({ id: name, label: name }))
}

function photoUrl(photo: Photo | undefined): Promise<string | undefined> {
  if (!photo) return Promise.resolve(undefined)
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Снимката не можа да се прочете.'))
    reader.readAsDataURL(photo.file)
  })
}

function saveAdded(activity: Activity) {
  try {
    localStorage.setItem(addedKey, JSON.stringify([...readLocal<Activity[]>(addedKey, []), activity]))
  } catch {
    throw new Error('Снимката е твърде голяма за демо режима. Опитай с по-малка.')
  }
}

function demoPublisher(): User {
  const user = demoSession()
  if (!canPublish(user?.role)) throw new Error('Само учители могат да добавят събития и школи.')
  return user!
}

export async function demoCreateEvent(draft: EventDraft): Promise<void> {
  const user = demoPublisher()
  const image = await photoUrl(draft.photo)
  saveAdded({
    id: `event-${randomId()}`, kind: 'event', title: draft.title,
    summary: draft.description.split(/(?<=[.!?])\s/)[0] ?? '', description: draft.description,
    image, imageAlt: draft.photo?.alt, date: draft.date, time: draft.time,
    endTime: addMinutes(draft.time, draft.durationMinutes || 60),
    location: draft.roomId, contact: user.name, ownerId: user.id,
    interestIds: draft.interestIds, subjectIds: [],
  })
}

export async function demoCreateClub(draft: ClubDraft): Promise<void> {
  const user = demoPublisher()
  const image = await photoUrl(draft.photo)
  const slots = [...draft.slots].sort((a, b) => a.day - b.day || a.start.localeCompare(b.start))
  const days = [...new Set(slots.map((slot) => weekdayLabels[slot.day].toLocaleLowerCase('bg-BG')))]
  saveAdded({
    id: `club-${randomId()}`, kind: 'club', title: draft.name,
    summary: draft.description.split(/(?<=[.!?])\s/)[0] || `Извънкласни занимания по ${draft.name.toLocaleLowerCase('bg-BG')}.`,
    description: draft.description, image, imageAlt: draft.photo?.alt,
    recurrence: 'Всеки ' + days.join(', '), time: `${slots[0].start}–${addMinutes(slots[0].start, slots[0].duration)}`,
    location: draft.roomId, contact: user.name, ownerId: user.id, interestIds: draft.interestIds, subjectIds: [],
    meetings: slots.map((slot) => ({ day: slot.day, start: slot.start, end: addMinutes(slot.start, slot.duration) })),
  })
}

export function demoDeleteActivity(activity: Activity): void {
  const user = demoSession()
  if (!activity.ownerId || (activity.ownerId !== user?.id && !canManageAppearance(user?.role))) {
    throw new Error('Можеш да триеш само своите събития и школи.')
  }
  localStorage.setItem(addedKey, JSON.stringify(readLocal<Activity[]>(addedKey, []).filter((entry) => entry.id !== activity.id)))
}

export function demoEnrolledActivities(userId: string, from: string, to: string): ActivitySession[] {
  const ids = new Set(demoEnrolledIds(userId))
  const clubs = demoActivities('club').filter((entry) => ids.has(entry.id))
  const events = demoActivities('event').filter((entry) => ids.has(entry.id))
  const sessions: ActivitySession[] = []
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const day = weekday(date) || 7
    for (const club of clubs) {
      for (const meeting of club.meetings ?? []) {
        if (meeting.day !== day) continue
        sessions.push({
          id: `${club.id}-${date}-${meeting.start}`, kind: 'club', date, title: club.title,
          startsAt: meeting.start, endsAt: meeting.end, location: club.location, contact: club.contact,
        })
      }
    }
  }
  for (const event of events) {
    if (!event.date || event.date < from || event.date > to) continue
    sessions.push({
      id: event.id, kind: 'event', date: event.date, title: event.title,
      startsAt: event.time, endsAt: event.endTime ?? addMinutes(event.time, 60), location: event.location, contact: event.contact,
    })
  }
  return sessions
}

interface DemoAccount {
  user: User
  verifier: string
  salt: number[]
}

type DemoSessionId = string | null

function demoAccounts(): DemoAccount[] {
  return readLocal<DemoAccount[]>(key('accounts'), [])
}

export function demoSession(): User | null {
  const id = readLocal<DemoSessionId>(key('session'), 'alex')
  if (id === null) return null

  const user = Object.values(demoProfiles).find((item) => item.id === id) ??
    demoAccounts().find((account) => account.user.id === id)?.user
  if (!user) return null
  return { ...user, ...readLocal<Preferences>(key(`preferences:${id}`), {}) }
}

export function demoSignInAs(role: Exclude<Role, 'guest'>): User {
  localStorage.setItem(key('session'), JSON.stringify(demoProfiles[role].id))
  return demoSession()!
}

async function passwordVerifier(password: string, salt: Uint8Array<ArrayBuffer>): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Входът и регистрацията в демо режим изискват HTTPS или localhost. Ако тестваш на същия компютър, отвори адреса Local от терминала на Vite.')
  }
  const encoder = new TextEncoder()
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 210_000, salt }, material, 256)
  return Array.from(new Uint8Array(bits), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export async function demoLogin({ email, password }: Credentials): Promise<User> {
  const account = demoAccounts().find((entry) => entry.user.email === email)
  if (!account || await passwordVerifier(password, new Uint8Array(account.salt)) !== account.verifier) {
    throw new Error('Имейлът или паролата са неправилни.')
  }
  localStorage.setItem(key('session'), JSON.stringify(account.user.id))
  return demoSession()!
}

export async function demoRegister(fields: Registration): Promise<User> {
  if (fields.accountType === 'admin_teacher') {
    throw new Error('Админ паролите работят само с базата данни, не в демо режим.')
  }
  const accounts = demoAccounts()
  if (Object.values(demoProfiles).some((entry) => entry.email === fields.email) ||
      accounts.some((entry) => entry.user.email === fields.email)) {
    throw new Error('Вече има профил с този имейл.')
  }
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const verifier = await passwordVerifier(fields.password, salt)
  const teacher = fields.accountType === 'teacher'
  // Учителят чака одобрение: без роля, а заявката е в самия профил
  const user: User = {
    id: randomId(), name: fields.name, email: fields.email,
    classId: teacher ? null : fields.classId, interestIds: [],
    role: teacher ? 'guest' : 'student', request: teacher ? 'pending' : undefined,
  }
  const latestAccounts = demoAccounts()
  if (latestAccounts.some((entry) => entry.user.email === fields.email)) {
    throw new Error('Вече има профил с този имейл.')
  }
  localStorage.setItem(key('accounts'), JSON.stringify([...latestAccounts, { user, salt: Array.from(salt), verifier }]))
  localStorage.setItem(key('session'), JSON.stringify(user.id))
  return user
}

export function demoRoleRequests(): RoleRequest[] {
  return demoAccounts().filter(({ user }) => user.role === 'guest' && user.request === 'pending')
    .map(({ user }) => ({ id: user.id, name: user.name, email: user.email, createdAt: new Date().toISOString() }))
}

export function demoDecideRoleRequest(id: string, approve: boolean): { emailSent: boolean } {
  if (!canManageAppearance(demoSession()?.role)) throw new Error('Нямаш права да одобряваш заявки.')
  const accounts = demoAccounts().map((account) => account.user.id !== id ? account : {
    ...account,
    user: { ...account.user, role: approve ? 'teacher' as const : 'guest' as const, request: approve ? 'approved' as const : 'rejected' as const },
  })
  localStorage.setItem(key('accounts'), JSON.stringify(accounts))
  return { emailSent: false }
}

export function demoSubjectColors(userId: string): SubjectColors {
  return readLocal<SubjectColors>(key(`subject-colors:${userId}`), {})
}

export function demoSetSubjectColor(subjectId: string, color: string | null): void {
  const user = demoSession()
  if (user?.role !== 'student') throw new Error('Само учениците избират цветове на предметите.')
  const { [subjectId]: _old, ...rest } = demoSubjectColors(user.id)
  localStorage.setItem(key(`subject-colors:${user.id}`), JSON.stringify(color ? { ...rest, [subjectId]: color } : rest))
}

export function demoLogout() {
  localStorage.setItem(key('session'), 'null')
}

export function demoPreferences(changes: Preferences): User {
  const user = demoSession()
  if (!user) throw new Error('Влез в профила си отново.')
  const preferences = { classId: user.classId, interestIds: user.interestIds, ...changes }
  localStorage.setItem(key(`preferences:${user.id}`), JSON.stringify(preferences))
  return { ...user, ...preferences }
}

export function demoUpdateAccent(accent: Accent): Accent {
  if (!canManageAppearance(demoSession()?.role)) throw new Error('Нямаш права за промяна на цветовата гама.')
  localStorage.setItem(demoAccentKey, JSON.stringify(accent))
  return accent
}
