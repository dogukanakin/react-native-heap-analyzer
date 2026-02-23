/**
 * Heap Snapshot Parser
 * Parses Chrome DevTools heap snapshot
 */

import * as fs from 'fs';
import { HeapSnapshotMeta, HeapSnapshotData, ParsedNode, ParsedEdge, AnalysisConfig } from './types';

export class HeapSnapshotParser {
  private nodeTypeMap: Map<number, string> = new Map();
  private edgeTypeMap: Map<number, string> = new Map();
  private nodeFields: string[] = [];
  private edgeFields: string[] = [];
  private nodeFieldCount: number = 0;
  private edgeFieldCount: number = 0;
  private strings: string[] = [];
  private config: AnalysisConfig;

  constructor(config: AnalysisConfig) {
    this.config = config;
  }

  async parseSnapshot(filePath: string): Promise<{
    meta: HeapSnapshotMeta;
    data: HeapSnapshotData;
    nodeCount: number;
    edgeCount: number;
  }> {
    console.log(`Reading file: ${filePath}`);
    const fileContent = fs.readFileSync(filePath, 'utf8');

    console.log(`Parsing JSON...`);
    const fullSnapshot = JSON.parse(fileContent);

    const meta = fullSnapshot.snapshot.meta;
    this.initializeTypeMaps(meta);

    const data: HeapSnapshotData = {
      nodes: fullSnapshot.nodes,
      edges: fullSnapshot.edges,
      strings: fullSnapshot.strings,
      trace_function_info: fullSnapshot.trace_function_infos || [],
      trace_tree: fullSnapshot.trace_tree || {},
      samples: fullSnapshot.samples || [],
      locations: fullSnapshot.locations || [],
    };

    const nodeCount = fullSnapshot.nodes.length / meta.node_fields.length;
    const edgeCount = fullSnapshot.edges.length / meta.edge_fields.length;

    this.strings = fullSnapshot.strings;

    return {
      meta,
      data,
      nodeCount,
      edgeCount,
    };
  }

  private initializeTypeMaps(meta: HeapSnapshotMeta) {
    this.nodeFields = meta.node_fields;
    this.edgeFields = meta.edge_fields;
    this.nodeFieldCount = meta.node_fields.length;
    this.edgeFieldCount = meta.edge_fields.length;

    // Map node types
    const nodeTypes = meta.node_types[0];
    nodeTypes.forEach((type, idx) => {
      this.nodeTypeMap.set(idx, type);
    });

    // Map edge types
    const edgeTypes = meta.edge_types[0];
    edgeTypes.forEach((type, idx) => {
      this.edgeTypeMap.set(idx, type);
    });
  }

  parseNodes(
    nodeArray: number[],
    strings: string[],
    filter?: (node: ParsedNode) => boolean
  ): ParsedNode[] {
    const nodes: ParsedNode[] = [];
    const nodeFieldCount = this.nodeFieldCount;

    for (let i = 0; i < nodeArray.length; i += nodeFieldCount) {
      const typeIdx = nodeArray[i];
      const nameIdx = nodeArray[i + 1];
      const id = nodeArray[i + 2];
      const selfSize = nodeArray[i + 3];
      const edgeCount = nodeArray[i + 4];
      const traceNodeId = nodeArray[i + 5];
      const isDetached = (nodeArray[i + 6] ?? 0) !== 0;

      // Quick scan: only include large nodes
      if (this.config.quickScan && selfSize < 100_000) {
        // Skip small nodes in quick scan mode
        continue;
      }

      const parsedNode: ParsedNode = {
        index: nodes.length,
        type: this.nodeTypeMap.get(typeIdx) || 'Unknown',
        name: strings[nameIdx] || `Unknown_${nameIdx}`,
        id,
        selfSize,
        edgeCount,
        traceNodeId,
        isDetached,
      };

      if (!filter || filter(parsedNode)) {
        nodes.push(parsedNode);
      }
    }

    return nodes;
  }

  parseEdges(
    edgeArray: number[],
    strings: string[],
    nodeCount: number
  ): ParsedEdge[] {
    const edges: ParsedEdge[] = [];
    const edgeFieldCount = this.edgeFieldCount;

    // In quick scan, only parse edges from large nodes
    const edgeSampleRate = this.config.quickScan ? 0.1 : 1.0;
    const sampleThreshold = 1 / edgeSampleRate;

    for (let i = 0; i < edgeArray.length; i += edgeFieldCount) {
      if (this.config.quickScan && Math.random() > edgeSampleRate) {
        continue;
      }

      const typeIdx = edgeArray[i];
      const nameOrIndex = edgeArray[i + 1];
      const toNode = edgeArray[i + 2];

      const toNodeIndex = Math.floor(toNode / this.nodeFieldCount);

      const parsedEdge: ParsedEdge = {
        type: this.edgeTypeMap.get(typeIdx) || 'Unknown',
        label:
          typeof nameOrIndex === 'string'
            ? nameOrIndex
            : strings[nameOrIndex] || nameOrIndex,
        toNodeIndex,
      };

      edges.push(parsedEdge);
    }

    return edges;
  }
}

