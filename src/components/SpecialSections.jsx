import React from 'react'
import {
  ChevronDown,
  ChevronUp,
  Zap,
  Target,
  BarChart3
} from 'lucide-react'
import TagBadge from './TagBadge'
import { pickLang, UI_COPY } from '../utils/i18n'

function AccordionShell({
  id,
  number,
  title,
  subtitle,
  badgeText,
  icon: Icon,
  isOpen,
  onToggle,
  children
}) {
  return (
    <article
      id={`section-${id}`}
      className="scroll-mt-24 rounded-2xl border border-slate-800/90 bg-surface-900/90 overflow-hidden transition-colors hover:border-slate-700/90"
    >
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-4 text-left hover:bg-surface-850/60 transition-colors"
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="shrink-0 flex items-center justify-center w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-500/30 font-mono text-xs font-bold text-sky-300">
            {String(number).padStart(2, '0')}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold text-slate-100 flex items-center gap-1.5">
                {Icon && <Icon className="w-4 h-4 text-sky-400 shrink-0" />}
                <span>{title}</span>
              </h3>
              {badgeText && (
                <span className="inline-flex items-center rounded-full border border-slate-700 bg-surface-800 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                  {badgeText}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 font-mono mt-0.5">{subtitle}</p>
          </div>
        </div>

        <span className="shrink-0 text-slate-400 p-1 rounded-lg bg-surface-850/80 border border-slate-800">
          {isOpen ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
        </span>
      </button>

      {isOpen && (
        <div className="px-4 sm:px-5 pb-5 pt-3 border-t border-slate-800/70">
          {children}
        </div>
      )}
    </article>
  )
}

export function Top5EventsSection({ data, isOpen, onToggle, lang = 'en' }) {
  const copy = UI_COPY[lang] || UI_COPY.en
  return (
    <AccordionShell
      id={data.id}
      number={data.number}
      title={pickLang(data.title, lang)}
      subtitle={pickLang(data.subtitle, lang)}
      badgeText={copy.top5Badge}
      icon={Zap}
      isOpen={isOpen}
      onToggle={onToggle}
    >
      <div className="space-y-3">
        {data.events.map((ev) => (
          <div
            key={ev.rank}
            className="rounded-xl border border-slate-800/80 bg-surface-950/70 p-4 flex flex-col sm:flex-row gap-3.5"
          >
            <div className="flex sm:flex-col items-center sm:items-start justify-between sm:justify-start gap-2 sm:w-20 shrink-0">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-sky-500/15 border border-sky-500/30 font-mono text-xs font-bold text-sky-300">
                #{ev.rank}
              </span>
              <span className="font-mono text-xs text-slate-400">{ev.date}</span>
            </div>

            <div className="flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <TagBadge tag={ev.tag} lang={lang} size="xs" />
                <span className="text-xs font-medium text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-md px-2 py-0.5">
                  {pickLang(ev.impact, lang)}
                </span>
              </div>
              <h4 className="text-sm sm:text-base font-bold text-slate-100 leading-snug">
                {pickLang(ev.title, lang)}
              </h4>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {pickLang(ev.summary, lang)}
              </p>
              <div className="pt-1.5 border-t border-slate-800/70 flex items-start gap-2 text-xs text-slate-300">
                <TagBadge tag="Inference" lang={lang} size="xs" />
                <span className="leading-relaxed">
                  {pickLang(ev.implication, lang)}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </AccordionShell>
  )
}

const SCENARIO_TONE = {
  amber: {
    bar: 'bg-amber-400',
    border: 'border-amber-500/30',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    text: 'text-amber-300'
  },
  emerald: {
    bar: 'bg-emerald-400',
    border: 'border-emerald-500/30',
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    text: 'text-emerald-300'
  },
  rose: {
    bar: 'bg-rose-400',
    border: 'border-rose-500/30',
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    text: 'text-rose-300'
  }
}

export function NextWeekScenariosSection({ data, isOpen, onToggle, lang = 'en' }) {
  const copy = UI_COPY[lang] || UI_COPY.en
  return (
    <AccordionShell
      id={data.id}
      number={data.number}
      title={pickLang(data.title, lang)}
      subtitle={pickLang(data.subtitle, lang)}
      badgeText={copy.scenariosBadge}
      icon={BarChart3}
      isOpen={isOpen}
      onToggle={onToggle}
    >
      <div className="space-y-4">
        {/* Stacked Combined Probability Bar */}
        <div className="rounded-xl border border-slate-800/80 bg-surface-950/70 p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span className="font-medium">{copy.scenariosOverview}</span>
            <TagBadge tag="Scenario" lang={lang} size="xs" />
          </div>
          <div className="h-3.5 w-full rounded-full overflow-hidden flex bg-slate-800 gap-0.5">
            {data.scenarios.map((sc, idx) => {
              const style = SCENARIO_TONE[sc.tone] || SCENARIO_TONE.amber
              return (
                <div
                  key={idx}
                  style={{ width: `${sc.probability}%` }}
                  className={`${style.bar} transition-all duration-700`}
                  title={`${pickLang(sc.name, lang)}: ${sc.probability}%`}
                />
              )
            })}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
            {data.scenarios.map((sc, idx) => {
              const style = SCENARIO_TONE[sc.tone] || SCENARIO_TONE.amber
              return (
                <span key={idx} className="inline-flex items-center gap-1.5 text-slate-300">
                  <span className={`w-2.5 h-2.5 rounded-full ${style.bar}`} />
                  <span>{pickLang(sc.name, lang)}</span>
                  <span className={`font-mono font-bold ${style.text}`}>
                    {sc.probability}%
                  </span>
                </span>
              )
            })}
          </div>
        </div>

        {/* 3 Scenario Detail Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {data.scenarios.map((sc, idx) => {
            const style = SCENARIO_TONE[sc.tone] || SCENARIO_TONE.amber
            return (
              <div
                key={idx}
                className={`rounded-xl border ${style.border} bg-surface-950/75 p-4 flex flex-col justify-between space-y-3`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-bold ${style.badge}`}
                    >
                      {pickLang(sc.name, lang)}
                    </span>
                    <span className={`font-mono text-2xl font-bold ${style.text}`}>
                      {sc.probability}%
                    </span>
                  </div>

                  {/* Individual Probability Bar */}
                  <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${style.bar}`}
                      style={{ width: `${sc.probability}%` }}
                    />
                  </div>

                  <h4 className="text-sm font-bold text-slate-100 leading-snug">
                    {pickLang(sc.label, lang)}
                  </h4>

                  <div className="space-y-2 text-xs leading-relaxed text-slate-300">
                    <div>
                      <span className="text-slate-400 font-semibold">
                        {copy.scenarioTrigger}{' '}
                      </span>
                      {pickLang(sc.trigger, lang)}
                    </div>
                    <div>
                      <span className="text-slate-400 font-semibold">
                        {copy.scenarioMarketImpact}{' '}
                      </span>
                      {pickLang(sc.marketImpact, lang)}
                    </div>
                    <div>
                      <span className="text-slate-400 font-semibold">
                        {copy.scenarioAiImpact}{' '}
                      </span>
                      {pickLang(sc.aiImpact, lang)}
                    </div>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-800/80 flex items-start gap-2">
                  <TagBadge tag="Action" lang={lang} size="xs" />
                  <p className="text-xs leading-relaxed text-emerald-200/90">
                    {pickLang(sc.action, lang)}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </AccordionShell>
  )
}

export function Top8WatchlistSection({ data, isOpen, onToggle, lang = 'en' }) {
  const copy = UI_COPY[lang] || UI_COPY.en
  return (
    <AccordionShell
      id={data.id}
      number={data.number}
      title={pickLang(data.title, lang)}
      subtitle={pickLang(data.subtitle, lang)}
      badgeText={copy.watchlistBadge(data.tickers.length)}
      icon={Target}
      isOpen={isOpen}
      onToggle={onToggle}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {data.tickers.map((t) => (
          <div
            key={t.symbol}
            className="rounded-xl border border-slate-800/85 bg-surface-950/75 p-4 flex flex-col justify-between space-y-3 hover:border-slate-700 transition-colors"
          >
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-base font-bold text-white tracking-wide">
                      {t.symbol}
                    </span>
                    <span className="text-xs text-slate-400">
                      {pickLang(t.name, lang)}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] rounded-md bg-slate-800/90 border border-slate-700/70 px-2 py-0.5 text-slate-300">
                      {pickLang(t.sector, lang)}
                    </span>
                    <span className="text-[11px] rounded-md bg-sky-500/10 border border-sky-500/25 px-2 py-0.5 text-sky-300">
                      {pickLang(t.role, lang)}
                    </span>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-mono text-sm font-bold text-slate-100">
                    {t.priceRef}
                  </div>
                  <div className="font-mono text-[11px] text-slate-400 mt-0.5">
                    {pickLang(t.keyLevel, lang)}
                  </div>
                </div>
              </div>

              <div className="text-xs text-slate-300 bg-surface-900/70 border border-slate-800/70 rounded-lg px-3 py-2">
                <span className="text-slate-400 font-semibold">
                  {copy.watchlistCatalyst}{' '}
                </span>
                {pickLang(t.catalyst, lang)}
              </div>

              <div className="flex items-start gap-2 text-xs text-slate-300 leading-relaxed">
                <div className="pt-0.5">
                  <TagBadge tag={t.thesisTag} lang={lang} size="xs" />
                </div>
                <p>{pickLang(t.thesis, lang)}</p>
              </div>
            </div>

            <div className="pt-2.5 border-t border-slate-800/80 flex items-start gap-2">
              <TagBadge tag="Action" lang={lang} size="xs" />
              <p className="text-xs text-emerald-200/90 leading-relaxed">
                {pickLang(t.action, lang)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </AccordionShell>
  )
}
