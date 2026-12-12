import { ArrowLeft, ArrowRight, BookOpen, Eye, EyeOff, GraduationCap, Moon, Presentation, Shield, ShieldCheck, Sun } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, errorText, isDemo } from './api'
import { demoSignInAs } from './demo'
import { hasTeachingSchedule, roleLabels, type Registration, type Role } from './model'
import { usePortal } from './state'
import { NoticeError } from './supabaseApi'
import { Notifications } from './Notifications'
import { ErrorState, NoticeState } from './ui'
import { passwordRequirements, validateLogin, validateRegistration, type AuthErrors } from './validation'

const demoRoles = [
  { role: 'student', icon: GraduationCap },
  { role: 'teacher', icon: Presentation },
  { role: 'teacher_admin', icon: ShieldCheck },
  { role: 'admin', icon: Shield },
] as const

export function Auth({ signup = false }: { signup?: boolean }) {
  const { school, user, mode, setMode, setUser } = usePortal()
  const navigate = useNavigate()
  const [errors, setErrors] = useState<AuthErrors>({})
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)
  const [askPush, setAskPush] = useState(false)
  const [pendingEmail, setPendingEmail] = useState('')
  const [showPasswords, setShowPasswords] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const fields: Registration = {
      name: String(form.get('name') ?? '').trim().replace(/\s+/g, ' '),
      email: String(form.get('email') ?? '').trim().toLowerCase(),
      password: String(form.get('password') ?? ''),
      classId: String(form.get('classId') ?? ''),
    }
    const violations = signup
      ? validateRegistration(fields, String(form.get('confirmation') ?? ''), school?.classes.map((entry) => entry.id) ?? [])
      : validateLogin(fields)
    setErrors(violations)
    setError('')
    setNotice('')
    const firstInvalid = Object.keys(violations)[0]
    if (firstInvalid) {
      requestAnimationFrame(() => {
        const field = formElement.elements.namedItem(firstInvalid)
        if (field instanceof HTMLElement) field.focus()
      })
      return
    }

    setPending(true)
    try {
      const session = signup ? await api.register(fields) : await api.login({ email: fields.email, password: fields.password })
      setUser(session)
      setPendingEmail('')
      if (signup) setAskPush(true)
      else navigate('/', { replace: true })
    } catch (reason) {
      if (reason instanceof NoticeError) {
        setNotice(reason.message)
        setPendingEmail(fields.email)
        if (signup) setAskPush(true)
      }
      else setError(errorText(reason))
      setPending(false)
    }
  }

  function tryDemo(role: Role) {
    try {
      setUser(demoSignInAs(role))
      const destination = role === 'admin' ? '/administracia' : hasTeachingSchedule(role) ? '/programa' : '/'
      navigate(destination, { replace: true })
    } catch (reason) {
      setError(errorText(reason))
    }
  }

  function fieldError(key: keyof AuthErrors) {
    return errors[key] ? <p className="field-error" id={`auth-${key}-error`}>{errors[key]}</p> : null
  }

  function fieldAttributes(key: keyof AuthErrors) {
    return { 'aria-invalid': Boolean(errors[key]), 'aria-describedby': errors[key] ? `auth-${key}-error` : undefined }
  }

  return <main className="auth-page">
    {askPush && <Notifications pendingEmail={pendingEmail} onDone={() => {
      setAskPush(false)
      if (!notice) navigate('/interesi', { replace: true })
    }} />}
    <aside className="auth-visual">
      <div className="auth-brand"><span className="brand-mark"><BookOpen size={23} /></span><strong>Училищен портал</strong></div>
      <div className="auth-visual-art" aria-hidden="true" />
      <p>Твоето училище<br />на едно място.</p>
    </aside>
    <div className="auth-main">
      <div className="auth-top">
        {user ? <Link to="/" className="text-link"><ArrowLeft size={17} />Към портала</Link> : <span />}
        <button className="icon-button" aria-label={mode === 'dark' ? 'Светъл режим' : 'Тъмен режим'}
          onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}>
          {mode === 'dark' ? <Sun size={21} /> : <Moon size={20} />}
        </button>
      </div>
      <div className="auth-content">
        <div className="auth-mobile-brand"><span className="brand-mark"><BookOpen size={21} /></span><strong>Училищен портал</strong></div>
        <h1>{signup ? 'Създай профил' : 'Вход в портала'}</h1>
        <p className="auth-instruction">{signup ? 'Избери клас, за да заредим учебната ти програма.' : 'Влез с имейла и паролата си.'}</p>
        <form className="auth-form" noValidate onSubmit={(event) => void submit(event)}>
          {signup && <div className="auth-field">
            <label htmlFor="auth-name">Име и фамилия</label>
            <input id="auth-name" name="name" autoComplete="name" placeholder="Например Алекс Михайлов" maxLength={80}
              required {...fieldAttributes('name')} />
            {fieldError('name')}
          </div>}
          <div className="auth-field">
            <label htmlFor="auth-email">Имейл</label>
            <input id="auth-email" name="email" type="email" autoComplete="username" placeholder="name@example.com"
              maxLength={254} required {...fieldAttributes('email')} />
            {fieldError('email')}
          </div>
          <div className="auth-field">
            <label htmlFor="auth-password">Парола</label>
            <div className="password-field">
              <input id="auth-password" name="password" type={showPasswords ? 'text' : 'password'}
                autoComplete={signup ? 'new-password' : 'current-password'} placeholder="Въведи парола"
                minLength={8} maxLength={128} required {...fieldAttributes('password')}
                aria-describedby={errors.password ? 'auth-password-error' : signup ? 'auth-password-hint' : undefined} />
              <button className="icon-button" type="button" aria-label={showPasswords ? 'Скрий паролата' : 'Покажи паролата'}
                onClick={() => setShowPasswords(!showPasswords)}>{showPasswords ? <EyeOff size={19} /> : <Eye size={19} />}</button>
            </div>
            {fieldError('password')}
            {signup && !errors.password && <p className="auth-hint" id="auth-password-hint">{passwordRequirements}</p>}
          </div>
          {signup && <>
            <div className="auth-field">
              <label htmlFor="auth-confirmation">Повтори паролата</label>
              <input id="auth-confirmation" name="confirmation" type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password" placeholder="Въведи същата парола" maxLength={128}
                required {...fieldAttributes('confirmation')} />
              {fieldError('confirmation')}
            </div>
            <div className="auth-field">
              <label htmlFor="auth-class">Клас</label>
              <select id="auth-class" name="classId" defaultValue="" required {...fieldAttributes('classId')}>
                <option value="" disabled>Избери клас</option>
                {school?.classes.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
              </select>
              {fieldError('classId')}
            </div>
          </>}
          {error && <ErrorState message={error} />}
          {notice && <NoticeState message={notice} />}
          <button type="submit" className="button button-primary auth-submit" disabled={pending}>
            {pending ? 'Зареждане…' : signup ? 'Регистрирай се' : 'Влез'} <ArrowRight size={18} />
          </button>
        </form>
        <p className="auth-switch">{signup ? 'Вече имаш профил?' : 'Нямаш профил?'}{' '}
          <Link to={signup ? '/vhod' : '/registracia'}>{signup ? 'Влез' : 'Регистрирай се'}</Link>
        </p>
        {isDemo && <div className="auth-demo">
          <p>Демо режим. Използвай примерни данни.</p>
          <div>
            {demoRoles.map(({ role, icon: Icon }) => (
              <button key={role} type="button" className="button button-outline" disabled={pending} onClick={() => tryDemo(role)}>
                <Icon size={16} aria-hidden="true" /> Демо {roleLabels[role].toLocaleLowerCase('bg-BG')}
              </button>
            ))}
          </div>
        </div>}
      </div>
    </div>
  </main>
}
