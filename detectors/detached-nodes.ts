/**
 * Detached DOM Node Detector
 * Identifies detached WebView or DOM elements not properly cleaned
 */

import { MemoryAnomaly } from '../types';
import { BaseDetector } from './base-detector';

export class DetachedNodeDetector extends BaseDetector {
  detect(): MemoryAnomaly[] {
    const anomalies: MemoryAnomaly[] = [];

    // Find detached nodes (isDetached = true)
    const detachedNodes = this.nodes.filter((node) => node.isDetached);

    for (const node of detachedNodes) {
      const retainedSize = this.getRetainedSize(node.index);

      if (retainedSize > 1_000_000) {
        // >1MB
        anomalies.push(
          this.createAnomaly(
            'DetachedWebViewElement',
            retainedSize > 5_000_000 ? 'critical' : 'high',
            node.index,
            `Detached DOM/WebView element "${node.name}" holds ${(retainedSize / 1024 / 1024).toFixed(2)}MB. ` +
            `Likely from PDF viewing in document-detail modal not properly cleaned on dismiss. ` +
            `Recommendation: Ensure document preview component clears WebView references on unmount. ` +
            `Check componentWillUnmount or useEffect cleanup in /app/(documents)/document-detail-modal.tsx`
          )
        );
      }
    }

    return anomalies;
  }
}
