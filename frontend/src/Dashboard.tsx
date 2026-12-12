import { ArrowRight, ArrowUpRight, CalendarDays, CircleX, Hourglass, Newspaper, Sparkles } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router-dom'
import { NewsFeed } from './Catalog'
import { api } from './api'
import { capitalize, formatDay, hasTeachingSchedule, newestFirst, sortLessons, type Content } from './model'
import { usePortal, useResource } from './state'
import { useSubjectColors } from './SubjectColors'

// three.js е голям: зарежда се като отделен файл, след като таблото вече се вижда
const SchoolObject = lazy(() => import('./SchoolObject'))
import {
  ClassPicker, ContentDetails, DateTile, ErrorState, InterestChip, Loading,
  ScheduleTable, SectionTitle, StateMessage, TextLink,
} from './ui'

export function Dashboard() {
  const { user, school, today } = usePortal()
  const classId = user?.classId
  const teaching = hasTeachingSchedule(user?.role)
  const lessons = useResource(`today:${teaching ? user?.id : classId}:${today}`, (signal) => {
    if (teaching && user) return api.teachingSchedule(user.id, today, today, signal)
    // the student's own lessons (own група only), not the whole class
    return classId && user ? api.mySchedule(user.id, today, today, signal) : Promise.resolve([])
  })
  const news = useResource('news', api.news)
  const events = useResource('events', (signal) => api.activities('event', signal))
  const [detail, setDetail] = useState<Content>()
  const todayLessons = sortLessons(lessons.value ?? [])
  const myInterests = school?.interests.filter((interest) => user?.interestIds.includes(interest.id)) ?? []
  const latestNews = newestFirst(news.value ?? []).slice(0, 3)
  const nextEvent = (events.value ?? []).filter((entry) => entry.date && entry.date >= today)
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))[0]
  const firstName = user?.name.trim().split(/\s+/)[0]
  const guest = user?.role === 'guest'
  const subjectColors = useSubjectColors()

  return <>
    <section className="hero" aria-labelledby="welcome-title">
      <Suspense fallback={<div className="hero-art" aria-hidden="true" />}>
        <SchoolObject fallback={<div className="hero-art" aria-hidden="true" />} />
      </Suspense>
      <div className="hero-content">
        <p className="hero-date"><CalendarDays size={16} aria-hidden="true" />
          {capitalize(formatDay(today, { weekday: 'long', day: 'numeric', month: 'long' }))}
        </p>
        <h1 id="welcome-title">Здравей{firstName ? `, ${firstName}` : ''}!</h1>
        <p className="hero-description">{guest ? 'Новините и събитията на училището на едно място.' : 'Твоята програма, новини и дейности на едно място.'}</p>
        {guest
          ? <Link className="button button-primary hero-button" to="/sabitia">Разгледай събитията <ArrowRight size={17} aria-hidden="true" /></Link>
          : <Link className="button button-primary hero-button" to="/programa">Моята програма <ArrowRight size={17} aria-hidden="true" /></Link>}
      </div>
    </section>

    <div className="dashboard-grid">
      {guest ? <section className="panel dashboard-schedule" aria-labelledby="request-title">
        <SectionTitle title="Профил на учител" icon={Hourglass} id="request-title" />
        {user?.request === 'rejected'
          ? <StateMessage icon={CircleX} title="Заявката ти за учител е отказана."
            description="Ако смяташ, че е грешка, свържи се с администратора на училището." />
          : <StateMessage icon={Hourglass} title="Заявката ти чака одобрение."
            description="Ще получиш имейл, когато администратор я одобри. Дотогава можеш да разглеждаш събития и новини." />}
      </section> : <section className="panel dashboard-schedule" aria-labelledby="today-title">
        <SectionTitle title="Програма за днес" icon={CalendarDays} id="today-title" actions={!teaching && !classId && <ClassPicker minimal />} />
        {classId || teaching ? <>
          {lessons.loading && <Loading label="Зареждане на програмата…" />}
          {lessons.error && <ErrorState message={lessons.error} retry={lessons.retry} />}
          {lessons.value && <ScheduleTable lessons={todayLessons.slice(0, 4)} teacher={teaching} colors={subjectColors.colors} />}
          {todayLessons.length > 4 && <div className="schedule-footer">
            <span>Показани 4 от {todayLessons.length} часа</span>
            <TextLink to="/programa">Виж всички</TextLink>
          </div>}
        </> : <StateMessage title="Избери своя клас" description="Дневната програма ще се покаже тук." icon={CalendarDays} />}
      </section>}

      <div className="dashboard-side">
        <section className="panel dashboard-interests" aria-labelledby="my-interests-title">
          <SectionTitle title="Моите интереси" icon={Sparkles} id="my-interests-title" />
          <div className="interest-body">
            {myInterests.length ? <div className="chip-row">
              {myInterests.map((interest) => <InterestChip key={interest.id} interest={interest} />)}
            </div> : <p className="muted">Избери теми, за да виждаш новини и събития за тях.</p>}
            <TextLink to="/interesi">{myInterests.length ? 'Промени интересите' : 'Избери интереси'}</TextLink>
          </div>
        </section>

        <section className="panel dashboard-event" aria-labelledby="next-event-title">
          <SectionTitle title="Предстоящо събитие" icon={CalendarDays} id="next-event-title" />
          {events.loading && <Loading />}
          {events.error && <ErrorState message={events.error} retry={events.retry} />}
          {events.value && (nextEvent?.date ? <div className="event-body">
            <button type="button" className="event-preview" onClick={() => setDetail(nextEvent)}>
              <DateTile date={nextEvent.date} />
              <span className="event-text">
                <strong>{nextEvent.title}</strong>
                <small>{nextEvent.time} ч. <span aria-hidden="true">·</span> {nextEvent.location}</small>
              </span>
              <ArrowUpRight size={18} aria-hidden="true" />
            </button>
            <TextLink to="/sabitia">Всички събития</TextLink>
          </div> : <StateMessage title="Няма предстоящи събития." icon={CalendarDays} />)}
        </section>
      </div>
    </div>

    <section className="dashboard-news" aria-labelledby="latest-news-title">
      <SectionTitle title="Последни новини" icon={Newspaper} id="latest-news-title"
        actions={<TextLink to="/novini">Всички новини</TextLink>} />
      {news.loading && <Loading label="Зареждане на новините…" />}
      {news.error && <ErrorState message={news.error} retry={news.retry} />}
      {!news.loading && !news.error && (latestNews.length
        ? <NewsFeed entries={latestNews} onOpen={setDetail} />
        : <div className="panel"><StateMessage icon={Newspaper} title="Няма новини за показване." /></div>)}
    </section>

    {detail && <ContentDetails entry={detail} onClose={() => setDetail(undefined)} />}
  </>
}
