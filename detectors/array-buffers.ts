/**
 * ArrayBuffer/TypedArray Detector
 * Identifies excessive native buffer allocations
 */

import { MemoryAnomaly } from '../types';
import { BaseDetector } from './base-detector';

export class ArrayBufferDetector extends BaseDetector {
  detect(): MemoryAnomaly[] {
    const anomalies: MemoryAnomaly[] = [];

    // Find all ArrayBuffer and TypedArray related nodes
    const bufferPatterns = [/ArrayBuffer/i, /Uint8Array|Float64Array|Float32Array|Int32Array/i, /JSArrayBufferData/i];

    const bufferNodes = this.nodes.filter((node) =>
      bufferPatterns.some((pattern) => pattern.test(node.name) || pattern.test(node.type))
    );

    let totalBufferSize = 0;
    for (const node of bufferNodes) {
      totalBufferSize += this.getRetainedSize(node.index);
    }

    if (totalBufferSize > this.config.minArrayBufferSize) {
      // >20MB
      anomalies.push(
        this.createAnomaly(
          'ExcessiveArrayBuffers',
          totalBufferSize > 50_000_000 ? 'critical' : 'high',
          bufferNodes[0]?.index ?? 0,
          `${bufferNodes.length} ArrayBuffer/TypedArray objects total ${(totalBufferSize / 1024 / 1024).toFixed(2)}MB. ` +
          `Likely from image processing, PDF parsing, or document metadata. ` +
          `Check if expo-image is caching aggressively or if PDF preview doesn't release buffers. ` +
          `Recommendation: Implement image cache size limits, ensure PDFs are properly disposed, ` +
          `and consider using Image.prefetch() selectively instead of globally.`
        )
      );
    }

    // Flag individual large buffers
    for (const node of bufferNodes) {
      const size = this.getRetainedSize(node.index);
      if (size > 10_000_000) {
        // >10MB single buffer
        anomalies.push(
          this.createAnomaly(
            'LargeIndividualBuffer',
            'high',
            node.index,
            `Single buffer "${node.name}" is ${(size / 1024 / 1024).toFixed(2)}MB. ` +
            `May indicate document preview or image still in memory after use.`
          )
        );
      }
    }

    return anomalies;
  }
}
