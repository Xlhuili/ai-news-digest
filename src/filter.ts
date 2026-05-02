import type { Article } from './types.js';

const WINDOW_MS = 24 * 60 * 60 * 1000;

export function filterAndSort(articles: Article[]): Article[] {
  const cutoff = Date.now() - WINDOW_MS;

  const seen = new Set<string>();
  const deduped = articles.filter((a) => {
    const key = a.link.trim().replace(/\/$/, ''); // 去掉末尾斜杠再比较
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const duplicateCount = articles.length - deduped.length;
  if (duplicateCount > 0) {
    console.log(`  去重：移除 ${duplicateCount} 篇重复文章`);
  }

  return deduped
    .filter((a) => a.pubDate.getTime() >= cutoff)
    .sort((a, b) => b.pubDate.getTime() - a.pubDate.getTime());
}
