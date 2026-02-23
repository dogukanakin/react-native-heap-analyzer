/**
 * Heap Snapshot Analysis Types
 * Defines interfaces for parsing and analyzing Chrome DevTools heap snapshots
 */

export interface HeapSnapshotMeta {
  node_fields: string[];
  node_types: [string[], string[]];
  edge_fields: string[];
  edge_types: [string[], string[]];
  trace_function_info_fields: string[];
  trace_node_fields: string[];
  sample_fields: string[];
  location_fields: string[];
}

export interface HeapSnapshotData {
  nodes: number[];
  edges: number[];
  strings: string[];
  trace_function_info: any[];
  trace_tree: any;
  samples: any[];
  locations: any[];
}

export interface ParsedNode {
  index: number;
  type: string;
  name: string;
  id: number;
  selfSize: number;
  edgeCount: number;
  traceNodeId: number;
  isDetached: boolean;
  retainedSize?: number;
  dominatorIndex?: number;
}

export interface ParsedEdge {
  type: string;
  label: string | number;
  toNodeIndex: number;
}

export interface NodeChain {
  nodeIndex: number;
  nodeInfo: ParsedNode;
  edgeLabel: string;
}

export interface MemoryAnomaly {
  type: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  nodeIndex: number;
  nodeInfo: ParsedNode;
  retainedSize: number;
  reason: string;
  chain?: NodeChain[];
}

export interface AnalysisPattern {
  name: string;
  description: string;
  anomalies: MemoryAnomaly[];
  recommendation: string;
}

export interface SnapshotStats {
  nodeCount: number;
  edgeCount: number;
  stringCount: number;
  heapSize: number;
  largestNode?: ParsedNode;
  largestNodeRetainedSize?: number;
  totalRetainedSize: number;
}

export interface AnalysisReport {
  timestamp: string;
  heapFile: string;
  stats: SnapshotStats;
  findings: {
    critical: MemoryAnomaly[];
    high: MemoryAnomaly[];
    medium: MemoryAnomaly[];
    low: MemoryAnomaly[];
  };
  patterns: {
    reactQuery?: AnalysisPattern;
    flatList?: AnalysisPattern;
    eventListeners?: AnalysisPattern;
    asyncStorage?: AnalysisPattern;
    detachedNodes?: AnalysisPattern;
    arrayBuffers?: AnalysisPattern;
    retainmentChains?: AnalysisPattern;
    repeatedAllocations?: AnalysisPattern;
  };
  recommendations: {
    immediate: string[];
    shortTerm: string[];
    architectural: string[];
  };
  summary: string;
}

export interface AnalysisConfig {
  quickScan: boolean;
  largeNodeThreshold: number; // Only analyze nodes > this size in quick scan
  chainLengthThreshold: number;
  maxChainDepth: number;
  minArrayBufferSize: number;
  minRepeatedInstances: number;
}

export const DEFAULT_CONFIG: AnalysisConfig = {
  quickScan: true,
  largeNodeThreshold: 1_000_000, // 1MB
  chainLengthThreshold: 15,
  maxChainDepth: 20,
  minArrayBufferSize: 20_000_000, // 20MB
  minRepeatedInstances: 1000,
};
