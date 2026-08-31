/**
 * In-memory LRU / TTL Cache for Gemini and Agent intermediate results.
 * Prevents redundant LLM calls for repetitive subtasks and identical goals.
 */

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

class AgentResultCache {
  private cache: Map<string, CacheEntry<any>> = new Map();
  private maxEntries: number = 200;
  private ttlMs: number = 1000 * 60 * 30; // 30 minutes TTL

  private generateKey(prefix: string, payload: any): string {
    const serialized = typeof payload === 'string' ? payload : JSON.stringify(payload);
    let hash = 0;
    for (let i = 0; i < serialized.length; i++) {
      hash = (hash << 5) - hash + serialized.charCodeAt(i);
      hash |= 0; // Convert to 32bit integer
    }
    return `${prefix}:${hash}`;
  }

  public get<T = any>(prefix: string, payload: any): T | null {
    const key = this.generateKey(prefix, payload);
    const entry = this.cache.get(key);
    if (!entry) return null;

    if (Date.now() - entry.timestamp > this.ttlMs) {
      this.cache.delete(key);
      return null;
    }
    return entry.data as T;
  }

  public set<T = any>(prefix: string, payload: any, data: T): void {
    if (this.cache.size >= this.maxEntries) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) this.cache.delete(firstKey);
    }
    const key = this.generateKey(prefix, payload);
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
    });
  }

  public clear(): void {
    this.cache.clear();
  }
}

export const agentCache = new AgentResultCache();
