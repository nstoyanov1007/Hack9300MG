// Ученикът избира цвят за всеки предмет в програмата.
// Цветовете се пазят в Supabase (student_subject_colors), всеки ученик вижда само своите.

import { Check, Palette, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { api, errorText } from './api'
import { subjectColorPresets, type Lesson, type SubjectColors } from './model'
import { usePortal, useResource } from './state'
import { ErrorState } from './ui'

export function useSubjectColors() {
  const { user } = usePortal()
  const studentId = user?.role === 'student' ? user.id : null
  const enabled = studentId !== null
  const saved = useResource(`subject-colors:${studentId}`, (signal) =>
    studentId ? api.subjectColors(studentId, signal) : Promise.resolve({} as SubjectColors))
  // Промени, които още не са презаредени от базата. '' = върнат към цвета по подразбиране.
  const [changes, setChanges] = useState<SubjectColors>({})
  const [error, setError] = useState('')
  const timers = useRef(new Map<string, number>())

  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach((timer) => window.clearTimeout(timer))
  }, [])

  const colors: SubjectColors = Object.fromEntries(
    Object.entries({ ...saved.value, ...changes }).filter(([, color]) => color))

  // Показва цвета веднага; записва го след 400 ms без нова промяна (палитрата праща много събития)
  function setColor(subjectId: string, color: string | null) {
    setChanges((old) => ({ ...old, [subjectId]: color ?? '' }))
    setError('')
    window.clearTimeout(timers.current.get(subjectId))
    timers.current.set(subjectId, window.setTimeout(() => {
      timers.current.delete(subjectId)
      api.setSubjectColor(subjectId, color).catch((reason: unknown) => {
        setError(errorText(reason))
        setChanges((old) => {
          const { [subjectId]: _dropped, ...rest } = old
          return rest
        })
      })
    }, 400))
  }

  return { enabled, colors, setColor, error }
}

export function lessonColorStyle(colors: SubjectColors, lesson: Lesson): CSSProperties | undefined {
  const color = colors[lesson.subjectId]
  return color ? { '--lesson-color': color } as CSSProperties : undefined
}

// Предметите от показаните часове, без "(ПП)" / "(РП)": цветът е за целия предмет
function subjectsOf(lessons: Lesson[]): { id: string; label: string }[] {
  const subjects = new Map<string, string>()
  for (const lesson of lessons) {
    if (lesson.subjectId && !subjects.has(lesson.subjectId)) {
      subjects.set(lesson.subjectId, lesson.subject.replace(/ \((ПП|РП)\)$/, ''))
    }
  }
  return [...subjects].map(([id, label]) => ({ id, label })).sort((a, b) => a.label.localeCompare(b.label, 'bg'))
}

export function SubjectColorPanel({ lessons, colors, setColor, error }: {
  lessons: Lesson[]; colors: SubjectColors; setColor: (subjectId: string, color: string | null) => void; error: string
}) {
  const subjects = subjectsOf(lessons)
  return <section className="subject-colors" aria-labelledby="subject-colors-title">
    <h2 id="subject-colors-title"><Palette size={17} aria-hidden="true" /> Цветове на предметите</h2>
    {subjects.length ? <ul>
      {subjects.map((subject) => {
        const current = colors[subject.id]
        return <li key={subject.id}>
          <span className="subject-colors-name" style={current ? { '--lesson-color': current } as CSSProperties : undefined}>
            {subject.label}
          </span>
          <div className="subject-colors-swatches" role="group" aria-label={`Цвят за ${subject.label}`}>
            {subjectColorPresets.map((color) => <button key={color} type="button" className="subject-swatch"
              style={{ backgroundColor: color }} aria-label={color} aria-pressed={current?.toUpperCase() === color}
              onClick={() => setColor(subject.id, color)}>
              {current?.toUpperCase() === color && <Check size={14} aria-hidden="true" />}
            </button>)}
            <input type="color" className="subject-swatch subject-swatch-custom" aria-label={`Друг цвят за ${subject.label}`}
              title="Друг цвят" value={current ?? '#888888'} onChange={(event) => setColor(subject.id, event.target.value.toUpperCase())} />
            <button type="button" className="icon-button subject-colors-reset" disabled={!current}
              aria-label={`Цветът по подразбиране за ${subject.label}`} title="По подразбиране"
              onClick={() => setColor(subject.id, null)}><RotateCcw size={15} /></button>
          </div>
        </li>
      })}
    </ul> : <p className="muted">Няма предмети в показаните дни. Смени седмицата, за да избереш цветове.</p>}
    {error && <ErrorState message={error} />}
  </section>
}
