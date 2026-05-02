import fs from 'node:fs/promises';
import path from 'node:path';
import type { Article } from './types.js';

function formatTime(date: Date): string {
  return date.toLocaleString('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  });
}

export async function renderMarkdown(articles: Article[], outputDir: string): Promise<string> {
  const today = new Date().toISOString().slice(0, 10);

  // 按来源分组
  const groups = new Map<string, Article[]>();
  for (const article of articles) {
    if (!groups.has(article.source)) groups.set(article.source, []);
    groups.get(article.source)!.push(article);
  }

  const sourceCount = groups.size;
  const lines: string[] = [
    `# AI 日报 - ${today}`,
    '',
    `> 共收录 **${articles.length}** 篇文章，来自 **${sourceCount}** 个源：${[...groups.keys()].join('、')}`,
    `> 时间范围：过去 24 小时`,
    '',
    '---',
  ];

  for (const [source, items] of groups) {
    lines.push('', `## ${source}`, '');
    for (const item of items) {
      lines.push(`### [${item.title}](${item.link})`);
      if (item.summary) {
        lines.push('', `> ${item.summary}`, '');
      }
      lines.push(`*${formatTime(item.pubDate)}*`, '');
    }
    lines.push('---');
  }

  const content = lines.join('\n');
  await fs.mkdir(outputDir, { recursive: true });
  const filePath = path.join(outputDir, `${today}.md`);
  await fs.writeFile(filePath, content, 'utf-8');
  return filePath;
}
