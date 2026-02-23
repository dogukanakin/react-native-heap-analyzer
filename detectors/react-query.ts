/**
 * React Query Cache Leak Detector
 * Identifies accumulated React Query cache data not being cleaned up
 */

import { MemoryAnomaly } from '../types';
import { BaseDetector } from './base-detector';

export class ReactQueryDetector extends BaseDetector {
  detect(): MemoryAnomaly[] {
    const anomalies: MemoryAnomaly[] = [];

    // Find QueryCache and related objects
    const queryCacheNodes = this.findNodeByName(/QueryCache|CacheEntry|queries/i);

    for (const node of queryCacheNodes) {
      const retainedSize = this.getRetainedSize(node.index);

      // Flag if single query cache > 5MB
      if (retainedSize > 5_000_000) {
        anomalies.push(
          this.createAnomaly(
            'ReactQueryCacheExplosion',
            retainedSize > 50_000_000 ? 'critical' : 'high',
            node.index,
            `React Query cache "${node.name}" holds ${(retainedSize / 1024 / 1024).toFixed(2)}MB. ` +
            `With staleTime: 30s in query-client.ts, rapid navigation accumulates stale data. ` +
            `Recommendation: Reduce staleTime, enable gcTime, or implement smart cache invalidation on route changes.`
          )
        );
      }
    }

    // Look for accumulated paginated query results
    const paginatedArrays = this.findNodeByName(/pages|items|data/i)
      .filter((n) => n.type === 'Array');

    for (const node of paginatedArrays) {
      const retainedSize = this.getRetainedSize(node.index);
      // If array's retained size >> self_size, parent is holding references
      if (retainedSize > node.selfSize * 15 && retainedSize > 10_000_000) {
        // Check if this looks like paginated data
        const namePattern = /\[(.*?)\]/;
        const match = node.name.match(namePattern);

        if (match) {
          anomalies.push(
            this.createAnomaly(
              'ReactQueryPaginationRetention',
              'high',
              node.index,
              `Paginated query result "${node.name}" retains ${(retainedSize / 1024 / 1024).toFixed(2)}MB ` +
              `across navigation. useDocuments and similar hooks accumulate pages. ` +
              `Recommendation: Clear React Query cache on tab change or use React Query's useIsFetching in navigation guard.`
            )
          );
          break; // Report once in this category
        }
      }
    }

    return anomalies;
  }
}
