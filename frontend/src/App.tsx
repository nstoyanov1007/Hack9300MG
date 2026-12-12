import {
  BookOpen, CalendarDays, CalendarRange, ChevronDown, ChevronRight, GraduationCap, House, Menu, Moon,
  Newspaper, Search, Settings, Shapes, Sparkles, Sun, UserRound, Users, X,
} from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, NavLink, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { isDemo } from './api'
import { Auth } from './Auth'
import { Catalog, NewsPage } from './Catalog'
import { Dashboard } from './Dashboard'
import { canManageAppearance, guestPaths, initials } from './model'
import { People } from './People'
import { PendingNotifications } from './Notifications'
import { Administration, Interests, LogoutButton, Profile } from './Preferences'
import { Schedule } from './Schedule'
import { usePortal } from './state'
import { ErrorState, Loading, PageHeading } from './ui'

const schoolLinks = [
  { to: '/', label: 'Начало', icon: House },
  { to: '/programa', label: 'Програма', icon: CalendarDays },
  { to: '/hora', label: 'Търсене на хора', icon: Users },
  { to: '/deynosti', label: 'Извънкласни дейности', icon: Shapes },
  { to: '/sabitia', label: 'Събития', icon: CalendarRange },
  { to: '/novini', label: 'Новини', icon: Newspaper },
]

const profileLinks = [
  { to: '/za-men', label: 'Моят профил', icon: UserRound },
  { to: '/interesi', label: 'Интереси', icon: Sparkles },
]
const adminLink = { to: '/administracia', label: 'Администрация', icon: Settings }

function Brand() {
  return <Link to="/" className="brand" aria-label="Училищен портал, начало">
    <span className="brand-mark"><BookOpen size={22} strokeWidth={2.25} aria-hidden="true" /></span>
    <strong>Училищен портал</strong>
  </Link>
}

function PortalShell() {
  const { user, school, mode, setMode } = usePortal()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [query, setQuery] = useState('')
  const search = useRef<HTMLInputElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const title = [...schoolLinks, ...profileLinks, adminLink].find((item) => item.to === pathname)?.label ?? 'Страница'
  const account = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    function dismiss(event: Event) {
      const menu = account.current
      if (menu?.open && !menu.contains(event.target as Node)) menu.open = false
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
    }
  }, [])

  useEffect(() => {
    document.title = `${title} · Училищен портал`
    window.scrollTo(0, 0)
  }, [pathname, title])

  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      if (event.key === 'Escape' && menuOpen) {
        setMenuOpen(false)
        requestAnimationFrame(() => menuButton.current?.focus())
      }
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey) && search.current?.offsetWidth) {
        event.preventDefault()
        search.current.focus()
      }
    }
    const desktop = matchMedia('(min-width: 951px)')
    const handleViewport = (event: MediaQueryListEvent) => { if (event.matches) setMenuOpen(false) }
    if (menuOpen) closeButton.current?.focus()
    window.addEventListener('keydown', keyboard)
    desktop.addEventListener('change', handleViewport)
    return () => {
      window.removeEventListener('keydown', keyboard)
      desktop.removeEventListener('change', handleViewport)
    }
  }, [menuOpen])

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = query.trim()
    navigate(value ? '/sabitia?' + new URLSearchParams({ q: value }).toString() : '/sabitia')
    setQuery('')
  }

  return <div className={`portal-shell ${menuOpen ? 'menu-open' : ''}`}>
    <a className="skip-link" href="#main-content">Към съдържанието</a>
    {menuOpen && <div className="mobile-backdrop" onClick={() => {
      setMenuOpen(false); requestAnimationFrame(() => menuButton.current?.focus())
    }} aria-hidden="true" />}
    <aside className="sidebar" id="portal-navigation">
      <div className="sidebar-top" onClick={() => setMenuOpen(false)}>
        <Brand />
        <button ref={closeButton} className="icon-button mobile-close" aria-label="Затвори менюто"
          onClick={() => { setMenuOpen(false); requestAnimationFrame(() => menuButton.current?.focus()) }}><X size={21} /></button>
      </div>
      <nav className="sidebar-nav" aria-label="Основна навигация" onClick={() => setMenuOpen(false)}>
        <div className="nav-group">
          <p>Училище</p>
          {schoolLinks.filter(({ to }) => user?.role !== 'guest' || guestPaths.includes(to)).map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end={to === '/'}>
            <Icon size={19} aria-hidden="true" /><span>{label}</span>
          </NavLink>)}
        </div>
        {canManageAppearance(user?.role) && <div className="nav-group">
          <NavLink to={adminLink.to}><Settings size={19} aria-hidden="true" /><span>{adminLink.label}</span></NavLink>
        </div>}
      </nav>
      <div className="sidebar-footer">
        <div className="school-year"><span className="year-icon"><GraduationCap size={19} /></span>
          <div><small>Учебна година</small><strong>{school?.year}</strong></div>
        </div>
        {isDemo && <Link className="demo-link" to="/vhod" onClick={() => setMenuOpen(false)}>Демо режим<ChevronRight size={14} /></Link>}
      </div>
    </aside>

    <div className="main-shell" inert={menuOpen || undefined}>
      <header className="topbar">
        <div className="topbar-start">
          <button ref={menuButton} className="icon-button mobile-menu" aria-label="Отвори менюто"
            aria-expanded={menuOpen} aria-controls="portal-navigation" onClick={() => setMenuOpen(true)}><Menu size={23} /></button>
          <div className="breadcrumb">
            <Link to="/" aria-label="Начало"><House size={17} aria-hidden="true" /></Link>
            <ChevronRight size={14} aria-hidden="true" /><span aria-current="page">{title}</span>
          </div>
        </div>

        <div className="topbar-end">
          <form className="top-search" onSubmit={submitSearch}>
            <Search size={17} aria-hidden="true" />
            <input ref={search} type="search" aria-label="Търси събития" placeholder="Търси събития…" value={query} maxLength={120}
              onChange={(event) => setQuery(event.target.value)} />
            <kbd title="Ctrl или ⌘ + K">⌘ K</kbd>
          </form>
          <Link className="icon-button top-search-mobile" to="/sabitia" aria-label="Търси събития"><Search size={19} /></Link>
          <button className="icon-button mode-toggle" title={mode === 'dark' ? 'Светъл режим' : 'Тъмен режим'}
            aria-label={mode === 'dark' ? 'Включи светъл режим' : 'Включи тъмен режим'} onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}>
            {mode === 'dark' ? <Sun size={20} /> : <Moon size={19} />}
          </button>
          {user && <details key={pathname} ref={account} className="account-menu" onKeyDown={event => {
            if (event.key === 'Escape' && event.currentTarget.open) {
              event.currentTarget.open = false
              event.currentTarget.querySelector('summary')?.focus()
            }
          }}>
            <summary className="header-account" aria-label={`Меню на ${user.name}`}>
              <span className="avatar" aria-hidden="true">{initials(user.name)}</span>
              <strong>{user.name}</strong><ChevronDown size={16} aria-hidden="true" />
            </summary>
            <nav className="nav-group account-links" aria-label="Лични страници">
              {profileLinks.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to}
                onClick={() => { if (account.current) account.current.open = false }}>
                <Icon size={19} aria-hidden="true" /><span>{label}</span>
              </NavLink>)}
              <LogoutButton className="account-logout" />
            </nav>
          </details>}
        </div>
      </header>
      <main className="workspace-content" id="main-content" tabIndex={-1}><PendingNotifications /><Outlet /></main>
    </div>
  </div>
}

function RequireUser() {
  const { user } = usePortal()
  const { pathname } = useLocation()
  if (!user) return <Navigate to="/vhod" replace />
  // Профил без роля (учител, който чака одобрение): само събития, новини и личните страници
  if (user.role === 'guest' && !guestPaths.includes(pathname)) return <Navigate to="/" replace />
  return <Outlet />
}

function MissingPage() {
  return <>
    <PageHeading title="Страницата не е намерена" />
    <Link to="/" className="button button-primary">Към началото</Link>
  </>
}

export function App() {
  const { loading, error, retry } = usePortal()
  const location = useLocation()
  const authPage = ['/vhod', '/registracia'].includes(location.pathname)

  useEffect(() => {
    if (authPage) document.title = (location.pathname === '/vhod' ? 'Вход' : 'Регистрация') + ' · Училищен портал'
  }, [authPage, location.pathname])

  if (loading || error) return <main className="boot-screen">
    <Brand />
    {loading && <Loading label="Зареждане на портала…" />}
    {error && <ErrorState message={error} retry={retry} />}
  </main>

  return <Routes>
    <Route path="/vhod" element={<Auth key="login" />} />
    <Route path="/registracia" element={<Auth key="signup" signup />} />
    <Route element={<RequireUser />}>
      <Route element={<PortalShell />}>
        <Route index element={<Dashboard />} />
        <Route path="/programa" element={<Schedule />} />
        <Route path="/hora" element={<People />} />
        <Route path="/deynosti" element={<Catalog key={`clubs:${location.key}`} kind="club" />} />
        <Route path="/novini" element={<NewsPage />} />
        <Route path="/sabitia" element={<Catalog key={`events:${location.key}`} kind="event" />} />
        <Route path="/interesi" element={<Interests />} />
        <Route path="/za-men" element={<Profile />} />
        <Route path="/administracia" element={<Administration />} />
        <Route path="*" element={<MissingPage />} />
      </Route>
    </Route>
  </Routes>
}
