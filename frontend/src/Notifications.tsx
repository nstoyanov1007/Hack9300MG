import { useEffect, useState } from 'react'
import { usePortal } from './state'
import { setNewsDevice } from './supabaseApi'
import { Modal } from './ui'

const appId = import.meta.env.VITE_ONESIGNAL_APP_ID?.trim()
const storageKey = 'school-device:' + appId
type SDK = {
  init(options: { appId: string; allowLocalhostAsSecureOrigin: boolean }): Promise<void>
  User: {
    PushSubscription: { optIn(): Promise<void>; optOut(): Promise<void>; optedIn: boolean; id: string | null }
  }
}
let loading: Promise<SDK> | undefined

function loadSDK() {
  if (!loading) {
    loading = new Promise<SDK>((resolve, reject) => {
      const browser = window as Window & { OneSignalDeferred?: ((sdk: SDK) => void)[] }
      const script = document.createElement('script')
      script.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js'
      script.onerror = reject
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
    if (!device || Notification.permission !== 'granted') return
    setNewsDevice(device, true).then(() => {
      localStorage.setItem(storageKey, user.id)
      localStorage.removeItem(key)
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

  async function change(enable: boolean) {
    setPending(true)
    setError('')
    try {
      if (!appId) return setError('Известията още не са настроени от администратора.')
      if (!window.isSecureContext || !('Notification' in window) || !('PushManager' in window) || !('serviceWorker' in navigator)) {
        return setError('Този браузър не поддържа известия на този адрес.')
      }
      if (enable && await Notification.requestPermission() !== 'granted') {
        return setError('Известията са изключени. Можеш да ги разрешиш от настройките на браузъра.')
      }
      const sdk = await Promise.race([
        loadSDK(),
        new Promise<never>((_, reject) => setTimeout(reject, 15000)),
      ])
      const push = sdk.User.PushSubscription
      if (enable) {
        await push.optIn()
        for (let i = 0; i < 50 && !push.id; i++) await new Promise(resolve => setTimeout(resolve, 100))
        if (!push.optedIn || !push.id) throw new Error()
        if (pendingEmail) {
          localStorage.setItem(storageKey + ':pending:' + pendingEmail, push.id)
        } else if (user) {
          await setNewsDevice(push.id, true)
          localStorage.setItem(storageKey, user.id)
          localStorage.removeItem(storageKey + ':pending:' + user.email.toLowerCase())
        } else throw new Error()
      } else {
        if (push.id) await setNewsDevice(push.id, false)
        await push.optOut()
        localStorage.removeItem(storageKey)
        if (user) localStorage.removeItem(storageKey + ':pending:' + user.email.toLowerCase())
      }
      setEnabled(enable)
      onDone?.()
    } catch {
      setError('Промяната не е потвърдена. Презареди страницата и опитай отново.')
    } finally {
      setPending(false)
    }
  }

  const message = error && <p role="alert" className="field-error">{error}</p>
  if (!onDone) return <>
    <button className="button button-outline" disabled={pending} onClick={() => change(!enabled)}>
      {enabled ? 'Изключи известията' : 'Включи известията'}
    </button>
    {message}
  </>
  return <Modal title="Искаш ли известия?" onClose={() => { if (!pending) onDone() }}
    subheading="Ще получаваш известия само за новини по избраните от теб интереси. Абонаментът важи за този браузър и след изход.">
    <div className="profile-actions">
      <button className="button button-primary" disabled={pending} onClick={() => enabled ? onDone() : change(true)}>Да, искам</button>
      <button className="button button-outline" disabled={pending} onClick={() => enabled ? change(false) : onDone()}>
        {enabled ? 'Изключи известията' : error ? 'Продължи' : 'Не, благодаря'}
      </button>
    </div>
    {message}
  </Modal>
}
