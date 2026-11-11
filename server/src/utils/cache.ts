interface CacheEntry<T> {
  data: T;
  expiry: number;
  tag: string;
}

class FastMemoryCache {
  private cache = new Map<string, CacheEntry<any>>();

  constructor() {
    // Auto purge expired keys every 60 seconds
    const interval = setInterval(() => {
      const now = Date.now();
      for (const [key, entry] of this.cache.entries()) {
        if (entry.expiry <= now) {
          this.cache.delete(key);
        }
      }
    }, 60000);
    interval.unref();
  }

  get<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiry) {
      this.cache.delete(key);
      return null;
    }
    return entry.data as T;
  }

  set<T>(key: string, data: T, ttlSeconds: number, tag: string = 'default'): void {
    this.cache.set(key, {
      data,
      expiry: Date.now() + ttlSeconds * 1000,
      tag
    });
  }

  invalidateTag(tag: string): void {
    for (const [key, entry] of this.cache.entries()) {
      if (entry.tag === tag) {
        this.cache.delete(key);
      }
    }
  }

  clear(): void {
    this.cache.clear();
  }
}

export const memoryCache = new FastMemoryCache();
