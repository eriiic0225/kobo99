import { stringSimilarity } from 'string-similarity-js';

export const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export function isEnglishBook(originalTitle: string | null): boolean {
  return originalTitle != null && /[A-Za-z]/.test(originalTitle);
}

/**
 * 從姓名字串中提取英文部分
 * - "史戴凡諾斯（Stefanos Xenakis）" → "Stefanos Xenakis"
 * - "夏洛特 (Charlotte Fox Weber)" → "Charlotte Fox Weber"
 * - "John Steinbeck" → "John Steinbeck"（已是英文，直接回傳）
 * - "丹尼．沃謝" → null（無英文）
 */
export function extractEnglishName(name: string | null): string | null {
  if (!name) return null;

  // 優先從括號（半形或全形）中提取
  const parenMatch = name.match(/[（(]([^）)]+)/);
  if (parenMatch?.[1]) {
    const content = parenMatch[1].trim();
    // 只保留沒有 CJK 字元且含英文字母的內容
    if (/[A-Za-z]/.test(content) && !/[一-鿿぀-ゟ゠-ヿ]/.test(content)) {
      return content;
    }
  }

  // 無括號，整串都是英文
  if (/[A-Za-z]/.test(name) && !/[一-鿿぀-ゟ゠-ヿ]/.test(name)) {
    return name.trim();
  }

  return null;
}

export function isBookMatched(searchKey: string, resultTitle: string): boolean {
  const cleanKey = (searchKey.split(/[：:—\-]/)[0] ?? '').replace(/\s+/g, '').toLowerCase();
  const cleanResult = (resultTitle.split(/[：:—\-]/)[0] ?? '').replace(/\s+/g, '').toLowerCase();
  if (cleanResult.includes(cleanKey) || cleanKey.includes(cleanResult)) return true;
  return stringSimilarity(cleanKey, cleanResult) >= 0.7;
}

export function authorsMatch(a: string, b: string): boolean {
  const words = a.toLowerCase().split(/\s+/).filter(w => w.length > 2);
  const bLower = b.toLowerCase();
  return words.some(w => bLower.includes(w));
}

export interface Candidate {
  href: string;
  title: string;
}

/**
 * 拿目標書名去跟搜尋結果列表做相似度比對，挑出最完美的連結
 * @param targetTitle 原文書名
 * @param candidates 搜尋結果頁面抓到的 { title, href } 陣列
 * @param threshold 相似度門檻 (低於此分數代表完全不沾邊，不採用)
 */
export function findBestCandidate(targetTitle: string, candidates: Candidate[], threshold = 0.4): string | null {
  if (candidates.length === 0) return null;

  let bestHref: string | null = null;
  let bestScore = 0;

  for (const item of candidates) {
    const score = stringSimilarity(targetTitle, item.title);
    if (score > bestScore) {
      bestScore = score;
      bestHref = item.href;
    }
  }

  if (bestScore < threshold) {
    console.log(`⚠️ 相似度過低 (${bestScore.toFixed(2)})，判定無相符書籍`);
    return null;
  }

  return bestHref;
}

/**
 * Kobo blog 偶爾把日期寫成「日/月」（例：2026-W53 的 1/2 寫成 02/01）。
 * 書單固定是該 ISO 週的週四起算 7 天：原日期不在範圍內、對調後才在範圍內時，才對調。
 */
export function fixSwappedDate(date: string, year: number, week: number): string {
  const [a, b] = date.split('/');
  if (!a || !b) return date;

  // 1/4 必在 ISO 第 1 週，由此推出該週週四
  const jan4 = new Date(year, 0, 4);
  const thursday = 4 - ((jan4.getDay() + 6) % 7) + 3 + (week - 1) * 7;
  const saleDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(year, 0, thursday + i);
    return `${d.getMonth() + 1}/${d.getDate()}`;
  });

  const inWeek = (m: string, d: string) => saleDays.includes(`${Number(m)}/${Number(d)}`);
  return !inWeek(a, b) && inWeek(b, a) ? `${b}/${a}` : date;
}
