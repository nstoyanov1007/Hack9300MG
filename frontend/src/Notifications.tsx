import { useEffect, useState } from 'react'
import { usePortal } from './state'
import { setNewsDevice } from './supabaseApi'
import { Modal } from './ui'

const appId = import.meta.env.VITE_ONESIGNAL_APP_ID?.trim()
const storageKey = 'school-device:' + appId
type SDK = {
  init(options: { appId: string; allowLocalhostAsSecureOrigin: boolean }): Promise<void>
  User: {
    PushSubscription: {
      optIn(): Promise<void>
      optOut(): Promise<void>
      optedIn: boolean
      id: string | null
      addEventListener(event: 'change', listener: () => void): void
      removeEventListener(event: 'change', listener: () => void): void
    }
  }
}
let loading: Promise<SDK> | undefined

function loadSDK() {
  if (!loading) {
    loading = new Promise<SDK>((resolve, reject) => {
      const browser = window as Window & { OneSignalDeferred?: ((sdk: SDK) => void)[] }
      const script = document.createElement('script')
      script.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js'
      script.onerror = () => {
        loading = undefined
        reject(new Error('SDK unavailable'))
      }
      browser.OneSignalDeferred ??= []
      browser.OneSignalDeferred.push(sdk => {
        sdk.init({ appId, allowLocalhostAsSecureOrigin: true }).then(() => resolve(sdk), reject)
      })
      document.head.append(script)
    })
  }
  return loading
}

export function PendingNotifications() {
  const { user } = usePortal()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!user || !appId) return
    const key = storageKey + ':pending:' + user.email.toLowerCase()
    const device = localStorage.getItem(key)
    if (!device || !('Notification' in window) || Notification.permission !== 'granted') return
    setNewsDevice(device, true).then(() => {
      localStorage.setItem(storageKey, user.id)
      localStorage.removeItem(key)
      setFailed(false)
      window.dispatchEvent(new Event('news-device-linked'))
    }).catch(() => setFailed(true))
  }, [user])
  return failed ? <p role="alert">Известията не са активирани. Опитай от „Моят профил“.</p> : null
}

export function Notifications({ onDone, pendingEmail }: { onDone?: () => void; pendingEmail?: string }) {
  const { user } = usePortal()
  const [enabled, setEnabled] = useState(() => !pendingEmail && !!user && !!appId && 'Notification' in window &&
    Notification.permission === 'granted' && localStorage.getItem(storageKey) === user.id)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (onDone || !user || !appId || !('Notification' in window)) return
    let active = true
    let push: SDK['User']['PushSubscription'] | undefined
    function sync() {
      if (active) setEnabled(Notification.permission === 'granted' &&
        localStorage.getItem(storageKey) === user?.id && !!push?.optedIn)
    }
    function refresh() {
      if (localStorage.getItem(storageKey) !== user?.id || Notification.permission !== 'granted') {
        setEnabled(false)
        return
      }
      if (push) return sync()
      loadSDK().then(sdk => {
        if (!active || push) return
        push = sdk.User.PushSubscription
        push.addEventListener('change', sync)
        sync()
      }).catch(() => {
        if (active) setError('Неуспешна връзка с OneSignal. Презареди страницата.')
      })
    }
    refresh()
    window.addEventListener('focus', refresh)
    window.addEventListener('storage', refresh)
    window.addEventListener('news-device-linked', refresh)
    return () => {
      active = false
      push?.removeEventListener('change', sync)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('storage', refresh)
      window.removeEventListener('news-device-linked', refresh)
    }
  }, [user?.id, onDone])

  async function change(enable: boolean) {
    let failure = 'Браузърът не успя да промени разрешението за известия.'
    setPending(true)
    setError('')
    try {
      if (!appId) return setError('Известията още не са настроени от администратора.')
      if (!window.isSecureContext || !('Notification' in window) || !('PushManager' in window) || !('serviceWorker' in navigator)) {
        return setError('Този браузър не поддържа известия на този адрес.')
      }
      if (enable) {
        const permission = Notification.permission === 'default'
          ? await Notification.requestPermission() : Notification.permission
        if (permission === 'denied') return setError('Известията са блокирани. Разреши ги от настройките на сайта в браузъра и опитай отново.')
        if (permission !== 'granted') return setError('Не е дадено разрешение. Известията остават изключени.')
      }
      failure = 'OneSignal не се зареди. Провери връзката и блокиращите разширения.'
      const sdk = await Promise.race([
        loadSDK(),
        new Promise<never>((_, reject) => setTimeout(reject, 15000)),
      ])
      const push = sdk.User.PushSubscription
      failure = 'OneSignal не потвърди промяната на абонамента. Опитай отново.'
      if (enable) {
        if (!push.optedIn) await push.optIn()
        for (let i = 0; i < 150 && (!push.id || !push.optedIn); i++) await new Promise(resolve => setTimeout(resolve, 100))
        if (!push.optedIn || !push.id) return setError('OneSignal не регистрира устройството. Провери дали сайтът разрешава известия и опитай отново.')
        if (pendingEmail) {
          localStorage.setItem(storageKey + ':pending:' + pendingEmail, push.id)
        } else if (user) {
          try {
            await setNewsDevice(push.id, true)
          } catch (reason) {
            await push.optOut().catch(() => undefined)
            if (reason && typeof reason === 'object' && 'code' in reason && reason.code === 'PGRST202') {
              return setError('В Supabase липсва функцията set_news_device. Администраторът трябва да изпълни interests.sql.')
            }
            return setError('Абонаментът не бе записан в Supabase. Опитай отново по-късно.')
          }
          localStorage.setItem(storageKey, user.id)
          localStorage.removeItem(storageKey + ':pending:' + user.email.toLowerCase())
        } else throw new Error()
      } else {
        const device = push.id
        await push.optOut()
        setEnabled(false)
        localStorage.removeItem(storageKey)
        if (user) localStorage.removeItem(storageKey + ':pending:' + user.email.toLowerCase())
        if (device) await setNewsDevice(device, false).catch(() => {
          setError('Известията са спрени в OneSignal, но промяната не е записана в Supabase.')
        })
      }
      setEnabled(enable)
      onDone?.()
    } catch (reason) {
      const detail = reason instanceof Error ? reason.message : String(reason)
      if (/origin|domain|only.*allowed/i.test(detail)) {
        setError(`Адресът на сайта в OneSignal трябва да е ${location.origin}.`)
      } else if (/service.worker|OneSignalSDKWorker|MIME/i.test(detail)) {
        setError('Браузърът не успя да зареди /OneSignalSDKWorker.js от сайта.')
      } else {
        setError(failure)
      }
    } finally {
      setPending(false)
    }
  }

  const message = error && <p role="alert" className="field-error">{error}</p>
  if (!onDone) return <>
    <button type="button" className={enabled ? 'button button-outline' : 'button button-primary'}
      disabled={pending} aria-busy={pending} onClick={() => change(!enabled)}>
      {pending ? 'Моля, изчакай…' : enabled ? 'Изключи известията' : 'Включи известията'}
    </button>
    {message}
  </>
  return <Modal title="Разрешаваш ли известия?" onClose={() => { if (!pending) onDone() }}
    subheading="Ще получаваш известия само за новини по избраните от теб интереси. Абонаментът важи за този браузър и след изход.">
    <div className="profile-actions">
      <button className="button button-primary" disabled={pending} onClick={() => enabled ? onDone() : change(true)}>
        {pending ? 'Моля, изчакай…' : 'Разреши известията'}
      </button>
      <button className="button button-outline" disabled={pending} onClick={() => enabled ? change(false) : onDone()}>
        {enabled ? 'Изключи известията' : error ? 'Продължи' : 'Не, благодаря'}
      </button>
    </div>
    {message}
  </Modal>
}
