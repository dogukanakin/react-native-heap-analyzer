/**
 * Event Listener Leak Detector
 * Identifies uncleaned event subscriptions and listeners
 */

import { MemoryAnomaly } from '../types';
import { BaseDetector } from './base-detector';

export class EventListenerDetector extends BaseDetector {
  detect(): MemoryAnomaly[] {
    const anomalies: MemoryAnomaly[] = [];

    // Find Subscription and EventEmitter related nodes
    const listenerPatterns = [
      /Subscription|subscription/i,
      /EventEmitter|EventListener/i,
      /closure.*subscribe/i,
      /AppState|Focus|Navigation/i,
    ];

    const allListeners = this.nodes.filter((node) =>
      listenerPatterns.some(
        (pattern) =>
          (typeof pattern === 'string' ? node.name.includes(pattern) : pattern.test(node.name)) ||
          node.type === 'closure'
      )
    );

    // Group by name to find duplicates
    const nameMap = new Map<string, any[]>();
    for (const node of allListeners) {
      if (!nameMap.has(node.name)) {
        nameMap.set(node.name, []);
      }
      nameMap.get(node.name)!.push(node);
    }

    // Flag excessive instances of same listener
    for (const [name, nodes] of nameMap.entries()) {
      if (nodes.length > 10) {
        const totalSize = nodes.reduce((sum, n) => sum + this.getRetainedSize(n.index), 0);

        anomalies.push(
          this.createAnomaly(
            'UncleanedEventListeners',
            totalSize > 10_000_000 ? 'high' : 'medium',
            nodes[0].index,
            `${nodes.length} instances of listener "${name}" (${(totalSize / 1024 / 1024).toFixed(2)}MB total) ` +
            `suggest useEffect cleanup function not properly called. ` +
            `Common issue: AppState.addEventListener or useFocusEffect without cleanup return. ` +
            `Recommendation: Check useEffect hooks for missing cleanup return statements and ensure subscriptions are unsubscribed.`
          )
        );
      }
    }

    return anomalies;
  }
}
