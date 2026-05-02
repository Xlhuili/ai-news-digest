import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cron from 'node-cron';
import type { FeedConfig } from './types.js';
import { fetchAllFeeds } from './fetcher.js';
import { parseXml } from './parser.js';
import { filterAndSort } from './filter.js';
import { renderMarkdown } from './renderer.js';
import { summarizeArticles } from './summarizer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = path.join(__dirname, '..', 'output');

const FEEDS: FeedConfig[] = [
  { name: 'TechCrunch AI', url: 'https://techcrunch.com/category/artificial-intelligence/feed/' },
  { name: 'The Verge AI',  url: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml' },
  { name: 'Hacker News',   url: 'https://hnrss.org/newest?q=AI&count=30' },
];

async function runDigest() {
  const startTime = new Date().toLocaleString('zh-CN');
  console.log(`\n[${startTime}] 开始生成 AI 日报...`);
  console.log('正在抓取 RSS 源...');

  const results = await fetchAllFeeds(FEEDS);

  const allArticles = [];
  for (const result of results) {
    if (result.error) {
      console.warn(`  ✗ ${result.config.name}: ${result.error}`);
      continue;
    }
    const articles = parseXml(result.xml, result.config.name);
    console.log(`  ✓ ${result.config.name}: 获取 ${articles.length} 篇`);
    allArticles.push(...articles);
  }

  const filtered = filterAndSort(allArticles);
  console.log(`\n过滤后（24h内）：${filtered.length} 篇`);

  if (filtered.length === 0) {
    console.log('没有符合条件的文章，跳过本次生成。');
    return;
  }

  console.log('\n正在生成 AI 摘要...');
  const summarized = await summarizeArticles(filtered);

  const filePath = await renderMarkdown(summarized, OUTPUT_DIR);
  console.log(`\n日报已生成：${filePath}`);
}

const isCronMode = process.argv.includes('--cron');

if (isCronMode) {
  // 每天 08:00 运行（cron 表达式：秒 分 时 日 月 周）
  const SCHEDULE = '0 8 * * *';
  console.log(`定时模式已启动，将在每天 08:00 自动生成日报`);
  console.log(`下次运行时间：${getNextRunTime(SCHEDULE)}`);

  cron.schedule(SCHEDULE, () => {
    runDigest().catch((e) => console.error('[cron] 运行出错:', e));
  }, { timezone: 'Asia/Shanghai' });
} else {
  runDigest().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

function getNextRunTime(schedule: string): string {
  // 简单推算：找下一个 08:00
  const now = new Date();
  const next = new Date(now);
  next.setHours(8, 0, 0, 0);
  if (next <= now) next.setDate(next.getDate() + 1);
  return next.toLocaleString('zh-CN');
}
