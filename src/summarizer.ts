import Anthropic from '@anthropic-ai/sdk';
import type { Article } from './types.js';

const CONCURRENCY = 5; // 并发请求数

function buildPrompt(title: string, description: string): string {
  const desc = description.slice(0, 800); // 避免超长 description 浪费 token
  return `用一句话（不超过50字）总结以下文章的核心内容，直接输出中文总结，不要加任何前缀：\n\n标题：${title}\n\n摘要：${desc}`;
}

async function summarizeOne(
  client: Anthropic,
  article: Article
): Promise<string> {
  try {
    const response = await client.messages.create({
      model: 'claude-haiku-4-5',
      max_tokens: 128,
      messages: [{ role: 'user', content: buildPrompt(article.title, article.rawDescription) }],
    });
    const block = response.content.find((b) => b.type === 'text');
    return block?.type === 'text' ? block.text.trim() : article.summary;
  } catch {
    return article.summary; // fallback 到截断摘要
  }
}

// 并发限制执行
async function runConcurrent<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let index = 0;

  async function worker() {
    while (index < items.length) {
      const i = index++;
      results[i] = await fn(items[i]);
    }
  }

  await Promise.all(Array.from({ length: concurrency }, worker));
  return results;
}

export async function summarizeArticles(articles: Article[]): Promise<Article[]> {
  const apiKey = process.env['ANTHROPIC_API_KEY'];
  if (!apiKey) {
    console.warn('  ⚠ 未设置 ANTHROPIC_API_KEY，跳过 AI 摘要，使用截断摘要');
    return articles;
  }

  const client = new Anthropic({ apiKey });
  console.log(`  正在用 AI 生成 ${articles.length} 篇文章摘要（并发=${CONCURRENCY}）...`);

  const summaries = await runConcurrent(articles, CONCURRENCY, (a) =>
    summarizeOne(client, a)
  );

  return articles.map((article, i) => ({ ...article, summary: summaries[i] }));
}
