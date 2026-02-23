/**
 * Repeated Object Allocation Detector
 * Identifies patterns of excessive object creation (missing keys in lists, etc.)
 */

import { MemoryAnomaly } from '../types';
import { BaseDetector } from './base-detector';

export class RepeatedAllocationsDetector extends BaseDetector {
  detect(): MemoryAnomaly[] {
    const anomalies: MemoryAnomaly[] = [];

    // Group nodes by name to find suspicious patterns
    const nameGroups = new Map<string, any[]>();

    for (const node of this.nodes) {
      if (!nameGroups.has(node.name)) {
        nameGroups.set(node.name, []);
      }
      nameGroups.get(node.name)!.push(node);
    }

    // Look for excessive instances
    for (const [name, nodes] of nameGroups.entries()) {
      if (nodes.length > this.config.minRepeatedInstances) {
        // >1000 instances
        const totalSize = nodes.reduce((sum, n) => sum + this.getRetainedSize(n.index), 0);

        if (totalSize > 10_000_000) {
          // Only report if significant size
          anomalies.push(
            this.createAnomaly(
              'MassiveRepeatedAllocations',
              totalSize > 30_000_000 ? 'critical' : 'high',
              nodes[0].index,
              `${nodes.length} instances of "${name}" (${(totalSize / 1024 / 1024).toFixed(2)}MB total) ` +
              `suggests missing key prop in FlatList or repeated object creation. ` +
              `Recommendation: Ensure FlatList renderItem has key={item.id}, avoid creating closures per render, ` +
              `and check for setState inside render.`
            )
          );
        }
      }
    }

    return anomalies;
  }
}
