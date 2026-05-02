import { XMLParser } from 'fast-xml-parser';
import type { Article } from './types.js';

const parser = new XMLParser({
  ignoreAttributes: false,
  isArray: (name) => ['item', 'entry'].includes(name),
});

// 去除 HTML 标签
function stripHtml(raw: string | undefined): string {
  if (!raw) return '';
  return String(raw).replace(/<[^>]+>/g, '').trim();
}

// 截断兜底摘要（AI 失败时使用）
function truncate(text: string, maxLen = 100): string {
  return text.length <= maxLen ? text : text.slice(0, maxLen) + '…';
}

function parseDate(raw: unknown): Date | null {
  if (!raw) return null;
  const d = new Date(String(raw));
  return isNaN(d.getTime()) ? null : d;
}

// RSS 2.0 格式（TechCrunch, Hacker News）
function parseRss2(channel: Record<string, unknown>, source: string): Article[] {
  const items = (channel['item'] as Record<string, unknown>[] | undefined) ?? [];
  const articles: Article[] = [];
  for (const item of items) {
    const pubDate = parseDate(item['pubDate']);
    if (!pubDate) continue;
    const rawDescription = stripHtml(item['description'] as string | undefined);
    articles.push({
      title: String(item['title'] ?? '').trim(),
      link: String(item['link'] ?? item['guid'] ?? '').trim(),
      pubDate,
      source,
      rawDescription,
      summary: truncate(rawDescription),
    });
  }
  return articles;
}

// Atom 格式（The Verge）
function parseAtom(feed: Record<string, unknown>, source: string): Article[] {
  const entries = (feed['entry'] as Record<string, unknown>[] | undefined) ?? [];
  const articles: Article[] = [];
  for (const entry of entries) {
    const pubDate = parseDate(entry['published'] ?? entry['updated']);
    if (!pubDate) continue;

    // Atom link 可能是对象或字符串
    const linkRaw = entry['link'];
    const link =
      typeof linkRaw === 'object' && linkRaw !== null
        ? String((linkRaw as Record<string, unknown>)['@_href'] ?? '')
        : String(linkRaw ?? '');

    const rawDescription = stripHtml(
      entry['summary'] as string | undefined ?? entry['content'] as string | undefined
    );
    articles.push({
      title: String(entry['title'] ?? '').trim(),
      link: link.trim(),
      pubDate,
      source,
      rawDescription,
      summary: truncate(rawDescription),
    });
  }
  return articles;
}

export function parseXml(xml: string, source: string): Article[] {
  try {
    const doc = parser.parse(xml) as Record<string, unknown>;
    if (doc['rss']) {
      const channel = ((doc['rss'] as Record<string, unknown>)['channel'] ?? {}) as Record<string, unknown>;
      return parseRss2(channel, source);
    }
    if (doc['feed']) {
      return parseAtom(doc['feed'] as Record<string, unknown>, source);
    }
    console.warn(`[parser] 未知格式: ${source}`);
    return [];
  } catch (e) {
    console.warn(`[parser] 解析失败 (${source}):`, e);
    return [];
  }
}
