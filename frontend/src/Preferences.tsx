import { Bell, BookOpen, Check, ChevronRight, LogOut, Moon, Palette, Sparkles, Sun, UserCheck, UserRound, X } from 'lucide-react'
import { useState } from 'react'
import { Notifications } from './Notifications'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { api, errorText, isDemo } from './api'
import { canManageAppearance, formatNewsDate, initials, palettes, roleLabels, type Accent, type RoleRequest } from './model'
import { usePortal, useResource } from './state'
import {
  ErrorState, InterestChip, InterestIcon, Loading, PageHeading, SectionTitle, StateMessage, TextLink, interestLook,
} from './ui'

function sameInterests(first: string[], second: string[]) {
  return first.length === second.length && first.every((id) => second.includes(id))
}

export function Interests() {
  const { school, user, updatePreferences } = usePortal()
  const saved = user?.interestIds ?? []
  const [selected, setSelected] = useState(saved)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const changed = !sameInterests(selected, saved)

  function toggle(id: string) {
    setConfirmation('')
    setSelected((current) => current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id])
  }

  async function save() {
    setPending(true)
    setConfirmation('')
    setError('')
    try {
      await updatePreferences({ interestIds: selected })
      setConfirmation('Интересите ти са запазени.')
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setPending(false)
    }
  }

  return <>
    <PageHeading title="Моите интереси" description="Избери темите, по които искаш да виждаш новини, събития и занимания." />
    <div className="interest-grid" aria-label="Теми по интереси">
      {school?.interests.map((interest) => {
        const active = selected.includes(interest.id)
        return <button key={interest.id} type="button" className="panel interest-option"
          aria-pressed={active} disabled={pending} onClick={() => toggle(interest.id)}>
          <span className="interest-option-top">
            <span className={`interest-option-icon tone-${interestLook(interest).tone}`}><InterestIcon interest={interest} size={24} /></span>
            <span className="choice-check" aria-hidden="true">{active && <Check size={15} strokeWidth={2.8} />}</span>
          </span>
          <strong>{interest.label}</strong><span>{interest.description}</span>
        </button>
      })}
    </div>
    <div className="panel preferences-footer">
      <div>
        <strong>{selected.length === 1 ? '1 избран интерес' : `Избрани интереси · ${selected.length}`}</strong>
        {confirmation && <p className="success-text" role="status"><Check size={16} aria-hidden="true" />{confirmation}</p>}
      </div>
      <button className="button button-primary" disabled={!changed || pending} onClick={() => void save()}>
        {pending ? 'Запазване…' : 'Запази интересите'}
      </button>
    </div>
    {error && <ErrorState message={error} />}
  </>
}

export function LogoutButton({ className }: { className: string }) {
  const { setUser } = usePortal()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  async function logout() {
    setError('')
    setPending(true)
    try {
      await api.logout()
      setUser(null)
      navigate('/vhod', { replace: true })
    } catch (reason) {
      setError(errorText(reason))
      setPending(false)
    }
  }

  return <>
    <button type="button" className={`${className} logout-button`} disabled={pending} onClick={() => void logout()}>
      <LogOut size={17} aria-hidden="true" />Изход
    </button>
    {error && <p role="alert">{error}</p>}
  </>
}

export function Profile() {
  const { user, school, mode, setMode } = usePortal()
  if (!user || !school) return null
  const interests = school.interests.filter((interest) => user.interestIds.includes(interest.id))
  const roleText = user.role !== 'guest' ? roleLabels[user.role]
    : user.request === 'rejected' ? 'Заявката за учител е отказана'
    : user.request === 'pending' ? 'Учител · чака одобрение' : roleLabels.guest
  return <>
    <PageHeading title="За мен" description="Прегледай профила си и промени предпочитанията си." />
    <section className="panel profile-banner" aria-label="Моят профил">
      <span className="avatar profile-avatar" aria-hidden="true">{initials(user.name)}</span>
      <div><h2>{user.name}</h2><p>{roleText} · {school.name}</p></div>
    </section>
    <div className="profile-grid">
      <section className="panel" aria-labelledby="profile-details-title">
        <SectionTitle title="Моят профил" icon={UserRound} id="profile-details-title" />
        <dl className="profile-details">
          <div><dt>Име</dt><dd>{user.name}</dd></div>
          <div><dt>Имейл</dt><dd>{user.email}</dd></div>
          <div><dt>Роля</dt><dd>{roleText}</dd></div>
          <div><dt>Учебна година</dt><dd>{school.year}</dd></div>
          {user.role === 'student' && <div><dt>Клас</dt>
            <dd>{school.classes.find((item) => item.id === user.classId)?.label ?? 'Не е избран'}</dd></div>}
        </dl>
      </section>
      <div className="profile-side">
        <section className="panel" aria-labelledby="profile-notifications-title">
          <SectionTitle title="Известия" icon={Bell} id="profile-notifications-title" />
          <div className="profile-panel-body">
            <Notifications key={user.id} />
          </div>
        </section>
        <section className="panel" aria-labelledby="profile-appearance-title">
          <SectionTitle title="Външен вид" icon={Palette} id="profile-appearance-title" />
          <div className="profile-panel-body">
            <div className="segmented mode-options" aria-label="Цветови режим">
              <button aria-pressed={mode === 'light'} onClick={() => setMode('light')}><Sun size={17} />Светъл</button>
              <button aria-pressed={mode === 'dark'} onClick={() => setMode('dark')}><Moon size={16} />Тъмен</button>
            </div>
            {canManageAppearance(user.role) && <TextLink to="/administracia">Цветова гама на портала</TextLink>}
          </div>
        </section>
        <section className="panel" aria-labelledby="profile-interests-title">
          <SectionTitle title="Моите интереси" icon={Sparkles} id="profile-interests-title" />
          <div className="profile-panel-body">
            {interests.length ? <div className="chip-row">{interests.map((interest) => <InterestChip key={interest.id} interest={interest} />)}</div>
              : <p className="muted">Все още нямаш избрани интереси.</p>}
            <TextLink to="/interesi">Редактирай интересите</TextLink>
          </div>
        </section>
      </div>
    </div>
    <div className="profile-actions">
      <LogoutButton className="button button-outline" />
      {isDemo && <Link className="button button-outline" to="/vhod">Смени демо профила <ChevronRight size={17} /></Link>}
    </div>
  </>
}

export function Administration() {
  const { user, school, mode, updateAccent } = usePortal()
  const [chosen, setChosen] = useState<Accent>()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [confirmation, setConfirmation] = useState('')
  if (!canManageAppearance(user?.role) || !school) return <Navigate to="/za-men" replace />

  const current = chosen ?? school.accent
  async function save() {
    setPending(true)
    setConfirmation('')
    setError('')
    try {
      await updateAccent(current)
      setChosen(undefined)
      setConfirmation('Цветовата гама е запазена.')
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setPending(false)
    }
  }

  return <>
    <PageHeading title="Администрация" description="Основният цвят на портала и заявките на учителите." />
    <section className="panel theme-panel" aria-labelledby="theme-title">
      <SectionTitle icon={Palette} title="Цветова гама" id="theme-title" />
      <div className="theme-panel-body">
        <fieldset className="palette-options">
          <legend className="visually-hidden">Основен цвят</legend>
          {(Object.keys(palettes) as Accent[]).map((accent) => <label key={accent} className="palette-option">
            <input type="radio" name="palette" value={accent} checked={current === accent} disabled={pending}
              onChange={() => { setChosen(accent); setConfirmation('') }} />
            <span className="palette-card">
              <span className="palette-sample" style={{ backgroundColor: palettes[accent][mode] }}>
                {current === accent && <Check size={24} aria-hidden="true" />}
              </span>
              <strong>{palettes[accent].label}</strong>
              <span className="palette-values"><span>{palettes[accent].light}</span><span>{palettes[accent].dark}</span></span>
            </span>
          </label>)}
        </fieldset>
        <div className="palette-preview">
          <span className="palette-logo" style={{ backgroundColor: palettes[current][mode] }}><BookOpen size={23} /></span>
          <div><strong>Преглед на акцента</strong><small>{mode === 'dark' ? 'Тъмен режим' : 'Светъл режим'}</small></div>
        </div>
      </div>
      <div className="preferences-footer">
        <div>
          <span className="muted">{isDemo ? 'Палитрата се запазва в този браузър.' : 'Палитрата важи за всички профили в портала.'}</span>
          {confirmation && <p className="success-text" role="status"><Check size={16} aria-hidden="true" />{confirmation}</p>}
        </div>
        <button className="button button-primary" disabled={pending || current === school.accent} onClick={() => void save()}>
          {pending ? 'Запазване…' : 'Запази палитрата'}
        </button>
      </div>
      {error && <ErrorState message={error} />}
    </section>
    <TeacherRequests />
  </>
}

// "Заявки от учители": одобряване и отказване. Кой има право, проверява базата.
function TeacherRequests() {
  const requests = useResource('role-requests', api.roleRequests)
  const [decided, setDecided] = useState<string[]>([])
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const waiting = (requests.value ?? []).filter((entry) => !decided.includes(entry.id))

  async function decide(entry: RoleRequest, approve: boolean) {
    setBusy(entry.id)
    setError('')
    setConfirmation('')
    try {
      const { emailSent } = await api.decideRoleRequest(entry.id, approve)
      setDecided((old) => [...old, entry.id])
      setConfirmation(`${entry.name}: заявката е ${approve ? 'одобрена' : 'отказана'}.` +
        (emailSent ? ' Изпратихме имейл.' : ' Имейлът не беше изпратен.'))
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setBusy('')
    }
  }

  return <section className="panel requests-panel" aria-labelledby="requests-title">
    <SectionTitle icon={UserCheck} title="Заявки от учители" id="requests-title" />
    {requests.loading && <Loading label="Зареждане на заявките…" />}
    {requests.error && <ErrorState message={requests.error} retry={requests.retry} />}
    {requests.value && (waiting.length ? <ul className="request-list">
      {waiting.map((entry) => <li key={entry.id}>
        <span className="avatar" aria-hidden="true">{initials(entry.name)}</span>
        <div className="request-text">
          <strong>{entry.name}</strong>
          <small>{entry.email}</small>
          <small>{entry.classLabel ? `Класен ръководител на ${entry.classLabel}` : 'Не е класен ръководител'}
            {' · '}{formatNewsDate(entry.createdAt)}</small>
        </div>
        <div className="request-actions">
          <button className="button button-primary button-small" disabled={Boolean(busy)}
            onClick={() => void decide(entry, true)}><Check size={16} aria-hidden="true" />Одобри</button>
          <button className="button button-outline button-small" disabled={Boolean(busy)}
            onClick={() => void decide(entry, false)}><X size={16} aria-hidden="true" />Откажи</button>
        </div>
      </li>)}
    </ul> : <StateMessage icon={UserCheck} title="Няма чакащи заявки." />)}
    {confirmation && <p className="success-text requests-confirmation" role="status"><Check size={16} aria-hidden="true" />{confirmation}</p>}
    {error && <ErrorState message={error} />}
  </section>
}
