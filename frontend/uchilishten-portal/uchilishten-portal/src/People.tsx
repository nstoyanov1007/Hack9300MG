import { CalendarDays, Search, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api, isDemo } from './api'
import { capitalize, formatDay, roleLabels, sortLessons, type Person, type PersonKind } from './model'
import { usePortal, useResource } from './state'
import { ErrorState, Loading, Modal, PageHeading, ScheduleTable, StateMessage } from './ui'

const peopleFilters = [
  { id: 'all', label: 'Всички' },
  { id: 'teacher', label: 'Учители' },
  { id: 'student', label: 'Ученици' },
] as const

function PersonSchedule({ person, onClose }: { person: Person; onClose: () => void }) {
  const { today } = usePortal()
  const result = useResource(`${person.id}:${today}`, (signal) => api.personSchedule(person.id, today, signal))
  const subtitle = `${person.subtitle} · ${capitalize(formatDay(today, { weekday: 'long', day: 'numeric', month: 'long' }))}`
  return <Modal title={person.name} subheading={subtitle} onClose={onClose}>
    <h3 className="detail-subtitle"><CalendarDays size={20} aria-hidden="true" /> Програма за днес</h3>
    {result.loading && <Loading label="Зареждане на програмата…" />}
    {result.error && <ErrorState message={result.error} retry={result.retry} />}
    {result.value && <ScheduleTable lessons={sortLessons(result.value)} people teacher={person.kind === 'teacher'} />}
  </Modal>
}

export function People() {
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [kind, setKind] = useState<PersonKind | 'all'>('all')
  const [person, setPerson] = useState<Person>()
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(query.trim()), isDemo ? 0 : 250)
    return () => window.clearTimeout(timer)
  }, [query])

  const result = useResource(`${kind}:${search}`, (signal) => api.people(search, kind, signal))

  return <>
    <PageHeading title="Търсене на хора" description="Намери учител или ученик и виж часовете и стаите му за днес." />
    <div className="panel filter-bar people-filters">
      <label className="search-field">
        <Search size={19} aria-hidden="true" />
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} maxLength={120}
          placeholder="Име, предмет или клас…" aria-label="Търсене на учител или ученик" />
      </label>
      <div className="segmented" aria-label="Тип профил">
        {peopleFilters.map((entry) => <button key={entry.id} aria-pressed={kind === entry.id}
          onClick={() => setKind(entry.id)}>{entry.label}</button>)}
      </div>
    </div>
    {result.loading && <Loading label="Търсене…" />}
    {result.error && <ErrorState message={result.error} retry={result.retry} />}
    {result.value && <>
      <div className="result-bar" aria-live="polite">{result.value.length === 1 ? '1 резултат' : `${result.value.length} резултата`}</div>
      {result.value.length ? <ul className="people-list">
        {result.value.map((entry) => <li key={entry.id}>
          <button type="button" className="person-row" onClick={() => setPerson(entry)}>
            <strong className="person-name">{entry.name}</strong>{' '}
            <span className="person-role">{roleLabels[entry.kind]}</span>{' '}
            <span className="person-detail">{entry.subtitle}</span>
          </button>
        </li>)}
      </ul> : <div className="panel"><StateMessage title="Няма намерени хора"
        description="Провери името, предмета или класа." icon={Users} /></div>}
    </>}
    {person && <PersonSchedule person={person} onClose={() => setPerson(undefined)} />}
  </>
}
