import { createContext, useContext, useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import { api, errorText, isDemo } from './api'
import { demoAccentKey, demoSchool, readLocal } from './demo'
import { palettes, schoolToday, type Accent, type Mode, type Preferences, type School, type User } from './model'

type Result<T> = { requestId: string } & (
  { value: T; error?: never } | { error: string; value?: never }
)

export function useResource<T>(key: string, loader: (signal: AbortSignal) => Promise<T>) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<Result<T>>()
  const run = useEffectEvent(loader)
  const requestId = JSON.stringify([key, attempt])

  useEffect(() => {
    const controller = new AbortController()
    run(controller.signal).then(
      (value) => {
        if (!controller.signal.aborted) setResult({ requestId, value })
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setResult({ requestId, error: errorText(error) })
      },
    )
    return () => controller.abort()
  }, [requestId])

  const current = result?.requestId === requestId ? result : undefined
  return {
    value: current?.value, error: current?.error, loading: !current,
    retry: () => setAttempt((old) => old + 1),
  }
}

interface PortalState {
  school: School | undefined
  user: User | null
  mode: Mode
  today: string
  loading: boolean
  error?: string
  retry: () => void
  setUser: (user: User | null) => void
  setMode: (mode: Mode) => void
  updatePreferences: (changes: Preferences) => Promise<void>
  updateAccent: (accent: Accent) => Promise<void>
}

const PortalContext = createContext<PortalState | null>(null)
const modeKey = 'uchilishten-portal:mode'

export function PortalProvider({ children }: { children: ReactNode }) {
  const boot = useResource('school-and-session', async (signal) => {
    const [school, user] = await Promise.all([api.school(signal), api.session(signal)])
    return { school, user }
  })
  const [today, setToday] = useState(schoolToday)
  useEffect(() => {
    const timer = window.setInterval(() => setToday(schoolToday()), 30_000)
    return () => window.clearInterval(timer)
  }, [])
  const [changedUser, setChangedUser] = useState<User | null | undefined>()
  const sessionRevision = useRef(0)
  const pendingPreferences = useRef(Promise.resolve())
  const user = changedUser === undefined ? boot.value?.user ?? null : changedUser
  // След вход/изход училището се зарежда наново: всеки вижда своето училище
  const userSchool = useResource(`school-${changedUser === undefined ? 'boot' : changedUser?.id ?? 'guest'}`,
    (signal) => changedUser === undefined ? Promise.resolve(undefined) : api.school(signal))
  const [changedAccent, setAccent] = useState<Accent>()
  const baseSchool = userSchool.value ?? boot.value?.school
  const school = baseSchool && { ...baseSchool, accent: changedAccent ?? baseSchool.accent }
  const [mode, setMode] = useState<Mode>(() => {
    const defaultMode = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    return readLocal(modeKey, defaultMode) === 'dark' ? 'dark' : 'light'
  })

  const accent = school?.accent ?? 'green'
  useEffect(() => {
    document.documentElement.dataset.mode = mode
    document.documentElement.dataset.accent = accent in palettes ? accent : 'green'
    document.documentElement.style.colorScheme = mode
    try {
      localStorage.setItem(modeKey, JSON.stringify(mode))
    } catch {
      // The appearance still applies for this session when storage is disabled.
    }
  }, [accent, mode])

  useEffect(() => {
    if (!isDemo) return
    const sync = (event: StorageEvent) => {
      if (event.key === demoAccentKey) setAccent(demoSchool().accent)
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  function setUser(nextUser: User | null) {
    sessionRevision.current += 1
    setChangedUser(nextUser)
  }

  // Вход с друг акаунт (или изход) в друг раздел: показваме този, като който реално сме вътре
  const shownUser = useRef(user)
  shownUser.current = user
  useEffect(() => api.onSessionChange(() => {
    api.session().then((next) => {
      const shown = shownUser.current
      if (next?.id !== shown?.id || next?.role !== shown?.role) {
        sessionRevision.current += 1
        setChangedUser(next)
      }
    }, () => undefined)
  }), [])

  function updatePreferences(changes: Preferences) {
    const revision = sessionRevision.current
    const update = pendingPreferences.current.catch(() => undefined).then(async () => {
      if (revision !== sessionRevision.current) return
      const updated = await api.preferences(changes)
      if (revision === sessionRevision.current) setChangedUser(updated)
    })
    pendingPreferences.current = update
    return update
  }

  async function updateAccent(next: Accent) {
    setAccent(await api.setAccent(next))
  }

  return (
    <PortalContext.Provider value={{
      school, user, mode, today, loading: boot.loading, error: boot.error, retry: boot.retry,
      setUser, setMode, updatePreferences, updateAccent,
    }}>
      {children}
    </PortalContext.Provider>
  )
}

export function usePortal() {
  const value = useContext(PortalContext)
  if (!value) throw new Error('Missing PortalProvider')
  return value
}
