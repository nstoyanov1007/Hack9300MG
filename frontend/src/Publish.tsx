// Формите, с които учителите добавят събития и школи (извънкласни дейности).
// Правата се проверяват и в базата: create_event / create_club отказват на ученици.

import { ImagePlus, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { api, errorText } from './api'
import { bells, weekdayLabels, type ActivityKind, type Photo } from './model'
import { usePortal, useResource } from './state'
import { ErrorState, InterestIcon, interestLook, Modal } from './ui'

type Errors = Record<string, string>

function Field({ label, id, error, children }: { label: string; id: string; error?: string; children: ReactNode }) {
  return <div className="publish-field">
    <label htmlFor={id}>{label}</label>
    {children}
    {error && <p className="field-error" id={`${id}-error`}>{error}</p>}
  </div>
}

function invalid(errors: Errors, key: string) {
  return { 'aria-invalid': Boolean(errors[key]), 'aria-describedby': errors[key] ? `publish-${key}-error` : undefined }
}

function RoomSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const rooms = useResource('rooms', api.rooms)
  return <select id="publish-room" value={value} onChange={(event) => onChange(event.target.value)}>
    <option value="">{rooms.loading ? 'Зареждане…' : 'Без стая'}</option>
    {rooms.value?.map((room) => <option key={room.id} value={room.id}>{room.label}</option>)}
  </select>
}

function PhotoPreview({ file }: { file: File }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [file])
  return url ? <img src={url} alt="" className="publish-photo-preview" /> : null
}

function PhotoPicker({ photo, onChange }: { photo?: Photo; onChange: (photo?: Photo) => void }) {
  return <div className="publish-photo">
    <label className="button button-outline button-small publish-photo-button">
      <ImagePlus size={16} aria-hidden="true" />{photo ? 'Смени снимката' : 'Добави снимка'}
      <input type="file" accept="image/jpeg,image/png,image/webp" className="visually-hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          onChange(file ? { file, alt: photo?.alt ?? '' } : undefined)
        }} />
    </label>
    {photo && <>
      <PhotoPreview file={photo.file} />
      <input aria-label="Какво има на снимката" placeholder="Какво има на снимката (за екранни четци)" maxLength={200}
        value={photo.alt} onChange={(event) => onChange({ ...photo, alt: event.target.value })} />
      <button type="button" className="icon-button" aria-label="Махни снимката" onClick={() => onChange(undefined)}>
        <Trash2 size={17} />
      </button>
    </>}
  </div>
}

function toggle(list: string[], id: string) {
  return list.includes(id) ? list.filter((entry) => entry !== id) : [...list, id]
}

// Интересите като чипове (събития и школи); по тях учениците филтрират
function InterestPicker({ value, onChange, error, required = false }: {
  value: string[]; onChange: (value: string[]) => void; error?: string; required?: boolean
}) {
  const { school } = usePortal()
  return <fieldset className="publish-field publish-chips" aria-invalid={Boolean(error)}
    aria-describedby={error ? 'publish-interests-error' : undefined}>
    <legend>Интереси{required && <span className="publish-required"> (поне един)</span>}</legend>
    <div>{school?.interests.map((interest) => <label key={interest.id} className="publish-chip">
      <input type="checkbox" checked={value.includes(interest.id)}
        onChange={() => onChange(toggle(value, interest.id))} />
      <span className={`publish-chip-icon tone-${interestLook(interest).tone}`}><InterestIcon interest={interest} size={14} /></span>
      {interest.label}
    </label>)}</div>
    {error && <p className="field-error" id="publish-interests-error">{error}</p>}
  </fieldset>
}

function EventForm({ onDone }: { onDone: () => void }) {
  const { school, today } = usePortal()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('14:30')
  const [duration, setDuration] = useState('60')
  const [roomId, setRoomId] = useState('')
  const [interestIds, setInterestIds] = useState<string[]>([])
  const [subjectIds, setSubjectIds] = useState<string[]>([])
  const [photo, setPhoto] = useState<Photo>()
  const [errors, setErrors] = useState<Errors>({})
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const found: Errors = {}
    if (title.trim().length < 3) found.title = 'Въведи заглавие (поне 3 знака).'
    if (!date) found.date = 'Избери дата.'
    else if (date < today) found.date = 'Датата е минала.'
    if (!/^\d{2}:\d{2}$/.test(time)) found.time = 'Избери час.'
    setErrors(found)
    if (Object.keys(found).length) return
    setPending(true)
    setError('')
    try {
      await api.createEvent({
        title: title.trim(), description: description.trim(), date, time,
        durationMinutes: Number(duration) || 0, roomId, interestIds, subjectIds, photo,
      })
      onDone()
    } catch (reason) {
      setError(errorText(reason))
      setPending(false)
    }
  }

  return <form className="publish-form" noValidate onSubmit={(event) => void submit(event)}>
    <Field label="Заглавие" id="publish-title" error={errors.title}>
      <input id="publish-title" value={title} maxLength={120} onChange={(event) => setTitle(event.target.value)} {...invalid(errors, 'title')} />
    </Field>
    <Field label="Описание" id="publish-description">
      <textarea id="publish-description" rows={4} maxLength={2000} value={description}
        placeholder="Какво ще се случи, за кого е, какво да носят учениците."
        onChange={(event) => setDescription(event.target.value)} />
    </Field>
    <div className="publish-row">
      <Field label="Дата" id="publish-date" error={errors.date}>
        <input id="publish-date" type="date" min={today} value={date} onChange={(event) => setDate(event.target.value)} {...invalid(errors, 'date')} />
      </Field>
      <Field label="Начало" id="publish-time" error={errors.time}>
        <input id="publish-time" type="time" value={time} onChange={(event) => setTime(event.target.value)} {...invalid(errors, 'time')} />
      </Field>
      <Field label="Продължителност" id="publish-duration">
        <select id="publish-duration" value={duration} onChange={(event) => setDuration(event.target.value)}>
          {[30, 45, 60, 90, 120, 180, 240].map((minutes) => <option key={minutes} value={minutes}>
            {minutes < 60 ? `${minutes} мин` : `${minutes / 60} ч`.replace('.5', ',5')}</option>)}
        </select>
      </Field>
    </div>
    <Field label="Стая" id="publish-room"><RoomSelect value={roomId} onChange={setRoomId} /></Field>
    <InterestPicker value={interestIds} onChange={setInterestIds} />
    <fieldset className="publish-field publish-chips">
      <legend>Предмети</legend>
      <div>{school?.subjects.map((subject) => <label key={subject.id} className="publish-chip">
        <input type="checkbox" checked={subjectIds.includes(subject.id)}
          onChange={() => setSubjectIds(toggle(subjectIds, subject.id))} />{subject.label}
      </label>)}</div>
    </fieldset>
    <div className="publish-field"><span className="publish-label">Снимка</span><PhotoPicker photo={photo} onChange={setPhoto} /></div>
    {error && <ErrorState message={error} />}
    <button type="submit" className="button button-primary" disabled={pending}>{pending ? 'Запазване…' : 'Публикувай събитието'}</button>
  </form>
}

function ClubForm({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [roomId, setRoomId] = useState('')
  const [slots, setSlots] = useState([{ day: 2, period: 8 }])
  const [interestIds, setInterestIds] = useState<string[]>([])
  const [photo, setPhoto] = useState<Photo>()
  const [errors, setErrors] = useState<Errors>({})
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  function setSlot(index: number, change: Partial<{ day: number; period: number }>) {
    setSlots(slots.map((slot, position) => position === index ? { ...slot, ...change } : slot))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const found: Errors = {}
    if (name.trim().length < 3) found.name = 'Въведи име на школата (поне 3 знака).'
    if (new Set(slots.map((slot) => `${slot.day}-${slot.period}`)).size !== slots.length) found.slots = 'Един и същ час е избран два пъти.'
    if (!interestIds.length) found.interests = 'Избери поне един интерес, за да намират учениците школата.'
    setErrors(found)
    if (Object.keys(found).length) return
    setPending(true)
    setError('')
    try {
      await api.createClub({ name: name.trim(), description: description.trim(), roomId, slots, interestIds, photo })
      onDone()
    } catch (reason) {
      setError(errorText(reason))
      setPending(false)
    }
  }

  return <form className="publish-form" noValidate onSubmit={(event) => void submit(event)}>
    <Field label="Име на школата" id="publish-name" error={errors.name}>
      <input id="publish-name" value={name} maxLength={120} placeholder="Например Клуб по шах"
        onChange={(event) => setName(event.target.value)} {...invalid(errors, 'name')} />
    </Field>
    <Field label="Описание" id="publish-description">
      <textarea id="publish-description" rows={4} maxLength={2000} value={description}
        placeholder="С какво се занимавате, за кои класове е, нужен ли е опит."
        onChange={(event) => setDescription(event.target.value)} />
    </Field>
    <fieldset className="publish-field">
      <legend>Кога</legend>
      {slots.map((slot, index) => <div className="publish-slot" key={index}>
        <select aria-label="Ден" value={slot.day} onChange={(event) => setSlot(index, { day: Number(event.target.value) })}>
          {Object.entries(weekdayLabels).map(([day, label]) => <option key={day} value={day}>{label}</option>)}
        </select>
        <select aria-label="Час" value={slot.period} onChange={(event) => setSlot(index, { period: Number(event.target.value) })}>
          {Object.entries(bells).map(([period, [start, end]]) => <option key={period} value={period}>{period}. час · {start}–{end}</option>)}
        </select>
        {slots.length > 1 && <button type="button" className="icon-button" aria-label="Махни този час"
          onClick={() => setSlots(slots.filter((_, position) => position !== index))}><Trash2 size={17} /></button>}
      </div>)}
      {errors.slots && <p className="field-error">{errors.slots}</p>}
      <button type="button" className="text-link publish-add-slot"
        onClick={() => setSlots([...slots, { day: Math.min(5, (slots.at(-1)?.day ?? 1) + 1), period: slots.at(-1)?.period ?? 8 }])}>
        <Plus size={16} aria-hidden="true" />Още един ден
      </button>
    </fieldset>
    <Field label="Стая" id="publish-room"><RoomSelect value={roomId} onChange={setRoomId} /></Field>
    <InterestPicker value={interestIds} required error={errors.interests}
      onChange={(next) => { setInterestIds(next); if (next.length) setErrors({ ...errors, interests: '' }) }} />
    <div className="publish-field"><span className="publish-label">Снимка</span><PhotoPicker photo={photo} onChange={setPhoto} /></div>
    {error && <ErrorState message={error} />}
    <button type="submit" className="button button-primary" disabled={pending}>{pending ? 'Запазване…' : 'Публикувай школата'}</button>
  </form>
}

export function PublishDialog({ kind, onClose, onSaved }: { kind: ActivityKind; onClose: () => void; onSaved: () => void }) {
  const done = () => { onSaved(); onClose() }
  return <Modal title={kind === 'event' ? 'Ново събитие' : 'Нова школа'}
    subheading={kind === 'event' ? 'Събитието ще се види от всички в портала.' : 'Школата ще се появи в „Извънкласни дейности“.'}
    onClose={onClose}>
    {kind === 'event' ? <EventForm onDone={done} /> : <ClubForm onDone={done} />}
  </Modal>
}
