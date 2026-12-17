import React from 'react'
import { Flame, ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react'
import { pickLang, UI_COPY } from '../utils/i18n'

function getScoreTone(score) {
  if (score <= 40) {
    return {
      text: 'text-emerald-400',
      stroke: '#34d399',
      badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
    }
  }
  if (score <= 60) {
    return {
      text: 'text-sky-400',
      stroke: '#38bdf8',
      badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30'
    }
  }
  if (score <= 75) {
    return {
      text: 'text-amber-400',
      stroke: '#fbbf24',
      badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30'
    }
  }
  return {
    text: 'text-rose-400',
    stroke: '#fb7185',
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30'
  }
}

function getBucketBarColor(score) {
  if (score >= 19) return 'from-orange-500 to-rose-500'
  if (score >= 16) return 'from-amber-400 to-orange-500'
  if (score >= 12) return 'from-sky-400 to-indigo-400'
  return 'from-emerald-400 to-teal-400'
}

export default function BubbleThermometer({ data, lang = 'en' }) {
  const { score, deltaWoW, zoneLabel, comment, buckets } = data
  const tone = getScoreTone(score)
  const copy = UI_COPY[lang] || UI_COPY.en

  // Semi-circle SVG arc math (180 degrees from left to right)
  const radius = 84
  const circumference = Math.PI * radius
  const clamped = Math.max(0, Math.min(100, score))
  const dashOffset = circumference * (1 - clamped / 100)

  // Needle angle: -90deg (left, 0) to +90deg (right, 100)
  const needleAngle = -90 + (clamped / 100) * 180

  return (
    <div className="rounded-2xl border border-slate-800/90 bg-surface-900/90 p-5 sm:p-6 shadow-xl shadow-black/25">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <Flame className="w-4 h-4 text-amber-400" />
            <span>{copy.bubbleTitle}</span>
          </div>
          <p className="mt-1 text-xs text-slate-400">{copy.bubbleDesc}</p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${tone.badge}`}
        >
          {pickLang(zoneLabel, lang)}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left: Semi-circle visual gauge */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center rounded-xl bg-surface-950/70 border border-slate-800/70 p-4">
          <div className="relative w-full max-w-[240px]">
            <svg viewBox="0 0 220 130" className="w-full h-auto overflow-visible">
              <defs>
                <linearGradient id="bubbleGaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#10b981" />
                  <stop offset="40%" stopColor="#38bdf8" />
                  <stop offset="72%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#f43f5e" />
                </linearGradient>
              </defs>

              {/* Background Track */}
              <path
                d="M 26 110 A 84 84 0 0 1 194 110"
                fill="none"
                stroke="#1e293b"
                strokeWidth="16"
                strokeLinecap="round"
              />

              {/* Active Value Arc */}
              <path
                d="M 26 110 A 84 84 0 0 1 194 110"
                fill="none"
                stroke="url(#bubbleGaugeGrad)"
                strokeWidth="16"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-700 ease-out"
              />

              {/* 25 / 50 / 75 tick markers */}
              {[0, 25, 50, 75, 100].map((val) => {
                const rad = ((180 - (val / 100) * 180) * Math.PI) / 180
                const x1 = 110 + 96 * Math.cos(rad)
                const y1 = 110 - 96 * Math.sin(rad)
                const x2 = 110 + 104 * Math.cos(rad)
                const y2 = 110 - 104 * Math.sin(rad)
                return (
                  <g key={val}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="#475569"
                      strokeWidth="1.5"
                    />
                  </g>
                )
              })}

              {/* Needle */}
              <g
                transform={`translate(110, 110) rotate(${needleAngle})`}
                className="transition-transform duration-700 ease-out"
              >
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="-68"
                  stroke="#e2e8f0"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle cx="0" cy="0" r="5" fill="#e2e8f0" />
                <circle cx="0" cy="0" r="2.2" fill="#0f172a" />
              </g>

              {/* Scale labels */}
              <text x="16" y="126" fill="#64748b" fontSize="10" fontFamily="monospace">
                0
              </text>
              <text x="103" y="16" fill="#64748b" fontSize="10" fontFamily="monospace">
                50
              </text>
              <text x="190" y="126" fill="#64748b" fontSize="10" fontFamily="monospace">
                100
              </text>
            </svg>

            {/* Numeric Score Readout */}
            <div className="mt-1 flex flex-col items-center">
              <div className="flex items-baseline gap-1.5">
                <span className={`font-mono text-4xl font-bold tracking-tight ${tone.text}`}>
                  {score}
                </span>
                <span className="font-mono text-sm text-slate-500">/ 100</span>
              </div>
              <div className="mt-1 flex items-center gap-1 text-xs font-mono">
                {deltaWoW > 0 ? (
                  <span className="inline-flex items-center text-amber-400">
                    <ArrowUpRight className="w-3.5 h-3.5" />+{deltaWoW} pts WoW
                  </span>
                ) : deltaWoW < 0 ? (
                  <span className="inline-flex items-center text-emerald-400">
                    <ArrowDownRight className="w-3.5 h-3.5" />
                    {deltaWoW} pts WoW
                  </span>
                ) : (
                  <span className="inline-flex items-center text-slate-400">
                    <Minus className="w-3.5 h-3.5 mr-0.5" />0 pts WoW
                  </span>
                )}
              </div>
            </div>
          </div>

          <p className="mt-3 text-center text-xs leading-relaxed text-slate-300">
            {pickLang(comment, lang)}
          </p>
        </div>

        {/* Right: 4 Fixed 25-Point Buckets */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {buckets.map((bucket) => {
            const pct = Math.min(100, Math.round((bucket.score / bucket.max) * 100))
            return (
              <div
                key={bucket.id}
                className="rounded-xl border border-slate-800/80 bg-surface-850/70 p-3.5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-xs font-semibold text-slate-200 leading-snug">
                      {pickLang(bucket.title, lang)}
                    </h4>
                    <span className="shrink-0 font-mono text-xs font-bold text-slate-100">
                      {bucket.score}
                      <span className="text-slate-500 font-normal">/{bucket.max}</span>
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-2.5 h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${getBucketBarColor(
                        bucket.score
                      )} transition-all duration-700`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="mt-1.5 flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">
                      {copy.bucketStatus} {pickLang(bucket.status, lang)}
                    </span>
                    <span
                      className={`font-mono ${
                        bucket.deltaWoW > 0
                          ? 'text-amber-400'
                          : bucket.deltaWoW < 0
                          ? 'text-emerald-400'
                          : 'text-slate-500'
                      }`}
                    >
                      {bucket.deltaWoW > 0
                        ? `+${bucket.deltaWoW}`
                        : bucket.deltaWoW === 0
                        ? '±0'
                        : bucket.deltaWoW}{' '}
                      WoW
                    </span>
                  </div>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-slate-400">
                  {pickLang(bucket.summary, lang)}
                </p>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
