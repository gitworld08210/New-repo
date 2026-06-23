import { Injectable } from '@nestjs/common';

export type SearchType = 'users' | 'posts' | 'hashtags';

interface SearchResult {
  id: string;
  type: SearchType;
  title: string;
  subtitle?: string;
  score: number;
}

/**
 * Elasticsearch integration for fuzzy matching, autocomplete, and trending hashtags
 */
@Injectable()
export class SearchService {
  // In production, connect to Elasticsearch client
  private readonly indexedData: Map<string, { type: SearchType; content: string; metadata: any }> = new Map();

  /**
   * Search across users, posts, and hashtags
   */
  async search(query: string, type?: SearchType, limit: number = 20): Promise<{ data: SearchResult[]; total: number }> {
    const results: SearchResult[] = [];
    const normalizedQuery = query.toLowerCase();

    for (const [id, item] of this.indexedData.entries()) {
      if (type && item.type !== type) continue;

      // Fuzzy matching simulation
      if (item.content.toLowerCase().includes(normalizedQuery)) {
        results.push({
          id,
          type: item.type,
          title: item.metadata.title || item.content,
          subtitle: item.metadata.subtitle,
          score: this.calculateRelevance(normalizedQuery, item.content),
        });
      }
    }

    // Sort by relevance score
    results.sort((a, b) => b.score - a.score);
    const limited = results.slice(0, limit);

    return { data: limited, total: results.length };
  }

  /**
   * Autocomplete suggestions
   */
  async autocomplete(prefix: string, type?: SearchType, limit: number = 10): Promise<string[]> {
    const suggestions: { text: string; score: number }[] = [];
    const normalizedPrefix = prefix.toLowerCase();

    for (const item of this.indexedData.values()) {
      if (type && item.type !== type) continue;

      if (item.content.toLowerCase().startsWith(normalizedPrefix)) {
        suggestions.push({
          text: item.metadata.title || item.content,
          score: 1,
        });
      }
    }

    return suggestions.slice(0, limit).map((s) => s.text);
  }

  /**
   * Get trending hashtags
   */
  async getTrendingHashtags(limit: number = 20): Promise<Array<{ tag: string; count: number }>> {
    // In production: aggregate from Elasticsearch or Redis sorted set
    return [];
  }

  /**
   * Index a new document (called by Kafka consumer)
   */
  async indexDocument(id: string, type: SearchType, content: string, metadata: any): Promise<void> {
    this.indexedData.set(id, { type, content, metadata });
  }

  /**
   * Remove a document from the index
   */
  async removeDocument(id: string): Promise<void> {
    this.indexedData.delete(id);
  }

  private calculateRelevance(query: string, content: string): number {
    const normalized = content.toLowerCase();
    if (normalized === query) return 1.0;
    if (normalized.startsWith(query)) return 0.8;
    if (normalized.includes(query)) return 0.5;
    return 0.1;
  }
}
