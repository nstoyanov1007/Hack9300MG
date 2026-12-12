import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, GraduationCap, MapPin, Palette, Sparkles } from 'lucide-react'
import { useState, type CSSProperties } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { api } from './api'
import {
  addDays, capitalize, formatDay, hasTeachingSchedule, mondayOf, sortLessons,
  type ActivitySession, type Lesson, type Mode, type SubjectColors,
} from './model'
import { usePortal, useResource } from './state'
import { lessonColorStyle, SubjectColorPanel, useSubjectColors } from './SubjectColors'
import { ErrorState, Loading, PageHeading, ScheduleTable, StateMessage } from './ui'

// Timetable colours: same lightness and saturation, only the hue changes (OKLCH),
// so all subjects look like one palette. The order jumps around the colour wheel.
const timetableHues = [25, 250, 85, 185, 310, 135, 355, 215, 55, 280, 160, 330, 110, 235, 40, 200]
const timetableTone: Record<Mode, string> = { light: '70% 0.13', dark: '74% 0.15' }
const timetableColor = (index: number, mode: Mode) => `oklch(${timetableTone[mode]} ${timetableHues[index]})`

// Every subject in the shown lessons gets its own colour (same subject = same colour).
function subjectColorIndex(lessons: Lesson[]): Map<string, number> {
  const ids = [...new Set(lessons.map((lesson) => lesson.subjectId))]
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  return new Map(ids.map((id, index) => [id, index % timetableHues.length]))
}

function timeRange({ startsAt, endsAt }: Pick<Lesson, 'startsAt' | 'endsAt'>): string {
  return `${startsAt}–${endsAt}`
}

function WeekTable({ dates, today, lessons, activities, teaching, colors, onDay }: {
  dates: string[]; today: string; lessons: Lesson[]; activities: ActivitySession[];
  teaching: boolean; colors: SubjectColors; onDay: (date: string) => void
}) {
  const { mode } = usePortal()
  const colorIndex = subjectColorIndex(lessons)
  const byPeriod = new Map<number, Lesson[]>()
  for (const lesson of lessons) {
    const row = byPeriod.get(lesson.period) ?? []
    row.push(lesson)
    byPeriod.set(lesson.period, row)
  }
  const byActivityTime = new Map<string, ActivitySession[]>()
  for (const activity of activities) {
    const time = timeRange(activity)
    const row = byActivityTime.get(time) ?? []
    row.push(activity)
    byActivityTime.set(time, row)
  }

  // Цветът, който ученикът е избрал, иначе цветът по подразбиране
  function cellColor(lesson: Lesson): CSSProperties {
    return lessonColorStyle(colors, lesson) ??
      { '--lesson-color': timetableColor(colorIndex.get(lesson.subjectId) ?? 0, mode) } as CSSProperties
  }

  return <div className="week-scroll" role="region" aria-label="Седмична програма" tabIndex={0}>
    <table className="week-table">
      <thead><tr>
        <th scope="col">Час</th>
        {dates.map((day) => <th key={day} scope="col" className={day === today ? 'week-today' : undefined}>
          <button type="button" onClick={() => onDay(day)} aria-current={day === today ? 'date' : undefined}>
            <strong>{capitalize(formatDay(day, { weekday: 'long' }))}</strong>
            <small>{formatDay(day, { day: 'numeric', month: 'short' })}</small>
          </button>
        </th>)}
      </tr></thead>
      <tbody>{[...byPeriod.entries()].sort(([first], [second]) => first - second).map(([period, entries]) => {
        const times = Array.from(new Set(entries.map(timeRange))).sort()
        return <tr key={period}>
          <th scope="row" className="week-period">
            <span className="period">{period}</span>
            {times.map((time) => <small key={time}>{time}</small>)}
          </th>
          {dates.map((day) => <td key={day} className={day === today ? 'week-today' : undefined}>
            {entries.filter((lesson) => lesson.date === day).map((lesson) => (
              <div className="week-lesson" key={lesson.id} style={cellColor(lesson)}
                title={times.length > 1 ? timeRange(lesson) : undefined}>
                <strong>{lesson.subject}</strong>
                {lesson.detail && <small className="lesson-detail">{lesson.detail}</small>}
                {(teaching ? lesson.classLabel : lesson.teacherName) && (
                  <small>{teaching ? lesson.classLabel : lesson.teacherName}</small>
                )}
                <small><MapPin size={13} aria-hidden="true" />{lesson.room}</small>
              </div>
            ))}
          </td>)}
        </tr>
      })}</tbody>
      {byActivityTime.size > 0 && <tbody>
        <tr><th colSpan={dates.length + 1} className="week-activity-heading" scope="rowgroup">
          <Sparkles size={16} aria-hidden="true" /> Моите школи и събития
        </th></tr>
        {[...byActivityTime.keys()].sort().map((time) => <tr key={time}>
          <th scope="row" className="week-period"><small>{time}</small></th>
          {dates.map((day) => <td key={day} className={day === today ? 'week-today' : undefined}>
            {byActivityTime.get(time)?.filter((activity) => activity.date === day).map((activity) => (
              <div className={`week-lesson week-activity${activity.kind === 'event' ? ' week-event' : ''}`} key={activity.id}>
                {activity.kind === 'event' && <small className="activity-kind">Събитие</small>}
                <strong>{activity.title}</strong>
                {activity.contact && <small>{activity.contact}</small>}
                <small><MapPin size={13} aria-hidden="true" />{activity.location}</small>
              </div>
            ))}
          </td>)}
        </tr>)}
      </tbody>}
    </table>
  </div>
}

function DayActivities({ activities }: { activities: ActivitySession[] }) {
  return <section className="day-activities" aria-labelledby="day-activities-title">
    <h2 id="day-activities-title"><Sparkles size={17} aria-hidden="true" /> Моите школи и събития</h2>
    <ul>{[...activities].sort((a, b) => a.startsAt.localeCompare(b.startsAt)).map((activity) => (
      <li key={activity.id}>
        <strong className="activity-time">{timeRange(activity)}</strong>
        <div>
          {activity.kind === 'event' && <small className="activity-kind">Събитие</small>}
          <strong>{activity.title}</strong>{activity.contact && <small>{activity.contact}</small>}
        </div>
        <small><MapPin size={14} aria-hidden="true" />{activity.location}</small>
      </li>
    ))}</ul>
  </section>
}

const MINE = 'mine'

// Chooses whose timetable to look at. Only changes what is shown: it never saves anything
// (the student's own class is changed in the profile).
function ScheduleViewPicker({ value, showMine, onChange }: {
  value: string; showMine: boolean; onChange: (value: string) => void
}) {
  const { school } = usePortal()
  return <div className="class-picker">
    <label className="select-shell">
      <GraduationCap size={19} aria-hidden="true" />
      <select value={value} aria-label="Чия програма" onChange={(event) => onChange(event.target.value)}>
        {showMine && <option value={MINE}>Моята програма</option>}
        {school?.classes.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
      </select>
      <ChevronDown size={16} aria-hidden="true" />
    </label>
  </div>
}

export function Schedule() {
  const { user, school, today } = usePortal()
  const { search, hash } = useLocation()
  const navigate = useNavigate()
  const [selectedDate, setSelectedDate] = useState(today)
  const [includeActivities, setIncludeActivities] = useState(true)
  const dayView = hash !== '#sedmica' && new URLSearchParams(search).get('gledka') !== 'sedmica'
  const from = dayView ? selectedDate : mondayOf(selectedDate)
  const to = dayView ? selectedDate : addDays(from, 6)
  const teaching = hasTeachingSchedule(user?.role)
  const student = user?.role === 'student'
  // Students and teachers have their own timetable; others (admins) only pick a class.
  const hasOwn = student || teaching
  const [picked, setPicked] = useState<string | null>(null)
  const shown = picked ?? (hasOwn ? MINE : school?.classes[0]?.id ?? '')
  const mine = shown === MINE
  const viewClassId = mine ? null : shown || null
  const teachingView = mine && teaching
  const ready = mine ? teaching || Boolean(user?.classId) : Boolean(viewClassId)
  // школите и събитията, за които човекът е записан (ученик или учител, в своята програма)
  const showActivities = mine && hasOwn && includeActivities
  // Само ученикът в своята програма избира цветове; другите изгледи са с цветовете по подразбиране
  const subjectColors = useSubjectColors()
  const ownColors = mine && student
  const colors = ownColors ? subjectColors.colors : {}
  const [editingColors, setEditingColors] = useState(false)

  const result = useResource(`schedule:${shown}:${user?.id}:${from}:${to}`, (signal) => {
    if (mine && user) return teaching ? api.teachingSchedule(user.id, from, to, signal) : api.mySchedule(user.id, from, to, signal)
    return viewClassId ? api.schedule(viewClassId, from, to, signal) : Promise.resolve([])
  })
  const activityResult = useResource(`enrolled:${showActivities ? `${user?.id}:${from}:${to}` : 'hidden'}`, (signal) =>
    showActivities && user ? api.enrolledActivities(user.id, from, to, signal) : Promise.resolve([]))
  const lessons = sortLessons(result.value ?? [])
  const activities = showActivities ? activityResult.value ?? [] : []
  const weekDates = Array.from({ length: 7 }, (_, index) => addDays(from, index))
    .filter((date, index) => index < 5 || lessons.some((lesson) => lesson.date === date) ||
      activities.some((activity) => activity.date === date))
  const rangeLabel = dayView
    ? capitalize(formatDay(selectedDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))
    : `${formatDay(from, { day: 'numeric', month: 'short' })} – ${formatDay(weekDates.at(-1)!, { day: 'numeric', month: 'short', year: 'numeric' })}`

  function setView(view: 'week' | 'day') {
    navigate({ pathname: '/programa', hash: view === 'week' ? '#sedmica' : '' }, { replace: true })
  }

  return <>
    <PageHeading title="Програма" description={!mine
      ? 'Програмата на целия клас, с всички групи.'
      : teaching ? 'Виж часовете, класовете и стаите за преподаване.' : 'Твоите часове и стаи.'}
      actions={<ScheduleViewPicker value={shown} showMine={hasOwn} onChange={setPicked} />} />
    <section className="panel schedule-page" aria-label="Учебна програма">
      <div className="schedule-controls">
        <div className="date-controls">
          <button className="icon-button" aria-label={dayView ? 'Предишен ден' : 'Предишна седмица'}
            onClick={() => setSelectedDate(addDays(selectedDate, dayView ? -1 : -7))}><ChevronLeft size={20} /></button>
          <strong aria-live="polite">{rangeLabel}</strong>
          <button className="icon-button" aria-label={dayView ? 'Следващ ден' : 'Следваща седмица'}
            onClick={() => setSelectedDate(addDays(selectedDate, dayView ? 1 : 7))}><ChevronRight size={20} /></button>
          <button className="button button-outline button-small" onClick={() => setSelectedDate(today)}>Днес</button>
        </div>
        <div className="schedule-options">
          {ownColors && <button type="button" className="button button-outline button-small" aria-expanded={editingColors}
            aria-controls="subject-colors-panel" onClick={() => setEditingColors(!editingColors)}>
            <Palette size={16} aria-hidden="true" />Цветове
          </button>}
          {mine && hasOwn && <label className="schedule-activities-check">
            <input type="checkbox" checked={includeActivities}
              onChange={(event) => setIncludeActivities(event.target.checked)} />
            Покажи школите и събитията, за които съм записан
          </label>}
          <div className="segmented" aria-label="Изглед на програмата">
            <button type="button" aria-pressed={dayView} onClick={() => setView('day')}>Ден</button>
            <button type="button" aria-pressed={!dayView} onClick={() => setView('week')}>Седмица</button>
          </div>
        </div>
      </div>
      {ownColors && editingColors && <div id="subject-colors-panel">
        <SubjectColorPanel lessons={lessons} colors={colors} setColor={subjectColors.setColor} error={subjectColors.error} />
      </div>}
      {!ready && <StateMessage icon={CalendarDays} title={mine
        ? 'Избери си клас от профила, за да видиш своята програма.'
        : 'Избери клас, за да видиш програмата.'} />}
      {ready && <>
        {result.loading && <Loading label="Зареждане на програмата…" />}
        {result.error && <ErrorState message={result.error} retry={result.retry} />}
        {result.value && dayView && <ScheduleTable lessons={lessons} teacher={teachingView} colors={ownColors ? colors : undefined} />}
      </>}
      {!dayView && (lessons.length > 0 || activities.length > 0) && (
        <WeekTable today={today} dates={weekDates} lessons={lessons} activities={activities} teaching={teachingView} colors={colors}
          onDay={(date) => { setSelectedDate(date); setView('day') }} />
      )}
      {!dayView && ready && result.value && !lessons.length && !activities.length &&
        <StateMessage title="Няма учебни часове за тази седмица." icon={CalendarDays} />}
      {showActivities && <>
        {activityResult.loading && <Loading label="Зареждане на школите и събитията…" />}
        {activityResult.error && <ErrorState message={activityResult.error} retry={activityResult.retry} />}
        {dayView && activities.length > 0 && <DayActivities activities={activities} />}
        {activityResult.value && !activities.length && <p className="schedule-empty-activities" role="status">
          Нямаш записани школи и събития за {dayView ? 'този ден' : 'тази седмица'}.
        </p>}
      </>}
    </section>
  </>
}
