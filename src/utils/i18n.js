export function pickLang(value, lang = 'en') {
  if (value == null) return ''
  if (typeof value === 'object' && !Array.isArray(value)) {
    return value[lang] ?? value.en ?? value.zh ?? ''
  }
  return String(value)
}

export const REGIME_LABELS = {
  'Risk On': { en: 'Risk On', zh: '風險擴張' },
  Neutral: { en: 'Neutral', zh: '中性均衡' },
  'Late Cycle': { en: 'Late Cycle', zh: '景氣末段' },
  'Risk Off': { en: 'Risk Off', zh: '避險防禦' },
  'Liquidity Stress': { en: 'Liquidity Stress', zh: '流動性壓力' }
}

export const UI_COPY = {
  en: {
    pageTitle: 'US Market & AI Cycle Report',
    headerTitle: 'US Market & AI Cycle Report',
    headerSubtitle: 'Weekly Macro, Credit & AI Investment Cycle Intelligence',
    weekSelectorAria: 'Select weekly report',
    langToggleAria: 'Switch language',
    loading: 'Loading weekly report data...',
    loadError: 'Unable to load report data. Please verify JSON files under public/data/.',
    weekLoadError: (date) => `Unable to load report data for ${date}.`,
    bodyHeading: 'Full 14-Part Deep-Dive Analysis',
    bodySubheading: 'Structured breakdown across macro, credit, breadth, AI supply chain, and next-week playbook',
    collapseAll: 'Collapse All (14)',
    expandAll: 'Expand All (14)',
    tagFilterLabel: 'Filter by tag:',
    showAll: 'Show All',
    quickNavAria: 'Quick jump to section',
    navTop5: 'Top 5 Events',
    navScenarios: '3 Scenarios',
    navWatchlist: 'Top 8 Watchlist',
    footerSource: 'Data Source: Static Mock Weekly Report JSON (Step 1 UI Prototype)',
    footerUpdated: 'Updated',
    footerDisclaimer: 'For research and UI preview purposes only. Not investment advice.',
    // HeroDashboard
    heroBadge: '30-SECOND EXECUTIVE DASHBOARD',
    marketRegimeTitle: 'Market Regime',
    coreStance: 'Core Stance:',
    riskLightTitle: '4-Color Risk Light',
    riskLightShort: {
      green: 'Green',
      yellow: 'Yellow',
      orange: 'Orange',
      red: 'Red'
    },
    top3Heading: 'Top 3 Numbers to Watch Next Week',
    whyItMatters: 'Why it matters:',
    keyRisk: 'Key Risk',
    keyTailwind: 'Key Tailwind',
    keyVariable: 'Key Variable',
    // BubbleThermometer
    bubbleTitle: 'AI Bubble Thermometer (0–100)',
    bubbleDesc: 'Composite of 4 fixed 25-point buckets tracking AI cycle overheating and valuation froth',
    bucketStatus: 'Status:',
    // ReportSectionCard
    emptyTagFilter: (tagLabel) => `No entries matching ${tagLabel} in this section.`,
    // SpecialSections
    top5Badge: 'Top 5 Events',
    scenariosBadge: '100% Probability Sum',
    scenariosOverview: 'Next-Week Scenario Probability Distribution',
    scenarioTrigger: 'Trigger:',
    scenarioMarketImpact: 'Market Impact:',
    scenarioAiImpact: 'AI Chain Impact:',
    watchlistBadge: (count) => `${count} Core Tickers`,
    watchlistCatalyst: 'Key Catalyst:'
  },
  zh: {
    pageTitle: '美股與 AI 投資週期週報',
    headerTitle: '美股與 AI 投資週期週報',
    headerSubtitle: 'US Market & AI Investment Cycle Weekly Intelligence',
    weekSelectorAria: '選擇週報日期',
    langToggleAria: '切換語言',
    loading: '載入週報數據中...',
    loadError: '無法讀取週報資料檔案，請確認 public/data/ JSON 是否存在。',
    weekLoadError: (date) => `無法載入 ${date} 週報資料`,
    bodyHeading: '完整 14 維度週報深度解析',
    bodySubheading: '依固定架構拆解總經、信用、廣度、AI 產業鏈與下週操作框架',
    collapseAll: '全部收合 (14)',
    expandAll: '全部展開 (14)',
    tagFilterLabel: '標記篩選：',
    showAll: '全部顯示',
    quickNavAria: '章節快速導覽',
    navTop5: 'Top 5 關鍵事件',
    navScenarios: '下週三大情境',
    navWatchlist: 'Top 8 觀察名單',
    footerSource: '資料來源：靜態模擬週報 JSON（Step 1 UI Prototype）',
    footerUpdated: '更新時間',
    footerDisclaimer: '僅供研究與介面預覽，不構成任何投資建議。',
    // HeroDashboard
    heroBadge: '30 秒核心決策儀表板',
    marketRegimeTitle: '市場週期狀態｜Market Regime',
    coreStance: '核心立場：',
    riskLightTitle: '四色風險燈號｜Risk Light',
    riskLightShort: {
      green: '綠燈',
      yellow: '黃燈',
      orange: '橘燈',
      red: '紅燈'
    },
    top3Heading: '下週最關鍵 3 個數字',
    whyItMatters: '為何關鍵：',
    keyRisk: '核心風險',
    keyTailwind: '核心順風',
    keyVariable: '最大變數',
    // BubbleThermometer
    bubbleTitle: 'AI 泡沫溫度計 (0–100)',
    bubbleDesc: '由 4 個固定 25 分構面加總，追蹤 AI 投資週期過熱與泡沫偏離程度',
    bucketStatus: '狀態：',
    // ReportSectionCard
    emptyTagFilter: (tagLabel) => `此章節目前沒有符合「${tagLabel}」標籤的條目。`,
    // SpecialSections
    top5Badge: 'Top 5 關鍵事件',
    scenariosBadge: '100% 機率加總',
    scenariosOverview: '下週情境機率分布總覽',
    scenarioTrigger: '觸發條件：',
    scenarioMarketImpact: '大盤影響：',
    scenarioAiImpact: 'AI 鏈反應：',
    watchlistBadge: (count) => `${count} 檔核心標的`,
    watchlistCatalyst: '關鍵催化：'
  }
}
