/**
 * 知识库数据访问层：数据存于 data/knowledge.json（逻辑与数据分离），
 * 这里只做类型定义与派生计算。接入真实后端后，把下面的 JSON import 换成 API 请求即可。
 */
import data from "@/data/knowledge.json";

export type KnowledgeModule = string;

export interface KnowledgeEntry {
  id: string;
  module: KnowledgeModule;
  title: string;
  summary: string;
  tags: string[];
  date: string;
}

export const KNOWLEDGE_MODULES: KnowledgeModule[] = data.modules;

export const KNOWLEDGE_ENTRIES: KnowledgeEntry[] = data.entries;

/** 全部标签（去重，按出现频率排序） */
export const ALL_TAGS: string[] = (() => {
  const count = new Map<string, number>();
  for (const e of KNOWLEDGE_ENTRIES) {
    for (const t of e.tags) count.set(t, (count.get(t) ?? 0) + 1);
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
})();
