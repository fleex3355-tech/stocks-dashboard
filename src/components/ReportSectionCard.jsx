import React from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import TagBadge, { TAG_STYLES, normalizeTag } from './TagBadge'
import { pickLang, UI_COPY } from '../utils/i18n'

const STATUS_TONES = {
  positive: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  neutral: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  caution: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  negative: 'bg-rose-500/15 text-rose-300 border-rose-500/30'
}

const KPI_TONES = {
  positive: 'text-emerald-400',
  neutral: 'text-slate-400',
  caution: 'text-amber-400',
  negative: 'text-rose-400'
}

export default function ReportSectionCard({
  section,
  isOpen,
  onToggle,
  activeTagFilter,
  lang = 'en'
}) {
  const statusClass = STATUS_TONES[section.statusTone] || STATUS_TONES.neutral
  const copy = UI_COPY[lang] || UI_COPY.en

  const visibleItems =
    activeTagFilter === 'ALL'
      ? section.items
      : section.items.filter((it) => normalizeTag(it.tag) === activeTagFilter)

  const activeFilterLabel =
    activeTagFilter !== 'ALL' && TAG_STYLES[activeTagFilter]
      ? TAG_STYLES[activeTagFilter].label[lang] || TAG_STYLES[activeTagFilter].label.en
      : activeTagFilter

  return (
    <article
      id={`section-${section.id}`}
      className="scroll-mt-24 rounded-2xl border border-slate-800/90 bg-surface-900/90 overflow-hidden transition-colors hover:border-slate-700/90"
    >
      {/* Accordion Header */}
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-4 text-left hover:bg-surface-850/60 transition-colors"
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="shrink-0 flex items-center justify-center w-8 h-8 rounded-xl bg-surface-800 border border-slate-700/80 font-mono text-xs font-bold text-sky-300">
            {String(section.number).padStart(2, '0')}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold text-slate-100 truncate">
                {pickLang(section.title, lang)}
              </h3>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusClass}`}
              >
                {pickLang(section.statusLabel, lang)}
              </span>
            </div>
            <p className="text-xs text-slate-500 font-mono mt-0.5">
              {pickLang(section.subtitle, lang)}
            </p>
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

      {/* Accordion Body */}
      {isOpen && (
        <div className="px-4 sm:px-5 pb-5 pt-1 border-t border-slate-800/70 space-y-4">
          {/* KPI Strip */}
          {section.kpis && section.kpis.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3">
              {section.kpis.map((kpi, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-800/80 bg-surface-950/70 px-3.5 py-2.5"
                >
                  <div className="text-[11px] text-slate-400">
                    {pickLang(kpi.label, lang)}
                  </div>
                  <div className="mt-1 flex items-baseline justify-between gap-2">
                    <span className="font-mono text-base font-bold text-slate-100">
                      {pickLang(kpi.value, lang)}
                    </span>
                    <span
                      className={`font-mono text-[11px] font-medium ${
                        KPI_TONES[kpi.tone] || KPI_TONES.neutral
                      }`}
                    >
                      {pickLang(kpi.delta, lang)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Tagged Insights */}
          {visibleItems.length > 0 ? (
            <ul className="space-y-2.5">
              {visibleItems.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 rounded-xl bg-surface-850/50 border border-slate-800/60 px-3.5 py-2.5"
                >
                  <div className="pt-0.5">
                    <TagBadge tag={item.tag} lang={lang} />
                  </div>
                  <p className="text-xs sm:text-sm leading-relaxed text-slate-200">
                    {pickLang(item.text, lang)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-500 italic py-2">
              {copy.emptyTagFilter(activeFilterLabel)}
            </p>
          )}
        </div>
      )}
    </article>
  )
}
