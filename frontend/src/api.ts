import {
  classLessons, demoActivities, demoCreateClub, demoCreateEvent, demoDecideRoleRequest, demoDeleteActivity,
  demoEnrolledActivities, demoLogin, demoLogout, demoNews, demoPeople, demoPersonLessons, demoPreferences, demoRegister,
  demoRoleRequests, demoRooms, demoSchool, demoSchools, demoSession, demoSessionKey, demoSetEnrolled, demoSetSubjectColor, demoSubjectColors, demoTeachingSchedule,
  demoUpdateAccent,
} from './demo'
import type {
  Accent, Activity, ActivityKind, ActivitySession, ClubDraft, Credentials, EventDraft, Lesson, News, Person,
  PersonKind, Preferences, Registration, RoleRequest, Room, School, SchoolOption, SubjectColors, User,
} from './model'
import { isSupabase, supabaseApi } from './supabaseApi'

const apiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/+$/, '') ?? ''
export const isDemo = !apiBase && !isSupabase

class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')
  if (options.body) headers.set('Content-Type', 'application/json')
  const response = await fetch(apiBase + path, { ...options, headers, credentials: 'include' })

  if (!response.ok) {
    const message = {
      401: 'Влез в профила си отново.',
      403: 'Нямаш достъп до тази информация.',
      404: 'Информацията вече не е налична.',
      409: 'Вече има профил с този имейл.',
      422: 'Провери въведените данни и опитай отново.',
      429: 'Твърде много опити. Изчакай и опитай отново.',
    }[response.status] ?? 'Услугата е временно недостъпна. Опитай отново.'
    throw new ApiError(response.status, message)
  }

  return response.status === 204 ? undefined as T : response.json() as Promise<T>
}

function query(params: Record<string, string>): string {
  return '?' + new URLSearchParams(params).toString()
}

const restApi = {
  async school(signal?: AbortSignal): Promise<School> {
    return isDemo ? demoSchool() : request('/school', { signal })
  },
  async schools(signal?: AbortSignal): Promise<SchoolOption[]> {
    return isDemo ? demoSchools() : request('/schools', { signal })
  },
  async session(signal?: AbortSignal): Promise<User | null> {
    if (isDemo) return demoSession()
    try {
      return await request('/auth/session', { signal })
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null
      throw error
    }
  },
  async login(fields: Credentials): Promise<User> {
    if (isDemo) return demoLogin(fields)
    try {
      return await request('/auth/login', { method: 'POST', body: JSON.stringify(fields) })
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) throw new Error('Имейлът или паролата са неправилни.')
      throw error
    }
  },
  async register(fields: Registration): Promise<User> {
    return isDemo ? demoRegister(fields) : request('/auth/signup', { method: 'POST', body: JSON.stringify(fields) })
  },
  async logout(): Promise<void> {
    return isDemo ? demoLogout() : request('/auth/logout', { method: 'POST' })
  },
  // Вход/изход в друг раздел на браузъра. Връща функция, която спира следенето.
  onSessionChange(callback: () => void): () => void {
    if (!isDemo) return () => {}
    const listener = (event: StorageEvent) => { if (event.key === demoSessionKey) callback() }
    window.addEventListener('storage', listener)
    return () => window.removeEventListener('storage', listener)
  },
  async roleRequests(signal?: AbortSignal): Promise<RoleRequest[]> {
    return isDemo ? demoRoleRequests() : request('/admin/role-requests', { signal })
  },
  async decideRoleRequest(id: string, approve: boolean): Promise<{ emailSent: boolean }> {
    return isDemo ? demoDecideRoleRequest(id, approve)
      : request(`/admin/role-requests/${encodeURIComponent(id)}`, { method: 'POST', body: JSON.stringify({ approve }) })
  },
  async preferences(changes: Preferences): Promise<User> {
    return isDemo ? demoPreferences(changes) : request('/me/preferences', { method: 'PATCH', body: JSON.stringify(changes) })
  },
  async setAccent(accent: Accent): Promise<Accent> {
    if (isDemo) return demoUpdateAccent(accent)
    const result = await request<{ accent: Accent }>('/admin/appearance', {
      method: 'PATCH', body: JSON.stringify({ accent }),
    })
    return result.accent
  },
  // The whole class: every group, so група 1 and група 2 can be in the same period.
  async schedule(classId: string, from: string, to: string, signal?: AbortSignal): Promise<Lesson[]> {
    return isDemo ? classLessons(classId, from, to) : request('/schedule' + query({ classId, from, to }), { signal })
  },
  // Only the student's own lessons (their own група), never two at once.
  async mySchedule(_userId: string, from: string, to: string, signal?: AbortSignal): Promise<Lesson[]> {
    if (isDemo) {
      const classId = demoSession()?.classId
      return classId ? classLessons(classId, from, to) : []
    }
    return request('/me/schedule' + query({ from, to }), { signal })
  },
  async teachingSchedule(userId: string, from: string, to: string, signal?: AbortSignal): Promise<Lesson[]> {
    return isDemo ? demoTeachingSchedule(userId, from, to)
      : request('/me/teaching-schedule' + query({ from, to }), { signal })
  },
  async enrolledActivities(userId: string, from: string, to: string, signal?: AbortSignal): Promise<ActivitySession[]> {
    return isDemo ? demoEnrolledActivities(userId, from, to)
      : request('/me/activities' + query({ from, to }), { signal })
  },
  async people(q: string, kind: PersonKind | 'all', signal?: AbortSignal): Promise<Person[]> {
    return isDemo ? demoPeople(q, kind) : request('/people' + query({ q, kind }), { signal })
  },
  async personSchedule(id: string, date: string, signal?: AbortSignal): Promise<Lesson[]> {
    return isDemo ? demoPersonLessons(id, date) : request(`/people/${encodeURIComponent(id)}/schedule` + query({ date }), { signal })
  },
  async news(signal?: AbortSignal): Promise<News[]> {
    return isDemo ? demoNews() : request('/news', { signal })
  },
  async setEnrolled(activity: Activity, join: boolean): Promise<void> {
    return isDemo ? demoSetEnrolled(activity, join)
      : request(`/activities/${encodeURIComponent(activity.id)}/enrollment`, { method: join ? 'PUT' : 'DELETE' })
  },
  async activities(kind: ActivityKind, signal?: AbortSignal): Promise<Activity[]> {
    return isDemo ? demoActivities(kind) : request('/activities' + query({ kind }), { signal })
  },
  async subjectColors(userId: string, signal?: AbortSignal): Promise<SubjectColors> {
    return isDemo ? demoSubjectColors(userId) : request('/me/subject-colors', { signal })
  },
  async setSubjectColor(subjectId: string, color: string | null): Promise<void> {
    return isDemo ? demoSetSubjectColor(subjectId, color)
      : request(`/me/subject-colors/${encodeURIComponent(subjectId)}`, { method: color ? 'PUT' : 'DELETE',
        body: color ? JSON.stringify({ color }) : undefined })
  },
  async rooms(signal?: AbortSignal): Promise<Room[]> {
    return isDemo ? demoRooms() : request('/rooms', { signal })
  },
  async createEvent(draft: EventDraft): Promise<void> {
    if (isDemo) return demoCreateEvent(draft)
    throw new Error('Добавянето на събития работи с Supabase или в демо режим.')
  },
  async createClub(draft: ClubDraft): Promise<void> {
    if (isDemo) return demoCreateClub(draft)
    throw new Error('Добавянето на школи работи с Supabase или в демо режим.')
  },
  async deleteActivity(activity: Activity): Promise<void> {
    return isDemo ? demoDeleteActivity(activity) : request(`/activities/${encodeURIComponent(activity.id)}`, { method: 'DELETE' })
  },
}

// With VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY set, the pages read from Supabase.
export const api: typeof restApi = isSupabase ? supabaseApi : restApi

export function errorText(error: unknown): string {
  if (error instanceof ApiError ||
      ((isDemo || isSupabase) && error instanceof Error && !/^[\x00-\x7f]+$/.test(error.message))) {
    return error.message
  }
  if (error instanceof Error && error.message === 'Имейлът или паролата са неправилни.') return error.message
  // Истинската причина остава в конзолата (F12), за да може да се намери
  console.error(error)
  return 'Възникна грешка при връзката. Опитай отново.'
}
