/**
 * Base Detector Class
 * Provides common functionality for all memory leak detectors
 */

import { ParsedNode, ParsedEdge, MemoryAnomaly, AnalysisConfig } from '../types';
import { DominatorTreeCalculator } from '../dominator';

export abstract class BaseDetector {
  protected nodes: ParsedNode[];
  protected edges: ParsedEdge[];
  protected retainedSizes: Map<number, number>;
  protected config: AnalysisConfig;
  protected calculator: DominatorTreeCalculator;

  constructor(
    nodes: ParsedNode[],
    edges: ParsedEdge[],
    retainedSizes: Map<number, number>,
    config: AnalysisConfig,
    calculator: DominatorTreeCalculator
  ) {
    this.nodes = nodes;
    this.edges = edges;
    this.retainedSizes = retainedSizes;
    this.config = config;
    this.calculator = calculator;
  }

  abstract detect(): MemoryAnomaly[];

  protected findNodeByName(pattern: string | RegExp): ParsedNode[] {
    return this.nodes.filter((node) => {
      if (typeof pattern === 'string') {
        return node.name.includes(pattern);
      }
      return pattern.test(node.name);
    });
  }

  protected findNodesByType(type: string): ParsedNode[] {
    return this.nodes.filter((node) => node.type === type);
  }

  protected getRetainedSize(nodeIndex: number): number {
    return this.retainedSizes.get(nodeIndex) ?? this.nodes[nodeIndex]?.selfSize ?? 0;
  }

  protected getOutgoingEdges(nodeIndex: number): ParsedEdge[] {
    return this.edges.filter((edge) => edge.toNodeIndex === nodeIndex);
  }

  protected createAnomaly(
    type: string,
    severity: 'critical' | 'high' | 'medium' | 'low',
    nodeIndex: number,
    reason: string
  ): MemoryAnomaly {
    const node = this.nodes[nodeIndex];
    return {
      type,
      severity,
      nodeIndex,
      nodeInfo: node || ({} as ParsedNode),
      retainedSize: this.getRetainedSize(nodeIndex),
      reason,
      chain: [],
    };
  }

  protected traceRetainmentChain(nodeIndex: number): any[] {
    const path = this.calculator.traceToRoot(nodeIndex, this.config.maxChainDepth);
    return path.map((idx) => ({
      nodeIndex: idx,
      nodeInfo: this.nodes[idx],
    }));
  }
}
