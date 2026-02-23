/**
 * Long Retainment Chain Detector
 * Identifies closure captures and circular references via long chains
 */

import { MemoryAnomaly } from '../types';
import { BaseDetector } from './base-detector';

export class RetainmentChainDetector extends BaseDetector {
  detect(): MemoryAnomaly[] {
    const anomalies: MemoryAnomaly[] = [];

    // Find nodes >1MB and trace their paths
    const largeNodes = this.nodes.filter(
      (node) => this.getRetainedSize(node.index) > 1_000_000
    );

    for (const node of largeNodes) {
      const chain = this.traceRetainmentChain(node.index);

      if (chain.length > this.config.chainLengthThreshold) {
        anomalies.push(
          this.createAnomaly(
            'LongRetainmentChain',
            this.getRetainedSize(node.index) > 10_000_000 ? 'high' : 'medium',
            node.index,
            `${chain.length}-node retainment chain indicates closure capture or circular references. ` +
            `${node.name} is kept alive through: ${chain
              .slice(0, 5)
              .map((c: any) => c.nodeInfo?.name || 'unknown')
              .join(' → ')}... ` +
            `Likely cause: useCallback/useMemo with missing dependencies or form state closure. ` +
            `Recommendation: Check useCallback/useMemo dependency arrays in form components.`
          )
        );
      }
    }

    return anomalies;
  }
}
