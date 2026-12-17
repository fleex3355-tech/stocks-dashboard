#!/usr/bin/env python3
"""
Automated Weekly US Market & AI Investment Cycle Report Generator.

Fetches verifiable live macro & credit data from FRED and equity/volatility
metrics from yfinance, feeds them with the embedded institutional research
prompt into Gemini (with Google Search grounding), validates the bilingual
(English + Traditional Chinese) JSON output, and updates:
  - public/data/latest_report.json
  - public/data/reports/YYYY-MM-DD.json
  - public/data/index.json

Usage:
  python scripts/generate_report.py --fetch-only
  python scripts/generate_report.py --validate
  python scripts/generate_report.py --validate-only public/data/latest_report.json
  python scripts/generate_report.py --dry-run-data
  python scripts/generate_report.py --date 2026-12-21 --model gemini-2.5-pro
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import os
import re
import shutil
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlencode

try:
    from dotenv import load_dotenv
except ImportError:
    def load_dotenv(*_args: Any, **_kwargs: Any) -> bool:
        return False

# ---------------------------------------------------------------------------
# Paths & Constants
# ---------------------------------------------------------------------------

REPO_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = REPO_ROOT / "public" / "data"
REPORTS_DIR = DATA_DIR / "reports"
LATEST_REPORT_PATH = DATA_DIR / "latest_report.json"
INDEX_PATH = DATA_DIR / "index.json"
MARKET_DATA_SNAPSHOT_PATH = REPO_ROOT / "scripts" / "latest_market_data.json"

FRED_OBSERVATIONS_URL = "https://api.stlouisfed.org/fred/series/observations"
FRED_CSV_URL = "https://fred.stlouisfed.org/graph/fredgraph.csv"
DEFAULT_GEMINI_MODEL = "gemini-2.5-pro"

FRED_SERIES: dict[str, dict[str, str]] = {
    "DGS2": {
        "name": "US 2-Year Treasury Yield",
        "unit": "percent",
        "frequency": "daily",
    },
    "DGS10": {
        "name": "US 10-Year Treasury Yield",
        "unit": "percent",
        "frequency": "daily",
    },
    "DFII10": {
        "name": "US 10-Year TIPS Real Yield",
        "unit": "percent",
        "frequency": "daily",
    },
    "BAMLH0A0HYM2": {
        "name": "ICE BofA US High Yield Index OAS",
        "unit": "percent_oas",
        "frequency": "daily",
    },
    "BAMLC0A4CBBB": {
        "name": "ICE BofA BBB US Corporate Index OAS",
        "unit": "percent_oas",
        "frequency": "daily",
    },
    "BAMLC0A0CM": {
        "name": "ICE BofA US Corporate (IG) Index OAS",
        "unit": "percent_oas",
        "frequency": "daily",
    },
    "CPILFESL": {
        "name": "US Core CPI (All Urban Consumers, Less Food & Energy, Index)",
        "unit": "index_yoy",
        "frequency": "monthly",
    },
    "PCEPILFE": {
        "name": "US Core PCE Price Index (Less Food & Energy, Index)",
        "unit": "index_yoy",
        "frequency": "monthly",
    },
    "UNRATE": {
        "name": "US Unemployment Rate",
        "unit": "percent",
        "frequency": "monthly",
    },
    "ICSA": {
        "name": "US Initial Jobless Claims",
        "unit": "claims",
        "frequency": "weekly",
    },
}

YFINANCE_TICKERS: list[str] = [
    "SPY",
    "QQQ",
    "IWM",
    "SMH",
    "SOXX",
    "^IXIC",
    "^SOX",
    "^VIX",
    "^VVIX",
]

VALID_REGIMES = {"Risk On", "Neutral", "Late Cycle", "Risk Off", "Liquidity Stress"}
VALID_RISK_LEVELS = {"green": "🟢", "yellow": "🟡", "orange": "🟠", "red": "🔴"}
VALID_TONES = {"positive", "neutral", "caution", "negative"}
VALID_SCENARIO_TONES = {"emerald", "amber", "rose"}
VALID_TAGS = {"Fact", "Inference", "Scenario", "Action"}

# ---------------------------------------------------------------------------
# Embedded Research Prompt
# ---------------------------------------------------------------------------

RESEARCH_PROMPT = """你是一名負責美股科技週期、總體經濟與風險監控的研究員。請根據最新可驗證資料製作「美股市場狀態與 AI 投資週期報告」。任務不是預測短期漲跌，而是判斷目前市場環境、AI 投資週期階段、系統性風險、是否出現值得降低曝險的訊號，以及下週最重要的觀察點。

【資料規則】
- 所有重要數字須附上資料來源、資料日期與口徑；禁止憑記憶填入市場數字，無法確認直接寫「目前無法驗證」/ "Currently unverifiable"。
- 嚴格區分四類標籤：【事實】/【Fact】、【推論】/【Inference】、【機率情境】/【Scenario】、【行動】/【Action】。

【頂部速覽：30 秒決策儀表板】
市場狀態（Regime）、AI 泡沫溫度計（0–100 分與階段）、風險燈號（🟢/🟡/🟠/🔴）、本週最大風險、本週最大利多、下週最重要變數、「如果下週只能看三個數字，我會看：＿＿、＿＿、＿＿」。若無明確系統性風險，標註「目前尚未出現需要大幅降低曝險的系統性訊號」。

【十四個部分】
1. 市場狀態：Regime（Risk On / Neutral / Late Cycle / Risk Off / Liquidity Stress）、五大板塊（美股大盤、Nasdaq、半導體、小型股、AI 概念股）強弱評級，以及一句話指出最主要的 1–3 個主導變數。
2. 總體經濟體檢：Fed 立場、升降息定價、2Y/10Y 美債殖利率、10Y 實質利率、美元指數、核心 CPI/PCE、失業率、初領失業金、ISM 製造業/服務業；判斷經濟動能、通膨壓力與主要利率風險。
3. 信用市場：HY OAS、BBB OAS、IG OAS、CDX HY；判斷信用狀態，特別標註股漲但信用惡化的背離，以及 AI 資料中心融資與企業債再融資壓力。
4. 市場情緒與結構：VIX、VVIX、Put Call Ratio、SPY、QQQ、IWM、SMH、SOXX、Nasdaq Composite、SOX；分析 20/50/200 日線、成交量、市場寬度、52 週新高新低與 Mega Cap 貢獻度；若創高但寬度惡化列為警告。

5–9.（更新原則：以下五部分多屬季報或不定期揭露，只重點回報「本週新發布的數據、財報、指引變動或重大事件」；無新資料直接寫「本週無重大更新」/ "No major update this week"）
5. AI 資本支出循環：Microsoft、Alphabet、Amazon、Meta、Oracle 等 CapEx、Cloud/AI 收入、FCF、折舊；判斷投入是否快於收入兌現及市場定價反應。
6. AI 供應鏈：NVIDIA、AMD、Broadcom、TSMC、ASML、Micron、SK Hynix、Arista、Dell、Super Micro 的指引、訂單、庫存、毛利率、應收帳款、HBM 與 AI Server 需求。
7. AI 真實需求：Cloud AI 收入、企業 AI 採用、AI ARR、API 使用與 ChatGPT/Claude/Gemini 企業支出。
8. AI 單位經濟：GPU 租賃價格、推理/Token 成本、AI Cloud 毛利率、GPU 使用率與折舊。
9. AI 融資與 IPO：OpenAI、Anthropic、xAI、CoreWeave、Nebius、SpaceX 等融資、估值、二級市場與 IPO 動態。
10. AI 泡沫溫度計（固定權重 0–100 分，四大維度各 25 分）：(1) 估值與市場結構、(2) AI 資本支出與真實變現、(3) 信用與融資脆弱性、(4) 外部與政策風險。逐項說明加減分理由，判斷所處階段並與 1995–2002 科技泡沫類比（同時註明歷史類比不能假設完全照相同路徑發展）。
11. 風險燈號（🟢/🟡/🟠/🔴）：同時檢視絕對水位與 1–2 週急劇變化速率（10Y 突破 4.7%–5% 或兩週急升 30–40 bps、實質利率、HY OAS 突破 3.3%–3.5% 或急擴 40–50 bps、BBB OAS、VIX 破 25/30、VVIX、QQQ/SMH/SOXX 趨勢、市場寬度、AI 龍頭基本面、資料中心信用與大型 IPO），強調多項訊號共振。
12. 本週真正重要的 5 件事（事件、日期、來源、已知事實、市場在意點、影響資產、是否改變趨勢）。
13. 下週三種情境（A: Risk On 延續、B: 高檔震盪、C: Risk Off），機率總和必須等於 100%，含觸發條件、可能表現與關注重點。
14. 下週最重要的 8 個觀察點（按重要程度排序）。

整份報告以 10 分鐘內讀完為原則，聚焦「資料 → 判斷 → 風險 → 下一步觀察」，供研究與風險監控用途。"""


# ---------------------------------------------------------------------------
# FRED Data Fetcher
# ---------------------------------------------------------------------------


def _fetch_fred_observations_api(
    series_id: str, limit: int, api_key: str
) -> list[tuple[str, float]]:
    import requests

    params = {
        "series_id": series_id,
        "api_key": api_key,
        "file_type": "json",
        "sort_order": "desc",
        "limit": limit,
    }
    resp = requests.get(FRED_OBSERVATIONS_URL, params=params, timeout=20)
    resp.raise_for_status()
    payload = resp.json()

    observations: list[tuple[str, float]] = []
    for obs in payload.get("observations", []):
        raw_val = obs.get("value")
        obs_date = obs.get("date")
        if raw_val in (None, ".", "") or not obs_date:
            continue
        try:
            observations.append((obs_date, float(raw_val)))
        except ValueError:
            continue
    return observations


def _fetch_fred_observations_csv(series_id: str, limit: int) -> list[tuple[str, float]]:
    """Fallback fetcher using FRED's public graph CSV endpoint (no API key required)."""
    start_date = (date.today() - timedelta(days=760)).isoformat()
    params = {"id": series_id, "cosd": start_date}
    url = f"{FRED_CSV_URL}?{urlencode(params)}"

    # Prefer system curl (HTTP/2) since FRED's CDN can stall HTTP/1.1 python-requests
    if shutil.which("curl"):
        proc = subprocess.run(
            ["curl", "-fsSL", "--max-time", "25", url],
            capture_output=True,
            text=True,
            check=True,
        )
        csv_text = proc.stdout
    else:
        import requests

        resp = requests.get(
            FRED_CSV_URL,
            params=params,
            headers={"Accept": "text/csv,*/*"},
            timeout=25,
        )
        resp.raise_for_status()
        csv_text = resp.text

    rows: list[tuple[str, float]] = []
    reader = csv.reader(io.StringIO(csv_text))
    next(reader, None)  # skip header row
    for row in reader:
        if len(row) < 2:
            continue
        obs_date, raw_val = row[0].strip(), row[1].strip()
        if not obs_date or raw_val in ("", "."):
            continue
        try:
            rows.append((obs_date, float(raw_val)))
        except ValueError:
            continue

    # CSV is ascending by date; reverse to newest-first and trim to limit
    rows.reverse()
    return rows[:limit]


def fetch_fred_series(
    series_id: str, meta: dict[str, str], api_key: str | None = None
) -> dict[str, Any]:
    """Fetch recent observations for a single FRED series and compute deltas."""
    limit = 40 if meta["frequency"] == "daily" else 18
    method = "fred_api" if api_key else "fred_public_csv"
    try:
        if api_key:
            observations = _fetch_fred_observations_api(series_id, limit, api_key)
        else:
            observations = _fetch_fred_observations_csv(series_id, limit)
    except Exception as exc:
        return {
            "series_id": series_id,
            "name": meta["name"],
            "source": f"FRED ({series_id})",
            "fetch_method": method,
            "status": "unavailable",
            "error": str(exc),
        }

    if not observations:
        return {
            "series_id": series_id,
            "name": meta["name"],
            "source": f"FRED ({series_id})",
            "fetch_method": method,
            "status": "unavailable",
            "error": "No valid numeric observations returned",
        }

    latest_date, latest_val = observations[0]
    result: dict[str, Any] = {
        "series_id": series_id,
        "name": meta["name"],
        "source": f"FRED ({series_id})",
        "fetch_method": method,
        "status": "ok",
        "latest_date": latest_date,
        "latest_value": round(latest_val, 4),
    }

    unit = meta["unit"]
    if unit in ("percent", "percent_oas") and meta["frequency"] == "daily":
        # 1-week (~5 trading days) and 2-week (~10 trading days) changes in bps
        if unit == "percent_oas":
            result["latest_bps"] = round(latest_val * 100, 1)
        if len(observations) > 5:
            d1w, v1w = observations[5]
            result["prev_1w_date"] = d1w
            result["change_1w_bps"] = round((latest_val - v1w) * 100, 1)
        if len(observations) > 10:
            d2w, v2w = observations[10]
            result["prev_2w_date"] = d2w
            result["change_2w_bps"] = round((latest_val - v2w) * 100, 1)
    elif unit == "index_yoy":
        # Monthly index: compute MoM% and YoY%
        if len(observations) > 1:
            d_mom, v_mom = observations[1]
            result["prev_month_date"] = d_mom
            result["mom_pct"] = round(((latest_val / v_mom) - 1.0) * 100.0, 2)
        if len(observations) > 12:
            d_yoy, v_yoy = observations[12]
            result["year_ago_date"] = d_yoy
            result["yoy_pct"] = round(((latest_val / v_yoy) - 1.0) * 100.0, 2)
    elif unit == "percent" and meta["frequency"] == "monthly":
        if len(observations) > 1:
            d_prev, v_prev = observations[1]
            result["prev_month_date"] = d_prev
            result["change_mom_ppt"] = round(latest_val - v_prev, 2)
    elif unit == "claims":
        if len(observations) > 1:
            d_prev, v_prev = observations[1]
            result["prev_week_date"] = d_prev
            result["change_wow"] = round(latest_val - v_prev, 0)
        if len(observations) >= 4:
            avg_4w = sum(v for _, v in observations[:4]) / 4.0
            result["four_week_avg"] = round(avg_4w, 0)

    return result


def fetch_all_fred_data(api_key: str | None = None) -> dict[str, Any]:
    """Fetch all required FRED series concurrently (API if key provided, else public CSV) and derived spreads."""
    data: dict[str, Any] = {}
    with ThreadPoolExecutor(max_workers=5) as pool:
        future_map = {
            pool.submit(fetch_fred_series, series_id, meta, api_key): series_id
            for series_id, meta in FRED_SERIES.items()
        }
        for fut in as_completed(future_map):
            series_id = future_map[fut]
            data[series_id] = fut.result()

    # Preserve canonical series order
    ordered: dict[str, Any] = {sid: data[sid] for sid in FRED_SERIES if sid in data}
    data = ordered

    # Derived 2s10s Treasury curve spread (bps)
    dgs2 = data.get("DGS2", {})
    dgs10 = data.get("DGS10", {})
    if dgs2.get("status") == "ok" and dgs10.get("status") == "ok":
        spread_bps = round((dgs10["latest_value"] - dgs2["latest_value"]) * 100, 1)
        data["SPREAD_2S10S"] = {
            "name": "US 10Y-2Y Treasury Curve Spread (DGS10 - DGS2)",
            "source": "Derived from FRED (DGS10, DGS2)",
            "status": "ok",
            "latest_date": min(dgs10["latest_date"], dgs2["latest_date"]),
            "spread_bps": spread_bps,
        }

    return data


# ---------------------------------------------------------------------------
# yfinance Market Data Fetcher
# ---------------------------------------------------------------------------


def _extract_series(df: Any, col: str) -> Any:
    """Handle both standard and MultiIndex DataFrames returned by yfinance."""
    import pandas as pd

    if isinstance(df.columns, pd.MultiIndex):
        if col in df.columns.get_level_values(0):
            s = df[col]
            return s.iloc[:, 0] if isinstance(s, pd.DataFrame) else s
    if col in df.columns:
        return df[col]
    raise KeyError(f"Column '{col}' not found in yfinance DataFrame")


def fetch_yfinance_data(tickers: list[str]) -> dict[str, Any]:
    """Fetch latest close, weekly % change, and 20D/50D/200D MAs for each ticker."""
    import yfinance as yf

    results: dict[str, Any] = {}
    for symbol in tickers:
        try:
            hist = yf.download(
                symbol,
                period="1y",
                interval="1d",
                auto_adjust=False,
                progress=False,
                threads=False,
            )
            if hist is None or hist.empty:
                results[symbol] = {
                    "symbol": symbol,
                    "source": f"Yahoo Finance ({symbol})",
                    "status": "unavailable",
                    "error": "Empty price history returned",
                }
                continue

            close = _extract_series(hist, "Close").dropna()
            if close.empty:
                raise ValueError("No non-null Close values")

            latest_close = float(close.iloc[-1])
            latest_date = close.index[-1].strftime("%Y-%m-%d")

            weekly_pct: float | None = None
            prev_week_date: str | None = None
            if len(close) >= 6:
                prev_close = float(close.iloc[-6])
                prev_week_date = close.index[-6].strftime("%Y-%m-%d")
                if prev_close != 0:
                    weekly_pct = round(((latest_close / prev_close) - 1.0) * 100.0, 2)

            def calc_ma(window: int) -> tuple[float | None, float | None]:
                if len(close) < window:
                    return None, None
                ma_val = float(close.tail(window).mean())
                dist_pct = (
                    round(((latest_close / ma_val) - 1.0) * 100.0, 2)
                    if ma_val != 0
                    else None
                )
                return round(ma_val, 2), dist_pct

            ma20, dist20 = calc_ma(20)
            ma50, dist50 = calc_ma(50)
            ma200, dist200 = calc_ma(200)

            high_52w = round(float(close.max()), 2)
            low_52w = round(float(close.min()), 2)
            pct_from_52w_high = (
                round(((latest_close / high_52w) - 1.0) * 100.0, 2)
                if high_52w != 0
                else None
            )

            vol_ratio_20d: float | None = None
            try:
                volume = _extract_series(hist, "Volume").dropna()
                if len(volume) >= 20 and float(volume.tail(20).mean()) > 0:
                    vol_ratio_20d = round(
                        float(volume.iloc[-1]) / float(volume.tail(20).mean()), 2
                    )
            except Exception:
                vol_ratio_20d = None

            results[symbol] = {
                "symbol": symbol,
                "source": f"Yahoo Finance ({symbol})",
                "status": "ok",
                "latest_date": latest_date,
                "close": round(latest_close, 2),
                "weekly_change_pct": weekly_pct,
                "prev_week_date": prev_week_date,
                "ma20": ma20,
                "pct_vs_ma20": dist20,
                "ma50": ma50,
                "pct_vs_ma50": dist50,
                "ma200": ma200,
                "pct_vs_ma200": dist200,
                "high_52w": high_52w,
                "low_52w": low_52w,
                "pct_from_52w_high": pct_from_52w_high,
                "volume_vs_20d_avg": vol_ratio_20d,
            }
        except Exception as exc:
            results[symbol] = {
                "symbol": symbol,
                "source": f"Yahoo Finance ({symbol})",
                "status": "unavailable",
                "error": str(exc),
            }

    return results


# ---------------------------------------------------------------------------
# Metadata & Schema Prompt Helpers
# ---------------------------------------------------------------------------


def compute_report_metadata(report_date_str: str) -> dict[str, Any]:
    """Build report date labels, ISO week string, and next edition number."""
    dt = date.fromisoformat(report_date_str)
    week_start = dt - timedelta(days=6)
    iso_year, iso_week, _ = dt.isocalendar()

    week_label_en = (
        f"{iso_year} W{iso_week:02d} | "
        f"{week_start.strftime('%b %d')} – {dt.strftime('%b %d')}"
    )
    week_label_zh = (
        f"{iso_year} W{iso_week:02d}｜"
        f"{week_start.strftime('%m/%d')} – {dt.strftime('%m/%d')}"
    )

    next_start = dt + timedelta(days=1)
    next_end = dt + timedelta(days=7)
    next_week_en = f"{next_start.strftime('%b %d')} – {next_end.strftime('%b %d')}"
    next_week_zh = f"{next_start.strftime('%m/%d')} – {next_end.strftime('%m/%d')}"

    # Determine next Vol. number from existing index.json
    next_vol = 1
    prev_bubble_score: int | None = None
    if INDEX_PATH.exists():
        try:
            idx = json.loads(INDEX_PATH.read_text(encoding="utf-8"))
            vols: list[int] = []
            for r in idx.get("reports", []):
                m = re.search(r"Vol\.\s*(\d+)", str(r.get("edition", "")))
                if m:
                    vols.append(int(m.group(1)))
                if r.get("date") == report_date_str and m:
                    # Re-running on same date keeps its edition number
                    next_vol = int(m.group(1))
                    vols = []
                    break
            if vols:
                next_vol = max(vols) + 1
            for r in idx.get("reports", []):
                if r.get("date") != report_date_str and isinstance(r.get("bubbleScore"), int):
                    prev_bubble_score = r["bubbleScore"]
                    break
        except Exception:
            pass

    now_hkt = datetime.now(timezone(timedelta(hours=8)))
    generated_at = now_hkt.strftime("%Y-%m-%d %H:%M HKT")

    return {
        "reportDate": report_date_str,
        "edition": f"Vol. {next_vol}",
        "weekLabel": {"en": week_label_en, "zh": week_label_zh},
        "nextWeekRange": {"en": next_week_en, "zh": next_week_zh},
        "generatedAt": generated_at,
        "prevBubbleScore": prev_bubble_score,
    }


SCHEMA_SPEC = """
OUTPUT FORMAT REQUIREMENTS (CRITICAL):
1. Return ONLY a single valid JSON object. Do NOT wrap it in markdown code fences or add any prose before/after.
2. Every human-readable text field MUST be a bilingual object: {"en": "...", "zh": "..."} with natural institutional English ("en") and natural Traditional Chinese ("zh", 繁體中文).
3. Canonical tag values MUST be one of: "Fact", "Inference", "Scenario", "Action".
4. Preserve this EXACT JSON structure used by the dashboard frontend:

{
  "meta": {
    "id": "YYYY-MM-DD",
    "weekLabel": { "en": "YYYY WXX | Mon DD – Mon DD", "zh": "YYYY WXX｜MM/DD – MM/DD" },
    "reportDate": "YYYY-MM-DD",
    "edition": "Vol. XX",
    "title": { "en": "US Market & AI Cycle Report", "zh": "美股與 AI 投資週期週報" },
    "subtitle": { "en": "US Market & AI Investment Cycle Weekly Intelligence", "zh": "US Market & AI Investment Cycle Weekly Intelligence" },
    "generatedAt": "YYYY-MM-DD HH:MM HKT",
    "headline": { "en": "...", "zh": "..." }
  },
  "hero": {
    "marketRegime": {
      "code": "Risk On | Neutral | Late Cycle | Risk Off | Liquidity Stress",
      "label": { "en": "...", "zh": "..." },
      "stance": { "en": "...", "zh": "..." },
      "summary": { "en": "...", "zh": "..." }
    },
    "riskLight": {
      "level": "green | yellow | orange | red",
      "emoji": "🟢 | 🟡 | 🟠 | 🔴",
      "label": { "en": "...", "zh": "..." },
      "rationale": { "en": "... (if no clear systemic risk, explicitly include: 'No systemic signal currently warrants a major exposure reduction.' / '目前尚未出現需要大幅降低曝險的系統性訊號')", "zh": "..." }
    },
    "bubbleThermometer": {
      "score": 0-100 integer (MUST equal the exact sum of the 4 bucket scores),
      "deltaWoW": integer (change vs previous week's score if provided, else 0),
      "zoneLabel": { "en": "...", "zh": "..." },
      "comment": { "en": "...", "zh": "..." },
      "buckets": [
        {
          "id": "valuation-structure",
          "title": { "en": "1. Valuation & Market Structure", "zh": "1. 估值與市場結構" },
          "score": 0-25 integer,
          "max": 25,
          "deltaWoW": integer,
          "status": { "en": "...", "zh": "..." },
          "summary": { "en": "...", "zh": "..." }
        },
        {
          "id": "capex-monetization",
          "title": { "en": "2. AI CapEx & Real Monetization", "zh": "2. AI 資本支出與真實變現" },
          "score": 0-25 integer,
          "max": 25,
          "deltaWoW": integer,
          "status": { "en": "...", "zh": "..." },
          "summary": { "en": "...", "zh": "..." }
        },
        {
          "id": "credit-financing",
          "title": { "en": "3. Credit & Financing Vulnerability", "zh": "3. 信用與融資脆弱性" },
          "score": 0-25 integer,
          "max": 25,
          "deltaWoW": integer,
          "status": { "en": "...", "zh": "..." },
          "summary": { "en": "...", "zh": "..." }
        },
        {
          "id": "external-policy",
          "title": { "en": "4. External & Policy Risks", "zh": "4. 外部與政策風險" },
          "score": 0-25 integer,
          "max": 25,
          "deltaWoW": integer,
          "status": { "en": "...", "zh": "..." },
          "summary": { "en": "...", "zh": "..." }
        }
      ]
    },
    "top3Numbers": [
      {
        "label": { "en": "...", "zh": "..." },
        "value": "string or {en, zh}",
        "change": "string or {en, zh}",
        "benchmark": { "en": "...", "zh": "..." },
        "trigger": { "en": "...", "zh": "..." },
        "whyItMatters": { "en": "...", "zh": "..." }
      }
      // EXACTLY 3 items
    ],
    "executiveTriad": {
      "keyRisk": { "title": { "en": "...", "zh": "..." }, "detail": { "en": "...", "zh": "..." } },
      "keyTailwind": { "title": { "en": "...", "zh": "..." }, "detail": { "en": "...", "zh": "..." } },
      "keyVariable": { "title": { "en": "...", "zh": "..." }, "detail": { "en": "...", "zh": "..." } }
    }
  },
  "sections": [
    // EXACTLY 11 sections with numbers 1 through 11 matching Parts 1-11 of the research prompt:
    // 1: id "market-regime", category "market" (市場狀態 & 5大板塊強弱)
    // 2: id "macro", category "market" (總體經濟體檢)
    // 3: id "credit", category "market" (信用市場)
    // 4: id "breadth", category "market" (市場情緒與結構)
    // 5: id "ai-capex", category "ai" (AI 資本支出循環)
    // 6: id "supply-chain", category "ai" (AI 供應鏈)
    // 7: id "real-demand", category "ai" (AI 真實需求)
    // 8: id "unit-economics", category "ai" (AI 單位經濟)
    // 9: id "funding-ipo", category "ai" (AI 融資與 IPO)
    // 10: id "bubble-breakdown", category "flow" (AI 泡沫溫度計逐項說明與 1995-2002 類比)
    // 11: id "risk-light", category "flow" (風險燈號與多項訊號共振檢核)
    {
      "number": 1,
      "id": "market-regime",
      "category": "market",
      "title": { "en": "...", "zh": "..." },
      "subtitle": { "en": "Part 01 · ...", "zh": "..." },
      "statusTone": "positive | neutral | caution | negative",
      "statusLabel": { "en": "...", "zh": "..." },
      "kpis": [
        { "label": { "en": "...", "zh": "..." }, "value": "string or {en, zh}", "delta": "string or {en, zh}", "tone": "positive | neutral | caution | negative" }
      ],
      "items": [
        { "tag": "Fact | Inference | Scenario | Action", "text": { "en": "... (cite source & date for numbers)", "zh": "..." } }
      ]
    }
  ],
  "top5Events": {
    "number": 12,
    "id": "top-5-events",
    "title": { "en": "Top 5 Market-Moving Events", "zh": "本週真正重要的 5 件事" },
    "subtitle": { "en": "Part 12 · Key Weekly Catalysts & Implications", "zh": "Top 5 Market-Moving Events" },
    "events": [
      // EXACTLY 5 items, rank 1..5
      {
        "rank": 1,
        "date": "MM/DD",
        "title": { "en": "...", "zh": "..." },
        "impact": { "en": "...", "zh": "..." },
        "tag": "Fact | Inference | Scenario | Action",
        "summary": { "en": "... (include source, known facts, why market cares, affected assets)", "zh": "..." },
        "implication": { "en": "... (explicitly state whether it alters the prevailing trend)", "zh": "..." }
      }
    ]
  },
  "nextWeekScenarios": {
    "number": 13,
    "id": "scenarios",
    "title": { "en": "Next-Week 3-Scenario Matrix", "zh": "下週三種機率情境推演" },
    "subtitle": { "en": "Part 13 · Probability-Weighted Paths (...)", "zh": "Next-Week Scenario Matrix (...)" },
    "scenarios": [
      // EXACTLY 3 items:
      // A: Risk On Continuation (tone: "emerald")
      // B: High-Level Chop / Range-Bound (tone: "amber")
      // C: Risk Off (tone: "rose")
      // probabilities MUST be integers summing to EXACTLY 100
      {
        "name": { "en": "Scenario A · Risk On", "zh": "情境 A：Risk On 延續" },
        "label": { "en": "...", "zh": "..." },
        "probability": 30,
        "tone": "emerald | amber | rose",
        "trigger": { "en": "...", "zh": "..." },
        "marketImpact": { "en": "...", "zh": "..." },
        "aiImpact": { "en": "...", "zh": "..." },
        "action": { "en": "...", "zh": "..." }
      }
    ]
  },
  "top8Watchlist": {
    "number": 14,
    "id": "watchlist",
    "title": { "en": "Top 8 Next-Week Watchpoints & Playbook", "zh": "下週最重要的 8 個觀察點與操作框架" },
    "subtitle": { "en": "Part 14 · Ranked by Importance", "zh": "Top 8 Watchpoints & Tactical Playbook" },
    "tickers": [
      // EXACTLY 8 items ranked by importance (can be key tickers like NVDA/AVGO/SMH or macro/market watchpoints like US10Y/HY OAS/VIX)
      {
        "symbol": "SHORT_CODE (e.g. US10Y, NVDA, SMH, HY OAS)",
        "name": { "en": "...", "zh": "..." },
        "sector": { "en": "...", "zh": "..." },
        "role": { "en": "Rank #1 Watchpoint ...", "zh": "第 1 優先觀察 ..." },
        "priceRef": "Latest verified level or 'Unverifiable'",
        "keyLevel": { "en": "...", "zh": "..." },
        "catalyst": { "en": "...", "zh": "..." },
        "thesisTag": "Fact | Inference | Scenario | Action",
        "thesis": { "en": "...", "zh": "..." },
        "action": { "en": "...", "zh": "..." }
      }
    ]
  }
}
"""


# ---------------------------------------------------------------------------
# Validation Logic
# ---------------------------------------------------------------------------


def _is_bilingual(val: Any) -> bool:
    return (
        isinstance(val, dict)
        and isinstance(val.get("en"), str)
        and bool(val["en"].strip())
        and isinstance(val.get("zh"), str)
        and bool(val["zh"].strip())
    )


def _is_text_or_bilingual(val: Any) -> bool:
    if isinstance(val, str) and val.strip():
        return True
    return _is_bilingual(val)


def validate_report(report: Any) -> list[str]:
    """Validate report JSON against the dashboard's bilingual schema and math rules."""
    errors: list[str] = []
    if not isinstance(report, dict):
        return ["Root payload must be a JSON object."]

    # 1. meta
    meta = report.get("meta")
    if not isinstance(meta, dict):
        errors.append("Missing or invalid 'meta' object.")
    else:
        for key in ("id", "reportDate", "edition", "generatedAt"):
            if not isinstance(meta.get(key), str) or not meta[key].strip():
                errors.append(f"meta.{key} must be a non-empty string.")
        for key in ("weekLabel", "title", "subtitle", "headline"):
            if not _is_bilingual(meta.get(key)):
                errors.append(f"meta.{key} must be a bilingual {{en, zh}} object.")

    # 2. hero
    hero = report.get("hero")
    if not isinstance(hero, dict):
        errors.append("Missing or invalid 'hero' object.")
    else:
        mr = hero.get("marketRegime")
        if not isinstance(mr, dict):
            errors.append("Missing hero.marketRegime.")
        else:
            if mr.get("code") not in VALID_REGIMES:
                errors.append(
                    f"hero.marketRegime.code '{mr.get('code')}' must be one of {sorted(VALID_REGIMES)}."
                )
            for key in ("label", "stance", "summary"):
                if not _is_bilingual(mr.get(key)):
                    errors.append(f"hero.marketRegime.{key} must be bilingual {{en, zh}}.")

        rl = hero.get("riskLight")
        if not isinstance(rl, dict):
            errors.append("Missing hero.riskLight.")
        else:
            lvl = rl.get("level")
            if lvl not in VALID_RISK_LEVELS:
                errors.append(
                    f"hero.riskLight.level '{lvl}' must be one of {sorted(VALID_RISK_LEVELS)}."
                )
            elif rl.get("emoji") != VALID_RISK_LEVELS[lvl]:
                errors.append(
                    f"hero.riskLight.emoji '{rl.get('emoji')}' must match level '{lvl}' ({VALID_RISK_LEVELS[lvl]})."
                )
            for key in ("label", "rationale"):
                if not _is_bilingual(rl.get(key)):
                    errors.append(f"hero.riskLight.{key} must be bilingual {{en, zh}}.")

        bt = hero.get("bubbleThermometer")
        if not isinstance(bt, dict):
            errors.append("Missing hero.bubbleThermometer.")
        else:
            score = bt.get("score")
            if not isinstance(score, int) or not (0 <= score <= 100):
                errors.append("hero.bubbleThermometer.score must be an integer 0–100.")
            if not isinstance(bt.get("deltaWoW"), int):
                errors.append("hero.bubbleThermometer.deltaWoW must be an integer.")
            for key in ("zoneLabel", "comment"):
                if not _is_bilingual(bt.get(key)):
                    errors.append(f"hero.bubbleThermometer.{key} must be bilingual {{en, zh}}.")
            buckets = bt.get("buckets")
            if not isinstance(buckets, list) or len(buckets) != 4:
                errors.append("hero.bubbleThermometer.buckets must contain exactly 4 items.")
            else:
                bucket_sum = 0
                for idx, b in enumerate(buckets):
                    if not isinstance(b, dict):
                        errors.append(f"bubble bucket #{idx + 1} must be an object.")
                        continue
                    b_score = b.get("score")
                    b_max = b.get("max")
                    if not isinstance(b_score, int) or not (0 <= b_score <= 25):
                        errors.append(f"bucket[{idx}].score must be an integer 0–25.")
                    else:
                        bucket_sum += b_score
                    if b_max != 25:
                        errors.append(f"bucket[{idx}].max must be 25.")
                    if not isinstance(b.get("deltaWoW"), int):
                        errors.append(f"bucket[{idx}].deltaWoW must be an integer.")
                    for key in ("title", "status", "summary"):
                        if not _is_bilingual(b.get(key)):
                            errors.append(f"bucket[{idx}].{key} must be bilingual {{en, zh}}.")
                if isinstance(score, int) and bucket_sum != score:
                    errors.append(
                        f"Bubble bucket scores sum to {bucket_sum}, but bubbleThermometer.score is {score}."
                    )

        top3 = hero.get("top3Numbers")
        if not isinstance(top3, list) or len(top3) != 3:
            errors.append("hero.top3Numbers must contain exactly 3 items.")
        else:
            for idx, item in enumerate(top3):
                if not isinstance(item, dict):
                    errors.append(f"top3Numbers[{idx}] must be an object.")
                    continue
                for key in ("label", "benchmark", "trigger", "whyItMatters"):
                    if not _is_bilingual(item.get(key)):
                        errors.append(f"top3Numbers[{idx}].{key} must be bilingual {{en, zh}}.")
                for key in ("value", "change"):
                    if not _is_text_or_bilingual(item.get(key)):
                        errors.append(f"top3Numbers[{idx}].{key} must be a string or {{en, zh}}.")

        triad = hero.get("executiveTriad")
        if not isinstance(triad, dict):
            errors.append("Missing hero.executiveTriad.")
        else:
            for card in ("keyRisk", "keyTailwind", "keyVariable"):
                c = triad.get(card)
                if not isinstance(c, dict):
                    errors.append(f"Missing hero.executiveTriad.{card}.")
                else:
                    for key in ("title", "detail"):
                        if not _is_bilingual(c.get(key)):
                            errors.append(f"executiveTriad.{card}.{key} must be bilingual {{en, zh}}.")

    # 3. sections (Parts 1–11)
    sections = report.get("sections")
    if not isinstance(sections, list) or len(sections) != 11:
        errors.append(
            f"sections must contain exactly 11 items (Parts 1–11), got {len(sections) if isinstance(sections, list) else type(sections).__name__}."
        )
    else:
        for idx, sec in enumerate(sections):
            expected_num = idx + 1
            if not isinstance(sec, dict):
                errors.append(f"sections[{idx}] must be an object.")
                continue
            if sec.get("number") != expected_num:
                errors.append(f"sections[{idx}].number must be {expected_num}.")
            if not isinstance(sec.get("id"), str) or not sec["id"].strip():
                errors.append(f"sections[{idx}].id must be a non-empty string.")
            if sec.get("statusTone") not in VALID_TONES:
                errors.append(f"sections[{idx}].statusTone must be one of {sorted(VALID_TONES)}.")
            for key in ("title", "subtitle", "statusLabel"):
                if not _is_bilingual(sec.get(key)):
                    errors.append(f"sections[{idx}].{key} must be bilingual {{en, zh}}.")
            kpis = sec.get("kpis", [])
            if not isinstance(kpis, list):
                errors.append(f"sections[{idx}].kpis must be a list.")
            else:
                for k_idx, kpi in enumerate(kpis):
                    if not isinstance(kpi, dict) or not _is_bilingual(kpi.get("label")):
                        errors.append(f"sections[{idx}].kpis[{k_idx}].label must be bilingual {{en, zh}}.")
            items = sec.get("items")
            if not isinstance(items, list) or len(items) == 0:
                errors.append(f"sections[{idx}].items must be a non-empty list.")
            else:
                for i_idx, it in enumerate(items):
                    if not isinstance(it, dict):
                        errors.append(f"sections[{idx}].items[{i_idx}] must be an object.")
                        continue
                    if it.get("tag") not in VALID_TAGS:
                        errors.append(
                            f"sections[{idx}].items[{i_idx}].tag '{it.get('tag')}' must be one of {sorted(VALID_TAGS)}."
                        )
                    if not _is_bilingual(it.get("text")):
                        errors.append(f"sections[{idx}].items[{i_idx}].text must be bilingual {{en, zh}}.")

    # 4. top5Events (Part 12)
    top5 = report.get("top5Events")
    if not isinstance(top5, dict):
        errors.append("Missing top5Events (Part 12).")
    else:
        if top5.get("number") != 12:
            errors.append("top5Events.number must be 12.")
        for key in ("title", "subtitle"):
            if not _is_bilingual(top5.get(key)):
                errors.append(f"top5Events.{key} must be bilingual {{en, zh}}.")
        events = top5.get("events")
        if not isinstance(events, list) or len(events) != 5:
            errors.append("top5Events.events must contain exactly 5 items.")
        else:
            for idx, ev in enumerate(events):
                if not isinstance(ev, dict):
                    errors.append(f"top5Events.events[{idx}] must be an object.")
                    continue
                if ev.get("tag") not in VALID_TAGS:
                    errors.append(f"top5Events.events[{idx}].tag must be one of {sorted(VALID_TAGS)}.")
                for key in ("title", "impact", "summary", "implication"):
                    if not _is_bilingual(ev.get(key)):
                        errors.append(f"top5Events.events[{idx}].{key} must be bilingual {{en, zh}}.")

    # 5. nextWeekScenarios (Part 13)
    sc_sec = report.get("nextWeekScenarios")
    if not isinstance(sc_sec, dict):
        errors.append("Missing nextWeekScenarios (Part 13).")
    else:
        if sc_sec.get("number") != 13:
            errors.append("nextWeekScenarios.number must be 13.")
        for key in ("title", "subtitle"):
            if not _is_bilingual(sc_sec.get(key)):
                errors.append(f"nextWeekScenarios.{key} must be bilingual {{en, zh}}.")
        scenarios = sc_sec.get("scenarios")
        if not isinstance(scenarios, list) or len(scenarios) != 3:
            errors.append("nextWeekScenarios.scenarios must contain exactly 3 items.")
        else:
            prob_sum = 0
            for idx, sc in enumerate(scenarios):
                if not isinstance(sc, dict):
                    errors.append(f"scenarios[{idx}] must be an object.")
                    continue
                p = sc.get("probability")
                if not isinstance(p, int) or not (0 <= p <= 100):
                    errors.append(f"scenarios[{idx}].probability must be an integer 0–100.")
                else:
                    prob_sum += p
                if sc.get("tone") not in VALID_SCENARIO_TONES:
                    errors.append(
                        f"scenarios[{idx}].tone must be one of {sorted(VALID_SCENARIO_TONES)}."
                    )
                for key in ("name", "label", "trigger", "marketImpact", "aiImpact", "action"):
                    if not _is_bilingual(sc.get(key)):
                        errors.append(f"scenarios[{idx}].{key} must be bilingual {{en, zh}}.")
            if prob_sum != 100:
                errors.append(f"Scenario probabilities must sum to 100, got {prob_sum}.")

    # 6. top8Watchlist (Part 14)
    wl = report.get("top8Watchlist")
    if not isinstance(wl, dict):
        errors.append("Missing top8Watchlist (Part 14).")
    else:
        if wl.get("number") != 14:
            errors.append("top8Watchlist.number must be 14.")
        for key in ("title", "subtitle"):
            if not _is_bilingual(wl.get(key)):
                errors.append(f"top8Watchlist.{key} must be bilingual {{en, zh}}.")
        tickers = wl.get("tickers")
        if not isinstance(tickers, list) or len(tickers) != 8:
            errors.append("top8Watchlist.tickers must contain exactly 8 items.")
        else:
            for idx, t in enumerate(tickers):
                if not isinstance(t, dict):
                    errors.append(f"top8Watchlist.tickers[{idx}] must be an object.")
                    continue
                if not isinstance(t.get("symbol"), str) or not t["symbol"].strip():
                    errors.append(f"top8Watchlist.tickers[{idx}].symbol must be a non-empty string.")
                if t.get("thesisTag") not in VALID_TAGS:
                    errors.append(
                        f"top8Watchlist.tickers[{idx}].thesisTag must be one of {sorted(VALID_TAGS)}."
                    )
                for key in ("name", "sector", "role", "keyLevel", "catalyst", "thesis", "action"):
                    if not _is_bilingual(t.get(key)):
                        errors.append(f"top8Watchlist.tickers[{idx}].{key} must be bilingual {{en, zh}}.")

    return errors


# ---------------------------------------------------------------------------
# Gemini Generation with Google Search Grounding
# ---------------------------------------------------------------------------


def extract_json_object(raw_text: str) -> dict[str, Any]:
    """Strip optional markdown code fences and parse the outermost JSON object."""
    text = raw_text.strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*\})\s*```", text, flags=re.DOTALL)
    if fence_match:
        text = fence_match.group(1).strip()
    else:
        first = text.find("{")
        last = text.rfind("}")
        if first != -1 and last != -1 and last > first:
            text = text[first : last + 1]
    return json.loads(text)


def generate_report_with_gemini(
    api_key: str,
    model_name: str,
    market_payload: dict[str, Any],
    meta_hint: dict[str, Any],
    max_attempts: int = 2,
) -> dict[str, Any]:
    """Call Gemini with Google Search grounding and validate/repair JSON output."""
    from google import genai
    from google.genai import types

    client = genai.Client(api_key=api_key)

    base_prompt = (
        f"{RESEARCH_PROMPT}\n\n"
        f"---\n"
        f"【REPORT METADATA TO USE EXACTLY】\n"
        f"{json.dumps(meta_hint, ensure_ascii=False, indent=2)}\n\n"
        f"【LIVE VERIFIED MARKET DATA (FRED + YAHOO FINANCE)】\n"
        f"Use these exact numbers, dates, and sources as ground truth. "
        f"Use Google Search grounding to verify Fed policy, FOMC rate-cut pricing, DXY, "
        f"ISM Manufacturing/Services, CDX HY, Put/Call Ratio, market breadth, AI CapEx, "
        f"supply chain, real AI demand, unit economics, and private AI funding/IPO news "
        f"for the week ending {meta_hint['reportDate']}. "
        f"Never invent numbers; if any item cannot be verified via the provided data or "
        f"Google Search, explicitly write 'Currently unverifiable' / '目前無法驗證'.\n\n"
        f"{json.dumps(market_payload, ensure_ascii=False, indent=2)}\n\n"
        f"---\n"
        f"{SCHEMA_SPEC}"
    )

    prompt = base_prompt
    last_errors: list[str] = []

    for attempt in range(1, max_attempts + 1):
        print(f"[Gemini] Attempt {attempt}/{max_attempts} using model '{model_name}' with Google Search grounding...")
        response = client.models.generate_content(
            model=model_name,
            contents=prompt,
            config=types.GenerateContentConfig(
                tools=[types.Tool(google_search=types.GoogleSearch())],
                temperature=0.2,
            ),
        )

        raw_text = response.text or ""
        if not raw_text.strip():
            last_errors = ["Gemini returned an empty response."]
            continue

        try:
            report_json = extract_json_object(raw_text)
        except json.JSONDecodeError as exc:
            last_errors = [f"JSON parse error: {exc}"]
            prompt = (
                f"{base_prompt}\n\n"
                f"PREVIOUS ATTEMPT FAILED TO PARSE AS VALID JSON ({exc}). "
                f"Return ONLY a single strictly valid JSON object with no markdown fences or extra text."
            )
            continue

        # Normalize exact metadata fields that we control deterministically
        if isinstance(report_json.get("meta"), dict):
            report_json["meta"]["id"] = meta_hint["reportDate"]
            report_json["meta"]["reportDate"] = meta_hint["reportDate"]
            report_json["meta"]["edition"] = meta_hint["edition"]
            report_json["meta"]["generatedAt"] = meta_hint["generatedAt"]

        # Ensure emoji matches riskLight.level if valid
        rl = report_json.get("hero", {}).get("riskLight")
        if isinstance(rl, dict) and rl.get("level") in VALID_RISK_LEVELS:
            rl["emoji"] = VALID_RISK_LEVELS[rl["level"]]

        errors = validate_report(report_json)
        if not errors:
            return report_json

        last_errors = errors
        print(f"[Validator] Attempt {attempt} had {len(errors)} validation issue(s):")
        for e in errors[:10]:
            print(f"  - {e}")

        prompt = (
            f"The previous JSON output failed schema validation with these errors:\n"
            + "\n".join(f"- {e}" for e in errors)
            + "\n\nPlease fix ALL of these issues and return ONLY the corrected complete JSON object.\n\n"
            + f"Previous JSON:\n{json.dumps(report_json, ensure_ascii=False)}"
        )

    raise RuntimeError(
        "Failed to generate a valid report JSON after "
        f"{max_attempts} attempts. Last errors:\n" + "\n".join(f"- {e}" for e in last_errors)
    )


# ---------------------------------------------------------------------------
# Persistence & index.json Updater
# ---------------------------------------------------------------------------


def save_report_and_update_index(report: dict[str, Any]) -> None:
    """Write latest_report.json, archive YYYY-MM-DD.json, and update index.json."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)

    report_date = report["meta"]["reportDate"]
    archive_path = REPORTS_DIR / f"{report_date}.json"

    formatted_json = json.dumps(report, ensure_ascii=False, indent=2) + "\n"
    LATEST_REPORT_PATH.write_text(formatted_json, encoding="utf-8")
    archive_path.write_text(formatted_json, encoding="utf-8")

    # Load existing index.json if present
    existing_reports: list[dict[str, Any]] = []
    if INDEX_PATH.exists():
        try:
            idx_data = json.loads(INDEX_PATH.read_text(encoding="utf-8"))
            if isinstance(idx_data.get("reports"), list):
                existing_reports = idx_data["reports"]
        except Exception:
            existing_reports = []

    # Re-point any older entry that previously used /data/latest_report.json
    # to its dated archive copy, and drop dangling entries without a file on disk.
    cleaned: list[dict[str, Any]] = []
    for entry in existing_reports:
        entry_date = entry.get("date")
        if entry_date == report_date:
            continue
        if entry.get("file") == "/data/latest_report.json" and entry_date:
            candidate = REPORTS_DIR / f"{entry_date}.json"
            if candidate.exists():
                entry = {**entry, "file": f"/data/reports/{entry_date}.json"}
            else:
                continue
        else:
            file_rel = str(entry.get("file", "")).lstrip("/")
            if file_rel and not (REPO_ROOT / "public" / file_rel).exists():
                continue
        cleaned.append(entry)

    new_entry = {
        "date": report_date,
        "weekLabel": report["meta"]["weekLabel"],
        "edition": report["meta"]["edition"],
        "file": "/data/latest_report.json",
        "regime": report["hero"]["marketRegime"]["code"],
        "riskLight": report["hero"]["riskLight"]["level"],
        "bubbleScore": report["hero"]["bubbleThermometer"]["score"],
        "headline": report["meta"]["headline"],
    }

    all_entries = [new_entry, *cleaned]
    all_entries.sort(key=lambda r: str(r.get("date", "")), reverse=True)

    # Ensure the newest entry points to /data/latest_report.json
    newest_date = all_entries[0]["date"]
    for idx, entry in enumerate(all_entries):
        if idx == 0:
            entry["file"] = "/data/latest_report.json"
        elif entry.get("file") == "/data/latest_report.json" and entry.get("date"):
            entry["file"] = f"/data/reports/{entry['date']}.json"

    updated_index = {
        "latest": newest_date,
        "reports": all_entries,
    }
    INDEX_PATH.write_text(
        json.dumps(updated_index, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    print(f"[Saved] {LATEST_REPORT_PATH}")
    print(f"[Saved] {archive_path}")
    print(f"[Updated] {INDEX_PATH} (latest={newest_date}, total={len(all_entries)})")


# ---------------------------------------------------------------------------
# CLI Entrypoint
# ---------------------------------------------------------------------------


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Generate bilingual US Market & AI Cycle weekly report JSON."
    )
    parser.add_argument(
        "--date",
        default=date.today().isoformat(),
        help="Report date in YYYY-MM-DD format (default: today).",
    )
    parser.add_argument(
        "--model",
        default=None,
        help=f"Gemini model name (default: GEMINI_MODEL env var or {DEFAULT_GEMINI_MODEL}).",
    )
    parser.add_argument(
        "--fetch-only",
        action="store_true",
        help=(
            "Fetch live FRED (API or public CSV fallback) + yfinance data and save "
            "a snapshot to scripts/latest_market_data.json without calling Gemini."
        ),
    )
    parser.add_argument(
        "--validate",
        action="store_true",
        help=(
            "Validate public/data/latest_report.json, archive it to "
            "public/data/reports/YYYY-MM-DD.json, and update public/data/index.json."
        ),
    )
    parser.add_argument(
        "--dry-run-data",
        action="store_true",
        help="Fetch FRED + yfinance data and print JSON without calling Gemini or writing files.",
    )
    parser.add_argument(
        "--validate-only",
        metavar="JSON_PATH",
        help="Validate an existing report JSON file against the schema and exit without writing.",
    )
    return parser.parse_args()


def main() -> int:
    load_dotenv(REPO_ROOT / ".env")
    args = parse_args()

    if args.validate_only:
        target = Path(args.validate_only)
        data = json.loads(target.read_text(encoding="utf-8"))
        errors = validate_report(data)
        if errors:
            print(f"[INVALID] {target} has {len(errors)} error(s):")
            for err in errors:
                print(f"  - {err}")
            return 1
        print(f"[VALID] {target} passed all schema and math checks.")
        return 0

    if args.validate:
        if not LATEST_REPORT_PATH.exists():
            print(f"Error: {LATEST_REPORT_PATH} does not exist.", file=sys.stderr)
            return 1
        data = json.loads(LATEST_REPORT_PATH.read_text(encoding="utf-8"))
        errors = validate_report(data)
        if errors:
            print(f"[INVALID] {LATEST_REPORT_PATH} has {len(errors)} error(s):")
            for err in errors:
                print(f"  - {err}")
            return 1
        print(f"[VALID] {LATEST_REPORT_PATH} passed all schema and math checks.")
        save_report_and_update_index(data)
        return 0

    fred_api_key = os.getenv("FRED_API_KEY", "").strip() or None
    gemini_api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model_name = (
        args.model
        or os.getenv("GEMINI_MODEL", "").strip()
        or DEFAULT_GEMINI_MODEL
    )

    if not args.fetch_only and not args.dry_run_data and not gemini_api_key:
        print(
            "Error: GEMINI_API_KEY is not set. Add it to .env, or use --fetch-only / --validate.",
            file=sys.stderr,
        )
        return 1

    fred_mode_label = "FRED REST API" if fred_api_key else "FRED public CSV fallback (no API key)"
    print(f"[Step 1] Fetching {len(FRED_SERIES)} FRED series via {fred_mode_label}...")
    fred_data = fetch_all_fred_data(fred_api_key)

    print(f"[Step 2] Fetching {len(YFINANCE_TICKERS)} tickers via yfinance...")
    yf_data = fetch_yfinance_data(YFINANCE_TICKERS)

    market_payload = {
        "fetched_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "report_meta_hint": compute_report_metadata(args.date),
        "fred": fred_data,
        "yfinance": yf_data,
    }

    if args.fetch_only:
        MARKET_DATA_SNAPSHOT_PATH.parent.mkdir(parents=True, exist_ok=True)
        MARKET_DATA_SNAPSHOT_PATH.write_text(
            json.dumps(market_payload, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        fred_ok = sum(1 for k, v in fred_data.items() if v.get("status") == "ok")
        yf_ok = sum(1 for v in yf_data.values() if v.get("status") == "ok")
        print(
            f"[Saved] {MARKET_DATA_SNAPSHOT_PATH} "
            f"(FRED ok: {fred_ok}/{len(fred_data)}, yfinance ok: {yf_ok}/{len(yf_data)})"
        )
        return 0

    if args.dry_run_data:
        print(json.dumps(market_payload, ensure_ascii=False, indent=2))
        return 0

    meta_hint = market_payload["report_meta_hint"]

    print("[Step 3] Generating bilingual report via Gemini API...")
    report = generate_report_with_gemini(
        api_key=gemini_api_key,
        model_name=model_name,
        market_payload=market_payload,
        meta_hint=meta_hint,
    )

    print("[Step 4] Saving report files and updating index.json...")
    save_report_and_update_index(report)
    print("[Done] Weekly report generated and validated successfully.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
