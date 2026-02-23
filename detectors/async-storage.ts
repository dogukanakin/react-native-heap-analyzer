/**
 * AsyncStorage & AppContext Leak Detector
 * Identifies persistent state data taking up excessive memory
 */

import { MemoryAnomaly } from '../types';
import { BaseDetector } from './base-detector';

export class AsyncStorageDetector extends BaseDetector {
  detect(): MemoryAnomaly[] {
    const anomalies: MemoryAnomaly[] = [];

    // Find AsyncStorage and AppContext nodes
    const storageNodes = this.findNodeByName(/AsyncStorage|localStorage|persist|dashboard/i);
    const contextNodes = this.findNodeByName(/AppContext|ContextValue|ContextProvider/i);

    for (const node of [...storageNodes, ...contextNodes]) {
      const retainedSize = this.getRetainedSize(node.index);

      if (retainedSize > 10_000_000) {
        // >10MB
        anomalies.push(
          this.createAnomaly(
            'AsyncStorageDataBloat',
            retainedSize > 20_000_000 ? 'critical' : 'high',
            node.index,
            `"${node.name}" holds ${(retainedSize / 1024 / 1024).toFixed(2)}MB of persistent data. ` +
            `Dashboard stats, auth tokens, and company selections loaded on app start without trimming. ` +
            `Recommendation: Implement selective AsyncStorage loading, persist only essential keys, ` +
            `clear cache on logout, and use React Query for fresh data. ` +
            `File: /state/app-context.tsx, /storage/[...] modules`
          )
        );
      }
    }

    return anomalies;
  }
}
