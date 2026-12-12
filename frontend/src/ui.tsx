import {
  ArrowRight, ArrowUpRight, BookOpen, Bot, CalendarDays, Camera, Check, ChessKnight, ChevronDown, CircleAlert, Clapperboard,
  Clock3, Code, Cpu, Dribbble, Drama, Earth, FlaskConical, Footprints, GraduationCap, HeartHandshake, Landmark,
  Languages, Leaf, LoaderCircle, MailCheck, MapPin, MessagesSquare, Music2, Newspaper, Palette, PenTool, Search,
  Plus, Sigma, Tag, Telescope, Trash2, Trophy, Volleyball, X, type LucideIcon,
} from 'lucide-react'
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { api, errorText } from './api'
import {
  canManageAppearance, formatDay, formatNewsDate, type Activity, type Content, type Interest, type Lesson, type SubjectColors,
  type User,
} from './model'
import { usePortal } from './state'

type InterestRef = Pick<Interest, 'id' | 'label'>

// Keyed by demo id and by the lowercased interest name from the database (whose ids are numeric).
// The tone groups related interests under one colour family defined in styles.css.
const interestLooks: Record<string, { icon: LucideIcon; tone: string }> = {
  tech: { icon: Cpu, tone: 'tech' },
  science: { icon: FlaskConical, tone: 'science' },
  art: { icon: Palette, tone: 'art' },
  sport: { icon: Trophy, tone: 'sport' },
  languages: { icon: Languages, tone: 'languages' },
  music: { icon: Music2, tone: 'music' },
  books: { icon: BookOpen, tone: 'books' },
  community: { icon: HeartHandshake, tone: 'community' },

  'програмиране': { icon: Code, tone: 'tech' },
  'роботика': { icon: Bot, tone: 'tech' },
  'математика': { icon: Sigma, tone: 'tech' },
  'шахмат': { icon: ChessKnight, tone: 'tech' },
  'химия': { icon: FlaskConical, tone: 'science' },
  'астрономия': { icon: Telescope, tone: 'science' },
  'екология': { icon: Leaf, tone: 'science' },
  'география': { icon: Earth, tone: 'science' },
  'изкуство': { icon: Palette, tone: 'art' },
  'дизайн': { icon: PenTool, tone: 'art' },
  'фотография': { icon: Camera, tone: 'art' },
  'кино': { icon: Clapperboard, tone: 'art' },
  'спорт': { icon: Trophy, tone: 'sport' },
  'баскетбол': { icon: Dribbble, tone: 'sport' },
  'волейбол': { icon: Volleyball, tone: 'sport' },
  'танци': { icon: Footprints, tone: 'sport' },
  'езици': { icon: Languages, tone: 'languages' },
  'дебати': { icon: MessagesSquare, tone: 'languages' },
  'журналистика': { icon: Newspaper, tone: 'languages' },
  'музика': { icon: Music2, tone: 'music' },
  'театър': { icon: Drama, tone: 'music' },
  'литература': { icon: BookOpen, tone: 'books' },
  'история': { icon: Landmark, tone: 'books' },
  'доброволчество': { icon: HeartHandshake, tone: 'community' },
}

export function interestLook(interest?: InterestRef) {
  const look = interest && (interestLooks[interest.id] ?? interestLooks[interest.label.trim().toLowerCase()])
  return look ?? { icon: Tag, tone: 'default' }
}

export function InterestIcon({ interest, size = 17 }: { interest?: InterestRef; size?: number }) {
  const Icon = interestLook(interest).icon
  return <Icon size={size} aria-hidden="true" />
}

export function InterestChip({ interest }: { interest: Interest }) {
  return <span className={`interest-chip tone-${interestLook(interest).tone}`}>
    <InterestIcon interest={interest} size={14} /> {interest.label}
  </span>
}

export function IconTile({ icon: Icon, className = '' }: { icon: LucideIcon; className?: string }) {
  return <span className={`icon-tile ${className}`} aria-hidden="true"><Icon size={19} /></span>
}

export function PageHeading({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return <div className="page-heading">
    <div><h1>{title}</h1>{description && <p>{description}</p>}</div>
    {actions}
  </div>
}

export function SectionTitle({ title, icon, actions, id }: {
  title: string; icon: LucideIcon; actions?: ReactNode; id?: string
}) {
  return <div className="section-title">
    <div className="section-title-text"><IconTile icon={icon} /><h2 id={id}>{title}</h2></div>
    {actions}
  </div>
}

export function TextLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link className="text-link" to={to}>{children}<ArrowRight size={16} aria-hidden="true" /></Link>
}

export function StateMessage({ title, description, icon: Icon = Search, action }: {
  title: string; description?: string; icon?: LucideIcon; action?: ReactNode
}) {
  return <div className="state-message">
    <IconTile icon={Icon} />
    <div><strong>{title}</strong>{description && <p>{description}</p>}</div>
    {action}
  </div>
}

export function Loading({ label = 'Зареждане…' }: { label?: string }) {
  return <div className="loading" role="status"><LoaderCircle size={18} aria-hidden="true" />{label}</div>
}

export function ErrorState({ message, retry }: { message: string; retry?: () => void }) {
  return <div className="error-state" role="alert">
    <CircleAlert size={18} aria-hidden="true" /><span>{message}</span>
    {retry && <button className="text-link" onClick={retry}>Опитай отново</button>}
  </div>
}

export function NoticeState({ message }: { message: string }) {
  return <div className="notice-state" role="status">
    <MailCheck size={18} aria-hidden="true" /><span>{message}</span>
  </div>
}

export function ClassPicker({ minimal = false }: { minimal?: boolean }) {
  const { school, user, updatePreferences } = usePortal()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function changeClass(classId: string) {
    setPending(true)
    setError('')
    try {
      await updatePreferences({ classId })
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setPending(false)
    }
  }

  return <div className={`class-picker ${minimal ? 'class-picker-minimal' : ''}`}>
    <label className="select-shell">
      <GraduationCap size={19} aria-hidden="true" />
      <select value={user?.classId ?? ''} disabled={pending} aria-label="Моят клас"
        onChange={(event) => void changeClass(event.target.value)}>
        <option value="" disabled>Избери клас</option>
        {school?.classes.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
      </select>
      <ChevronDown size={16} aria-hidden="true" />
    </label>
    {error && <span className="field-error" role="alert">{error}</span>}
  </div>
}

// colors: цветовете на предметите, избрани от ученика (лента вляво от предмета)
export function ScheduleTable({ lessons, people = false, teacher = false, colors, empty = 'Няма учебни часове за този ден.' }: {
  lessons: Lesson[]; people?: boolean; teacher?: boolean; colors?: SubjectColors; empty?: string
}) {
  if (!lessons.length) return <StateMessage title={empty} icon={CalendarDays} />
  return <div className="schedule-table-wrap">
    <table className="schedule-table">
      <thead><tr><th scope="col">Час</th><th scope="col">Предмет</th><th scope="col">Време</th><th scope="col">Стая</th></tr></thead>
      <tbody>{lessons.map((lesson) => <tr key={lesson.id}
        className={colors?.[lesson.subjectId] ? 'lesson-colored' : undefined}
        style={colors?.[lesson.subjectId] ? { '--lesson-color': colors[lesson.subjectId] } as CSSProperties : undefined}>
        <td><span className="period">{lesson.period}</span></td>
        <td><strong>{lesson.subject}</strong>
          {lesson.detail && <small className="lesson-detail">{lesson.detail}</small>}
          {(teacher ? lesson.classLabel : lesson.teacherName) && <small>{teacher ? lesson.classLabel : lesson.teacherName}</small>}
          {people && !teacher && lesson.classLabel && <small className="table-class">{lesson.classLabel}</small>}
        </td>
        <td className="lesson-time"><span>{lesson.startsAt}</span><span className="time-dash">–</span><span>{lesson.endsAt}</span></td>
        <td><span className="lesson-room"><MapPin size={14} aria-hidden="true" />{lesson.room}</span></td>
      </tr>)}</tbody>
    </table>
  </div>
}

export function DateTile({ date }: { date: string }) {
  return <time className="date-tile" dateTime={date}>
    <strong>{formatDay(date, { day: 'numeric' })}</strong>
    <small>{formatDay(date, { month: 'long' }).slice(0, 3)}</small>
  </time>
}

export function activityDate(entry: Activity): string {
  return entry.date
    ? formatDay(entry.date, { day: 'numeric', month: 'short' })
    : entry.recurrence ?? ''
}

// Своето събитие/школа може да се изтрие; админите могат всяко (базата проверява същото)
export function canDelete(entry: Content, user: User | null): boolean {
  return 'kind' in entry && Boolean(entry.ownerId) &&
    (entry.ownerId === user?.id || canManageAppearance(user?.role))
}

// Червеното кошче в ъгъла на картата
export function DeleteActivityButton({ entry, onDeleted, onError }: {
  entry: Activity; onDeleted: () => void; onError: (message: string) => void
}) {
  const [deleting, setDeleting] = useState(false)
  const what = entry.kind === 'event' ? 'събитието' : 'школата'

  async function remove() {
    if (!confirm(`Да изтрия ли ${what} „${entry.title}“?`)) return
    setDeleting(true)
    try {
      await api.deleteActivity(entry)
      onDeleted()
    } catch (reason) {
      onError(errorText(reason))
      setDeleting(false)
    }
  }

  return <button type="button" className="entry-delete" disabled={deleting}
    aria-label={`Изтрий ${what} „${entry.title}“`} title={`Изтрий ${what}`} onClick={() => void remove()}>
    <Trash2 size={18} aria-hidden="true" />
  </button>
}

// Записване за школа/събитие (пазят се в базата; виж Catalog.tsx)
export function EnrollControl({ entry, joined, busy, onToggle }: {
  entry: Activity; joined: boolean; busy: boolean; onToggle: () => void
}) {
  const what = entry.kind === 'event' ? 'събитието' : 'школата'
  return <div className="enroll-control">
    {joined && <span className="enroll-badge"><Check size={15} aria-hidden="true" />Записан</span>}
    <button type="button" className={`button button-small ${joined ? 'button-outline' : 'button-primary'}`} disabled={busy}
      aria-label={`${joined ? 'Отпиши се от' : 'Запиши се за'} ${what} „${entry.title}“`} onClick={onToggle}>
      {joined ? 'Отпиши се' : <><Plus size={15} aria-hidden="true" />Запиши се</>}
    </button>
  </div>
}

export function ContentCard({ entry, onOpen, action, footer }: {
  entry: Content; onOpen: () => void; action?: ReactNode; footer?: ReactNode
}) {
  const { school } = usePortal()
  const interest = school?.interests.find((topic) => topic.id === entry.interestIds[0])
  const { tone } = interestLook(interest)
  const date = 'publishedAt' in entry ? formatNewsDate(entry.publishedAt) : activityDate(entry)
  return <article className="entry-card">
    {action}
    <div className={`entry-media tone-${tone}`}>
      {entry.image ? <img src={entry.image} alt={entry.imageAlt ?? ''} loading="lazy" decoding="async" />
        : <div className="entry-graphic" aria-hidden="true"><InterestIcon interest={interest} size={62} /></div>}
      {interest && <span className="entry-topic"><InterestIcon interest={interest} size={13} />{interest.label}</span>}
    </div>
    <div className="entry-body">
      <p className="entry-date"><CalendarDays size={14} aria-hidden="true" />{date}
        {'time' in entry && <><span className="middle-dot">·</span>{entry.time}</>}
      </p>
      <h3><button className="entry-open" onClick={onOpen}>{entry.title}<ArrowUpRight size={18} aria-hidden="true" /></button></h3>
      <p className="entry-summary">{entry.summary}</p>
      {'location' in entry && entry.location && <p className="entry-location"><MapPin size={15} aria-hidden="true" />{entry.location}</p>}
      {footer}
    </div>
  </article>
}

export function Modal({ title, subheading, onClose, children }: {
  title: string; subheading?: string; onClose: () => void; children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return <dialog className="portal-modal" ref={ref} aria-labelledby={titleId}
    aria-describedby={subheading ? descriptionId : undefined}
    onCancel={(event) => { event.preventDefault(); onClose() }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <div className="modal-inner">
      <header className="modal-header">
        <div><h2 id={titleId}>{title}</h2>{subheading && <p id={descriptionId}>{subheading}</p>}</div>
        <button className="icon-button" aria-label="Затвори" autoFocus onClick={onClose}><X size={21} /></button>
      </header>
      {children}
    </div>
  </dialog>
}

export function ContentDetails({ entry, onClose, footer }: { entry: Content; onClose: () => void; footer?: ReactNode }) {
  const { school } = usePortal()
  const subtitle = 'publishedAt' in entry
    ? formatNewsDate(entry.publishedAt)
    : [activityDate(entry), entry.time].filter(Boolean).join(' · ')
  return <Modal title={entry.title} subheading={subtitle} onClose={onClose}>
    {entry.image && <img className="detail-image" src={entry.image} alt={entry.imageAlt ?? ''} />}
    <p className="detail-copy">{entry.description}</p>
    {'location' in entry && <dl className="activity-details">
      <div><dt><Clock3 size={16} />Кога</dt><dd>{subtitle}</dd></div>
      <div><dt><MapPin size={16} />Място</dt><dd>{entry.location}</dd></div>
      <div><dt><GraduationCap size={16} />Организатор</dt><dd>{entry.contact}</dd></div>
    </dl>}
    <div className="chip-row">{school?.interests.filter((interest) => entry.interestIds.includes(interest.id))
      .map((interest) => <InterestChip key={interest.id} interest={interest} />)}</div>
    {footer && <div className="detail-footer">{footer}</div>}
  </Modal>
}
