export interface Article {
  title: string;
  link: string;
  pubDate: Date;
  source: string;
  rawDescription: string; // 原始 description 文本（去除 HTML）
  summary: string;        // 最终摘要：AI 生成或截断 fallback
}

export interface FeedConfig {
  name: string;
  url: string;
}
