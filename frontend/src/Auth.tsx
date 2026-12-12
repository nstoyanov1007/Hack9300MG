import { ArrowLeft, ArrowRight, BookOpen, Eye, EyeOff, GraduationCap, Moon, Presentation, Shield, ShieldCheck, Sun } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, errorText, isDemo } from './api'
import { demoSignInAs } from './demo'
import { accountTypeLabels, hasTeachingSchedule, roleLabels, type AccountType, type Registration, type Role, type SchoolOption } from './model'
import { usePortal, useResource } from './state'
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
  const { user, mode, setMode, setUser } = usePortal()
  const navigate = useNavigate()
  const [errors, setErrors] = useState<AuthErrors>({})
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)
  const [askPush, setAskPush] = useState(false)
  const [pendingEmail, setPendingEmail] = useState('')
  const [showPasswords, setShowPasswords] = useState(false)
  const [accountType, setAccountType] = useState<AccountType>('student')
  const [homeroom, setHomeroom] = useState(false)
  const schools = useResource(signup ? 'schools' : 'no-schools',
    (signal) => signup ? api.schools(signal) : Promise.resolve<SchoolOption[]>([]))
  const schoolList = schools.value ?? []
  const [pickedSchool, setPickedSchool] = useState('')
  // Само едно училище (демо режим): избрано е направо
  const schoolId = pickedSchool || (schoolList.length === 1 ? schoolList[0].id : '')
  const classes = schoolList.find((entry) => entry.id === schoolId)?.classes ?? []
  const wantsClass = accountType === 'student' || homeroom
  const showClass = wantsClass && classes.length > 0

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const fields: Registration = {
      name: String(form.get('name') ?? '').trim().replace(/\s+/g, ' '),
      email: String(form.get('email') ?? '').trim().toLowerCase(),
      password: String(form.get('password') ?? ''),
      accountType,
      schoolId,
      classId: showClass ? String(form.get('classId') ?? '') : '',
      adminCode: accountType === 'admin_teacher' ? String(form.get('adminCode') ?? '').trim() : '',
    }
    const violations = signup
      ? validateRegistration(fields, String(form.get('confirmation') ?? ''), schoolList, homeroom)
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

  function tryDemo(role: Exclude<Role, 'guest'>) {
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
      if (!notice) navigate(user?.role === 'guest' ? '/' : '/interesi', { replace: true })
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
        <p className="auth-instruction">{!signup ? 'Влез с имейла и паролата си.'
          : accountType === 'student' ? 'Избери клас, за да заредим учебната ти програма.'
          : accountType === 'teacher' ? 'Администратор ще одобри профила ти на учител. Дотогава можеш да разглеждаш събития и новини.'
          : 'Избери училището си и въведи неговата админ парола.'}</p>
        <form className="auth-form" noValidate onSubmit={(event) => void submit(event)}>
          {signup && <fieldset className="auth-field auth-account-type">
            <legend>Аз съм</legend>
            <div className="segmented">
              {(Object.keys(accountTypeLabels) as AccountType[]).map((type) => (
                <button key={type} type="button" aria-pressed={accountType === type} disabled={pending}
                  onClick={() => { setAccountType(type); setErrors({}) }}>{accountTypeLabels[type]}</button>
              ))}
            </div>
          </fieldset>}
          {signup && <div className="auth-field">
            <label htmlFor="auth-school">Училище</label>
            <select id="auth-school" name="schoolId" value={schoolId} required disabled={pending || !schools.value}
              onChange={(event) => { setPickedSchool(event.target.value); setErrors({ ...errors, schoolId: undefined, classId: undefined }) }}
              {...fieldAttributes('schoolId')}>
              <option value="" disabled>{schools.loading ? 'Зареждане…' : 'Избери училище'}</option>
              {schoolList.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
            </select>
            {fieldError('schoolId')}
            {schools.error && <p className="field-error">Училищата не се заредиха.{' '}
              <button type="button" className="text-link" onClick={schools.retry}>Опитай пак</button></p>}
          </div>}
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
            {accountType === 'admin_teacher' && <div className="auth-field">
              <label htmlFor="auth-admin-code">Админ парола на училището</label>
              <input id="auth-admin-code" name="adminCode" autoComplete="off" spellCheck={false}
                placeholder="XXXX-XXXX-XXXX" maxLength={40} required {...fieldAttributes('adminCode')} />
              {fieldError('adminCode')}
            </div>}
            {accountType !== 'student' && <label className="auth-check">
              <input type="checkbox" checked={homeroom} disabled={pending}
                onChange={(event) => setHomeroom(event.target.checked)} />
              Класен ръководител съм
            </label>}
            {showClass && <div className="auth-field">
              <label htmlFor="auth-class">{accountType === 'student' ? 'Клас' : 'Клас, на който съм класен ръководител'}</label>
              {/* key: при смяна на училището изборът на клас започва отначало */}
              <select key={schoolId} id="auth-class" name="classId" defaultValue="" required {...fieldAttributes('classId')}>
                <option value="" disabled>Избери клас</option>
                {classes.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
              </select>
              {fieldError('classId')}
            </div>}
            {wantsClass && schoolId && !classes.length && <p className="auth-hint">
              Класовете на това училище още не са въведени. Регистрирай се без клас, а класът ще бъде добавен по-късно.
            </p>}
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
