import React, { useEffect, useState, useMemo } from 'react'
import {
  Calendar,
  ChevronsUpDown,
  Layers,
  Clock,
  Sparkles,
  Filter,
  Globe
} from 'lucide-react'
import HeroDashboard from './components/HeroDashboard'
import ReportSectionCard from './components/ReportSectionCard'
import {
  Top5EventsSection,
  NextWeekScenariosSection,
  Top8WatchlistSection
} from './components/SpecialSections'
import { TAG_STYLES } from './components/TagBadge'
import { pickLang, REGIME_LABELS, UI_COPY } from './utils/i18n'

const ALL_SECTION_IDS_FROM_REPORT = (report) => {
  if (!report) return []
  return [
    ...report.sections.map((s) => s.id),
    report.top5Events.id,
    report.nextWeekScenarios.id,
    report.top8Watchlist.id
  ]
}

export default function App() {
  const [lang, setLang] = useState('en')
  const [indexData, setIndexData] = useState(null)
  const [selectedDate, setSelectedDate] = useState('')
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [openMap, setOpenMap] = useState({})
  const [activeTagFilter, setActiveTagFilter] = useState('ALL')

  const copy = UI_COPY[lang] || UI_COPY.en

  // Sync HTML lang attribute and page title
  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : 'en'
    document.title = `${copy.pageTitle} | ${lang === 'zh' ? 'US Market & AI Cycle Report' : '美股與 AI 投資週期週報'}`
  }, [lang, copy.pageTitle])

  // Load index.json & latest_report.json on mount
  useEffect(() => {
    let cancelled = false
    async function bootstrap() {
      try {
        setLoading(true)
        const [idxRes, latestRes] = await Promise.all([
          fetch('/data/index.json'),
          fetch('/data/latest_report.json')
        ])
        if (!idxRes.ok || !latestRes.ok) {
          throw new Error('LOAD_ERROR')
        }
        const [idxJson, latestJson] = await Promise.all([
          idxRes.json(),
          latestRes.json()
        ])
        if (cancelled) return
        setIndexData(idxJson)
        setSelectedDate(idxJson.latest || latestJson.meta.reportDate)
        setReport(latestJson)

        // Default: expand all 14 sections for effortless scanning
        const initialOpen = {}
        ALL_SECTION_IDS_FROM_REPORT(latestJson).forEach((id) => {
          initialOpen[id] = true
        })
        setOpenMap(initialOpen)
      } catch (err) {
        if (!cancelled) setError(err.message)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    bootstrap()
    return () => {
      cancelled = true
    }
  }, [])

  // Handle switching week
  async function handleSelectWeek(dateStr) {
    if (!indexData || dateStr === selectedDate) return
    const target = indexData.reports.find((r) => r.date === dateStr)
    if (!target) return
    try {
      setLoading(true)
      setError(null)
      const res = await fetch(target.file)
      if (!res.ok) throw new Error(`WEEK_LOAD_ERROR:${dateStr}`)
      const json = await res.json()
      setSelectedDate(dateStr)
      setReport(json)
      const nextOpen = {}
      ALL_SECTION_IDS_FROM_REPORT(json).forEach((id) => {
        nextOpen[id] = true
      })
      setOpenMap(nextOpen)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const allSectionIds = useMemo(() => ALL_SECTION_IDS_FROM_REPORT(report), [report])

  const areAllOpen = useMemo(() => {
    if (allSectionIds.length === 0) return false
    return allSectionIds.every((id) => openMap[id])
  }, [allSectionIds, openMap])

  function toggleSection(id) {
    setOpenMap((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  function toggleAllSections() {
    const nextState = !areAllOpen
    const next = {}
    allSectionIds.forEach((id) => {
      next[id] = nextState
    })
    setOpenMap(next)
  }

  const navItems = useMemo(() => {
    if (!report) return []
    return [
      ...report.sections.map((s) => ({
        id: s.id,
        number: s.number,
        title: pickLang(s.title, lang)
      })),
      {
        id: report.top5Events.id,
        number: report.top5Events.number,
        title: copy.navTop5
      },
      {
        id: report.nextWeekScenarios.id,
        number: report.nextWeekScenarios.number,
        title: copy.navScenarios
      },
      {
        id: report.top8Watchlist.id,
        number: report.top8Watchlist.number,
        title: copy.navWatchlist
      }
    ]
  }, [report, lang, copy.navTop5, copy.navScenarios, copy.navWatchlist])

  const formattedError = useMemo(() => {
    if (!error) return null
    if (error === 'LOAD_ERROR') return copy.loadError
    if (error.startsWith('WEEK_LOAD_ERROR:')) {
      return copy.weekLoadError(error.replace('WEEK_LOAD_ERROR:', ''))
    }
    return error
  }, [error, copy])

  return (
    <div className="min-h-screen flex flex-col">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#07090f]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500/25 to-violet-500/25 border border-sky-400/30 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-sky-300" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-white tracking-tight truncate">
                {copy.headerTitle}
              </h1>
              <p className="text-[11px] font-mono text-slate-400 truncate">
                {copy.headerSubtitle}
              </p>
            </div>
          </div>

          {/* Right Controls: Language Toggle + Week Switcher */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Clean EN / 中文 Segmented Toggle */}
            <div
              role="group"
              aria-label={copy.langToggleAria}
              className="inline-flex items-center rounded-xl border border-slate-700/90 bg-surface-900 p-0.5 text-xs font-semibold"
            >
              <Globe className="w-3.5 h-3.5 text-slate-400 ml-2 mr-1 hidden sm:block" />
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                className={`rounded-lg px-2.5 py-1.5 transition-all ${
                  lang === 'en'
                    ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('zh')}
                aria-pressed={lang === 'zh'}
                className={`rounded-lg px-2.5 py-1.5 transition-all ${
                  lang === 'zh'
                    ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                中文
              </button>
            </div>

            {/* Week Switcher */}
            {indexData && (
              <div className="relative flex items-center">
                <Calendar className="w-4 h-4 text-sky-400 absolute left-3 pointer-events-none" />
                <select
                  aria-label={copy.weekSelectorAria}
                  value={selectedDate}
                  onChange={(e) => handleSelectWeek(e.target.value)}
                  className="appearance-none rounded-xl border border-slate-700/90 bg-surface-900 pl-9 pr-8 py-2 text-xs sm:text-sm font-medium text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/50 cursor-pointer"
                >
                  {indexData.reports.map((r) => {
                    const regimeDisplay =
                      REGIME_LABELS[r.regime]?.[lang] || r.regime
                    return (
                      <option key={r.date} value={r.date} className="bg-surface-900">
                        {pickLang(r.weekLabel, lang)} ({regimeDisplay})
                      </option>
                    )
                  })}
                </select>
                <ChevronsUpDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 pointer-events-none" />
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
        {formattedError && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200">
            {formattedError}
          </div>
        )}

        {loading && !report && (
          <div className="py-24 text-center text-sm text-slate-400 font-mono">
            {copy.loading}
          </div>
        )}

        {report && (
          <>
            {/* Top Hero / 30-Second Dashboard */}
            <HeroDashboard meta={report.meta} hero={report.hero} lang={lang} />

            {/* Divider & Report Body Controls */}
            <section className="space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
                <div>
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-sky-400" />
                    <h2 className="text-base sm:text-lg font-bold text-white">
                      {copy.bodyHeading}
                    </h2>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {copy.bodySubheading}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={toggleAllSections}
                  className="self-start md:self-auto inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-surface-900 hover:bg-surface-850 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors"
                >
                  <ChevronsUpDown className="w-3.5 h-3.5 text-sky-400" />
                  <span>{areAllOpen ? copy.collapseAll : copy.expandAll}</span>
                </button>
              </div>

              {/* Tag Legend & Filter Bar */}
              <div className="rounded-2xl border border-slate-800/90 bg-surface-900/75 p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Filter className="w-3.5 h-3.5 text-sky-400" />
                  <span className="font-semibold text-slate-300">
                    {copy.tagFilterLabel}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTagFilter('ALL')}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all ${
                      activeTagFilter === 'ALL'
                        ? 'bg-slate-100 text-slate-950 border-slate-100'
                        : 'bg-surface-950/70 text-slate-400 border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    {copy.showAll}
                  </button>

                  {Object.entries(TAG_STYLES).map(([key, cfg]) => {
                    const active = activeTagFilter === key
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() =>
                          setActiveTagFilter(active ? 'ALL' : key)
                        }
                        title={cfg.desc[lang] || cfg.desc.en}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all ${
                          active
                            ? `${cfg.classes} ring-2`
                            : 'bg-surface-950/70 text-slate-300 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                        <span>{cfg.label[lang] || cfg.label.en}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Quick-Jump Pills (Mobile & Desktop) */}
              <nav
                aria-label={copy.quickNavAria}
                className="flex items-center gap-1.5 overflow-x-auto pb-2"
              >
                {navItems.map((item) => (
                  <a
                    key={item.id}
                    href={`#section-${item.id}`}
                    onClick={() =>
                      setOpenMap((prev) => ({ ...prev, [item.id]: true }))
                    }
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-slate-800/90 bg-surface-900/80 hover:border-sky-500/40 hover:text-sky-300 px-2.5 py-1.5 text-xs text-slate-300 transition-colors"
                  >
                    <span className="font-mono text-[10px] text-slate-500">
                      {String(item.number).padStart(2, '0')}
                    </span>
                    <span>{item.title}</span>
                  </a>
                ))}
              </nav>

              {/* Parts 1–11 */}
              <div className="space-y-3.5">
                {report.sections.map((section) => (
                  <ReportSectionCard
                    key={section.id}
                    section={section}
                    isOpen={!!openMap[section.id]}
                    onToggle={() => toggleSection(section.id)}
                    activeTagFilter={activeTagFilter}
                    lang={lang}
                  />
                ))}

                {/* Part 12: Top 5 Events */}
                <Top5EventsSection
                  data={report.top5Events}
                  isOpen={!!openMap[report.top5Events.id]}
                  onToggle={() => toggleSection(report.top5Events.id)}
                  lang={lang}
                />

                {/* Part 13: 3 Next-Week Scenarios */}
                <NextWeekScenariosSection
                  data={report.nextWeekScenarios}
                  isOpen={!!openMap[report.nextWeekScenarios.id]}
                  onToggle={() => toggleSection(report.nextWeekScenarios.id)}
                  lang={lang}
                />

                {/* Part 14: Top 8 Watchlist */}
                <Top8WatchlistSection
                  data={report.top8Watchlist}
                  isOpen={!!openMap[report.top8Watchlist.id]}
                  onToggle={() => toggleSection(report.top8Watchlist.id)}
                  lang={lang}
                />
              </div>
            </section>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-surface-950/80 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Clock className="w-3.5 h-3.5" />
            <span>
              {copy.footerSource}
              {report?.meta?.generatedAt
                ? ` | ${copy.footerUpdated} ${report.meta.generatedAt}`
                : ''}
            </span>
          </div>
          <div>{copy.footerDisclaimer}</div>
        </div>
      </footer>
    </div>
  )
}
