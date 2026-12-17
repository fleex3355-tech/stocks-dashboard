import React from 'react'

export const TAG_ALIASES = {
  Fact: 'Fact',
  事實: 'Fact',
  Inference: 'Inference',
  推論: 'Inference',
  Scenario: 'Scenario',
  機率情境: 'Scenario',
  Action: 'Action',
  行動: 'Action'
}

export function normalizeTag(tag) {
  return TAG_ALIASES[tag] || 'Fact'
}

export const TAG_STYLES = {
  Fact: {
    label: { en: '【Fact】', zh: '【事實】' },
    desc: {
      en: 'Verifiable data points and confirmed events',
      zh: '可驗證數據與已發生事件'
    },
    classes: 'bg-sky-500/15 text-sky-300 border-sky-400/30 ring-sky-400/20',
    dot: 'bg-sky-400'
  },
  Inference: {
    label: { en: '【Inference】', zh: '【推論】' },
    desc: {
      en: 'Structural interpretation grounded in data',
      zh: '基於數據之結構性解讀'
    },
    classes: 'bg-violet-500/15 text-violet-300 border-violet-400/30 ring-violet-400/20',
    dot: 'bg-violet-400'
  },
  Scenario: {
    label: { en: '【Scenario】', zh: '【機率情境】' },
    desc: {
      en: 'Forward pathing and conditional probability framing',
      zh: '前瞻路徑與條件機率推演'
    },
    classes: 'bg-amber-500/15 text-amber-300 border-amber-400/35 ring-amber-400/20',
    dot: 'bg-amber-400'
  },
  Action: {
    label: { en: '【Action】', zh: '【行動】' },
    desc: {
      en: 'Concrete positioning discipline and tactical playbook',
      zh: '具體倉位紀律與操作框架'
    },
    classes: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35 ring-emerald-400/20',
    dot: 'bg-emerald-400'
  }
}

export default function TagBadge({ tag, lang = 'en', size = 'sm' }) {
  const key = normalizeTag(tag)
  const cfg = TAG_STYLES[key] || TAG_STYLES.Fact
  const sizeClass =
    size === 'xs'
      ? 'text-[11px] px-1.5 py-0.5'
      : 'text-xs px-2 py-0.5'

  return (
    <span
      className={`inline-flex shrink-0 items-center font-semibold tracking-tight rounded-md border ${cfg.classes} ${sizeClass}`}
    >
      {cfg.label[lang] || cfg.label.en}
    </span>
  )
}
