import React from 'react'
import {
  Activity,
  ShieldAlert,
  TrendingUp,
  Compass,
  Eye,
  AlertTriangle
} from 'lucide-react'
import BubbleThermometer from './BubbleThermometer'
import { pickLang, UI_COPY } from '../utils/i18n'

const REGIMES = [
  { code: 'Risk On', en: 'Risk On', zh: '風險擴張', color: 'emerald' },
  { code: 'Neutral', en: 'Neutral', zh: '中性均衡', color: 'sky' },
  { code: 'Late Cycle', en: 'Late Cycle', zh: '景氣末段', color: 'amber' },
  { code: 'Risk Off', en: 'Risk Off', zh: '避險防禦', color: 'orange' },
  { code: 'Liquidity Stress', en: 'Liquidity Stress', zh: '流動性壓力', color: 'rose' }
]

const REGIME_BADGE_MAP = {
  'Risk On': 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40',
  Neutral: 'bg-sky-500/15 text-sky-300 border-sky-400/40',
  'Late Cycle': 'bg-amber-500/15 text-amber-300 border-amber-400/40',
  'Risk Off': 'bg-orange-500/15 text-orange-300 border-orange-400/40',
  'Liquidity Stress': 'bg-rose-500/15 text-rose-300 border-rose-400/40'
}

const RISK_LIGHTS = [
  {
    level: 'green',
    emoji: '🟢',
    activeRing: 'ring-2 ring-emerald-400/70 bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
  },
  {
    level: 'yellow',
    emoji: '🟡',
    activeRing: 'ring-2 ring-yellow-400/70 bg-yellow-500/20 border-yellow-400/50 text-yellow-200'
  },
  {
    level: 'orange',
    emoji: '🟠',
    activeRing: 'ring-2 ring-orange-400/70 bg-orange-500/20 border-orange-400/50 text-orange-200'
  },
  {
    level: 'red',
    emoji: '🔴',
    activeRing: 'ring-2 ring-rose-500/70 bg-rose-500/20 border-rose-400/50 text-rose-200'
  }
]

export default function HeroDashboard({ meta, hero, lang = 'en' }) {
  const { marketRegime, riskLight, bubbleThermometer, top3Numbers, executiveTriad } = hero
  const regimeBadgeClass =
    REGIME_BADGE_MAP[marketRegime.code] || REGIME_BADGE_MAP.Neutral
  const copy = UI_COPY[lang] || UI_COPY.en

  const regimeLabel = marketRegime.label
    ? pickLang(marketRegime.label, lang)
    : lang === 'zh' && marketRegime.labelZh
    ? marketRegime.labelZh
    : marketRegime.code

  return (
    <section className="space-y-5">
      {/* Headline Banner */}
      <div className="rounded-2xl border border-slate-800/90 bg-gradient-to-br from-surface-900 via-surface-900 to-surface-850 p-5 sm:p-6 shadow-xl shadow-black/25">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mb-2">
          <span className="inline-flex items-center rounded-md bg-sky-500/15 border border-sky-500/30 px-2 py-0.5 font-mono font-semibold text-sky-300">
            {copy.heroBadge}
          </span>
          <span className="font-mono">{meta.edition}</span>
          <span>•</span>
          <span>{pickLang(meta.weekLabel, lang)}</span>
        </div>

        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white leading-snug">
          {pickLang(meta.headline, lang)}
        </h2>

        {/* Market Regime + 4-Color Risk Light */}
        <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Market Regime Card */}
          <div className="lg:col-span-7 rounded-xl border border-slate-800/90 bg-surface-950/70 p-4 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <Activity className="w-4 h-4 text-sky-400" />
                  <span>{copy.marketRegimeTitle}</span>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold tracking-wide ${regimeBadgeClass}`}
                >
                  {marketRegime.code} · {regimeLabel}
                </span>
              </div>

              {/* 5-Stage Regime Strip */}
              <div className="mt-3 grid grid-cols-5 gap-1.5">
                {REGIMES.map((r) => {
                  const isActive = r.code === marketRegime.code
                  return (
                    <div
                      key={r.code}
                      className={`rounded-lg border px-1.5 py-1.5 text-center transition-all ${
                        isActive
                          ? `${regimeBadgeClass} shadow-sm`
                          : 'border-slate-800/80 bg-surface-900/60 text-slate-500'
                      }`}
                    >
                      <div className="text-[10px] sm:text-[11px] font-semibold truncate">
                        {lang === 'zh' ? r.zh : r.en}
                      </div>
                      {lang === 'zh' && (
                        <div className="text-[10px] opacity-80 hidden sm:block truncate">
                          {r.en}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>

              <p className="mt-3 text-xs sm:text-sm leading-relaxed text-slate-300">
                {pickLang(marketRegime.summary, lang)}
              </p>
            </div>

            <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center gap-2 text-xs">
              <span className="text-slate-400 shrink-0">{copy.coreStance}</span>
              <span className="font-medium text-sky-300">
                {pickLang(marketRegime.stance, lang)}
              </span>
            </div>
          </div>

          {/* 4-Color Risk Light Card */}
          <div className="lg:col-span-5 rounded-xl border border-slate-800/90 bg-surface-950/70 p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <AlertTriangle className="w-4 h-4 text-orange-400" />
                  <span>{copy.riskLightTitle}</span>
                </div>
                <span className="text-xs font-semibold text-slate-200">
                  {riskLight.emoji} {pickLang(riskLight.label, lang)}
                </span>
              </div>

              {/* 4 Light Bulbs */}
              <div className="mt-3 grid grid-cols-4 gap-2">
                {RISK_LIGHTS.map((light) => {
                  const isActive = light.level === riskLight.level
                  return (
                    <div
                      key={light.level}
                      className={`flex flex-col items-center justify-center rounded-xl border py-2.5 transition-all ${
                        isActive
                          ? light.activeRing
                          : 'border-slate-800/70 bg-surface-900/50 opacity-40 grayscale'
                      }`}
                    >
                      <span className="text-lg leading-none">{light.emoji}</span>
                      <span className="mt-1 text-[11px] font-semibold">
                        {copy.riskLightShort[light.level]}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>

            <p className="mt-3 text-xs sm:text-sm leading-relaxed text-slate-300">
              {pickLang(riskLight.rationale, lang)}
            </p>
          </div>
        </div>
      </div>

      {/* AI Bubble Thermometer */}
      <BubbleThermometer data={bubbleThermometer} lang={lang} />

      {/* Top 3 Numbers to Watch Next Week */}
      <div>
        <div className="flex items-center gap-2 mb-3 px-1">
          <Eye className="w-4 h-4 text-sky-400" />
          <h3 className="text-sm font-bold tracking-wide text-slate-100">
            {copy.top3Heading}
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {top3Numbers.map((item, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-slate-800/90 bg-surface-900/90 p-4 sm:p-5 flex flex-col justify-between hover:border-slate-700 transition-colors"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-400">
                    {pickLang(item.label, lang)}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">
                    #0{idx + 1}
                  </span>
                </div>

                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <span className="font-mono text-2xl font-bold text-white tracking-tight">
                    {pickLang(item.value, lang)}
                  </span>
                  <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-slate-800/90 text-slate-300 border border-slate-700/70">
                    {pickLang(item.change, lang)}
                  </span>
                </div>

                <div className="mt-2 inline-block text-[11px] font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-md px-2 py-0.5">
                  {pickLang(item.benchmark, lang)}
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                  {pickLang(item.trigger, lang)}
                </p>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-800/80 text-[11px] text-slate-400">
                <span className="font-semibold text-slate-300">
                  {copy.whyItMatters}{' '}
                </span>
                {pickLang(item.whyItMatters, lang)}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Key Risk / Key Tailwind / Key Variable Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-rose-500/25 bg-rose-950/15 p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-300">
            <ShieldAlert className="w-4 h-4 text-rose-400" />
            <span>{copy.keyRisk}</span>
          </div>
          <h4 className="mt-2 text-sm font-bold text-white">
            {pickLang(executiveTriad.keyRisk.title, lang)}
          </h4>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            {pickLang(executiveTriad.keyRisk.detail, lang)}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-500/25 bg-emerald-950/15 p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <span>{copy.keyTailwind}</span>
          </div>
          <h4 className="mt-2 text-sm font-bold text-white">
            {pickLang(executiveTriad.keyTailwind.title, lang)}
          </h4>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            {pickLang(executiveTriad.keyTailwind.detail, lang)}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-500/25 bg-amber-950/15 p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
            <Compass className="w-4 h-4 text-amber-400" />
            <span>{copy.keyVariable}</span>
          </div>
          <h4 className="mt-2 text-sm font-bold text-white">
            {pickLang(executiveTriad.keyVariable.title, lang)}
          </h4>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            {pickLang(executiveTriad.keyVariable.detail, lang)}
          </p>
        </div>
      </div>
    </section>
  )
}
