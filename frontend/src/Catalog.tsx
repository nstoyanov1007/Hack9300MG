import { CalendarDays, Check, ChevronDown, Filter, Newspaper, Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from './api'
import {
  canPublish, containsTerms, formatNewsDate, matchesInterests, newestFirst, searchTerms,
  type ActivityKind, type Content, type Interest, type News,
} from './model'
import { PublishDialog } from './Publish'
import { usePortal, useResource } from './state'
import { canDelete, ContentCard, ContentDetails, DeleteActivityButton, ErrorState, InterestIcon, interestLook, Loading, PageHeading, StateMessage, TextLink } from './ui'

export function Catalog({ kind }: { kind: ActivityKind }) {
  const { school, user } = usePortal()
  const [params] = useSearchParams()
  const [detail, setDetail] = useState<Content>()
  const [query, setQuery] = useState(() => params.get('q') ?? '')
  const [subject, setSubject] = useState('')
  const [personal, setPersonal] = useState(false)
  const [adding, setAdding] = useState(false)
  const [saved, setSaved] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const result = useResource(kind, (signal) => api.activities(kind, signal))
  const terms = searchTerms(query)
  const interestIds = user?.interestIds ?? []

  const items = (result.value ?? []).filter((entry) => {
    const subjects = school?.subjects.filter((item) => entry.subjectIds.includes(item.id)).map((item) => item.label) ?? []
    const interests = school?.interests.filter((item) => entry.interestIds.includes(item.id)).map((item) => item.label) ?? []
    // Школите се филтрират по интерес (всяка школа е свой собствен "предмет"); събитията - по предмет
    const matchesFilter = !subject || (kind === 'club' ? entry.interestIds : entry.subjectIds).includes(subject)
    return matchesFilter &&
      (!personal || matchesInterests(entry, interestIds)) &&
      containsTerms([entry.title, entry.summary, ...subjects, ...interests].join(' '), terms)
  }).sort((a, b) => kind === 'event'
    ? `${a.date ?? ''}${a.time}`.localeCompare(`${b.date ?? ''}${b.time}`)
    : a.title.localeCompare(b.title, 'bg'))

  function clearFilters() {
    setQuery('')
    setSubject('')
    setPersonal(false)
  }

  return <>
    <PageHeading title={kind === 'event' ? 'Разглеждане на събития' : 'Извънкласни дейности'}
      description={kind === 'event'
        ? 'Намери предстоящи работилници, изложби и състезания.'
        : 'Намери школа по интересите, които харесваш.'}
      actions={canPublish(user?.role) && <button type="button" className="button button-primary" onClick={() => setAdding(true)}>
        <Plus size={17} aria-hidden="true" />{kind === 'event' ? 'Добави събитие' : 'Добави школа'}
      </button>} />
    {saved && <p className="success-text publish-saved" role="status"><Check size={16} aria-hidden="true" />{saved}</p>}
    {deleteError && <ErrorState message={deleteError} />}
    <div className="panel filter-bar">
      <label className="search-field">
        <Search size={19} aria-hidden="true" />
        <input type="search" aria-label={kind === 'club' ? 'Търсене по дума или интерес' : 'Търсене по дума или предмет'} value={query} maxLength={120}
          placeholder={kind === 'event' ? 'Търси събитие или предмет…' : 'Търси школа или интерес…'}
          onChange={(event) => setQuery(event.target.value)} />
      </label>
      <label className="select-shell">
        <Filter size={17} aria-hidden="true" />
        <select aria-label={kind === 'club' ? 'Филтър по интерес' : 'Филтър по предмет'} value={subject}
          onChange={(event) => setSubject(event.target.value)}>
          <option value="">{kind === 'club' ? 'Всички интереси' : 'Всички предмети'}</option>
          {(kind === 'club' ? school?.interests : school?.subjects)
            ?.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}
        </select>
        <ChevronDown size={16} aria-hidden="true" />
      </label>
      <button type="button" className="switch-button" role="switch" aria-checked={personal}
        onClick={() => setPersonal(!personal)}>
        <span className="switch-track" aria-hidden="true"><span /></span> Само моите интереси
      </button>
    </div>

    {result.loading && <Loading />}
    {result.error && <ErrorState message={result.error} retry={result.retry} />}
    {result.value && <>
      <div className="result-bar">
        <span aria-live="polite">{items.length === 1 ? '1 резултат' : `${items.length} резултата`}</span>
        {(query || subject || personal) && <button className="text-link" onClick={clearFilters}>Изчисти филтрите</button>}
      </div>
      {items.length ? <div className="entry-grid">
        {items.map((entry) => <ContentCard key={entry.id} entry={entry} onOpen={() => setDetail(entry)}
          action={canDelete(entry, user) && <DeleteActivityButton entry={entry}
            onError={(message) => { setSaved(''); setDeleteError(message) }}
            onDeleted={() => {
              setDeleteError('')
              setSaved(kind === 'event' ? 'Събитието е изтрито.' : 'Школата е изтрита.')
              result.retry()
            }} />} />)}
      </div> : <div className="panel">
        {personal && !interestIds.length
          ? <StateMessage title="Първо избери интересите си" description="След това ще виждаш предложения по тези теми."
            icon={CalendarDays} action={<TextLink to="/interesi">Избери интереси</TextLink>} />
          : <StateMessage title="Няма съвпадения"
            description={kind === 'club' ? 'Промени търсенето или избери друг интерес.' : 'Промени търсенето или избери друг предмет.'} />}
      </div>}
    </>}
    {detail && <ContentDetails entry={detail} onClose={() => setDetail(undefined)} />}
    {adding && <PublishDialog kind={kind} onClose={() => setAdding(false)}
      onSaved={() => { setSaved(kind === 'event' ? 'Събитието е публикувано.' : 'Школата е публикувана.'); result.retry() }} />}
  </>
}

function NewsRow({ entry, topic, featured, onOpen }: {
  entry: News; topic?: Interest; featured: boolean; onOpen: () => void
}) {
  const { tone } = interestLook(topic)
  const date = formatNewsDate(entry.publishedAt)
  return <article className={`news-row tone-${tone}${featured ? ' news-row-featured' : ''}`}>
    <time className="news-row-date" dateTime={entry.publishedAt} aria-label={date} title={date}>
      <strong>{formatNewsDate(entry.publishedAt, { day: 'numeric' })}</strong>
      <small>{formatNewsDate(entry.publishedAt, { month: 'long' }).slice(0, 3)}</small>
    </time>
    <div className="news-row-copy">
      {topic && <p className="news-row-topic"><InterestIcon interest={topic} size={13} />{topic.label}</p>}
      <h2><button className="news-row-open" type="button" onClick={onOpen}>{entry.title}</button></h2>
      <p className="news-row-summary">{entry.summary}</p>
    </div>
    <div className="news-row-media">
      {entry.image
        ? <img src={entry.image} alt={entry.imageAlt ?? ''} loading={featured ? 'eager' : 'lazy'} decoding="async" />
        : <InterestIcon interest={topic} size={36} />}
    </div>
  </article>
}

export function NewsFeed({ entries, onOpen }: { entries: News[]; onOpen: (entry: News) => void }) {
  const { school } = usePortal()
  return <ol className="news-feed">
    {entries.map((entry, index) => <li key={entry.id}><NewsRow entry={entry}
      topic={school?.interests.find((topic) => topic.id === entry.interestIds[0])}
      featured={index === 0} onOpen={() => onOpen(entry)} /></li>)}
  </ol>
}

export function NewsPage() {
  const { user } = usePortal()
  const [personal, setPersonal] = useState(false)
  const [detail, setDetail] = useState<Content>()
  const news = useResource('news', api.news)
  const interestIds = user?.interestIds ?? []
  const sorted = newestFirst(news.value ?? []).filter((entry) => !personal || matchesInterests(entry, interestIds))

  return <>
    <PageHeading title="Новини" description="Виж последните новини и съобщения от училище." />
    <div className="news-controls">
      <div className="segmented" aria-label="Филтър за новини">
        <button aria-pressed={!personal} onClick={() => setPersonal(false)}>Всички</button>
        <button aria-pressed={personal} onClick={() => setPersonal(true)}>По моите интереси</button>
      </div>
      <span className="sort-label"><CalendarDays size={16} aria-hidden="true" />Най-нови първо</span>
    </div>
    {news.loading && <Loading label="Зареждане на новините…" />}
    {news.error && <ErrorState message={news.error} retry={news.retry} />}
    {news.value && (sorted.length ? <NewsFeed entries={sorted} onOpen={setDetail} /> : <div className="panel">
      <StateMessage icon={Newspaper}
        title={personal && !interestIds.length ? 'Първо избери интересите си' : 'Няма новини за показване.'}
        action={personal && !interestIds.length ? <TextLink to="/interesi">Избери интереси</TextLink> : undefined} />
    </div>)}
    {detail && <ContentDetails entry={detail} onClose={() => setDetail(undefined)} />}
  </>
}
