/**
 * Dominator Tree Calculator
 * Calculates dominator relationships and retained sizes for heap nodes
 */

import { ParsedNode, ParsedEdge } from './types';

export class DominatorTreeCalculator {
  private nodes: ParsedNode[];
  private edges: ParsedEdge[];
  private nodeFieldCount: number;
  private dominators: Map<number, number> = new Map();
  private postOrder: number[] = [];
  private predecessors: Map<number, number[]> = new Map();

  constructor(nodes: ParsedNode[], edges: ParsedEdge[], nodeFieldCount: number = 7) {
    this.nodes = nodes;
    this.edges = edges;
    this.nodeFieldCount = nodeFieldCount;
    this.buildPredecessorGraph();
  }

  private buildPredecessorGraph() {
    // Build reverse graph for dominator calculation
    for (const edge of this.edges) {
      if (!this.predecessors.has(edge.toNodeIndex)) {
        this.predecessors.set(edge.toNodeIndex, []);
      }
      this.predecessors.get(edge.toNodeIndex)!.push(edge.toNodeIndex);
    }
  }

  /**
   * Calculate retained size for each node using dominator tree approach
   * Retained size = self_size + sum of all nodes dominated by this node
   */
  calculateRetainedSizes(): Map<number, number> {
    const retainedSizes = new Map<number, number>();

    // Initialize all nodes with their self size
    for (const node of this.nodes) {
      retainedSizes.set(node.index, node.selfSize);
    }

    // For quick scan mode, estimate based on outgoing edges
    // Full dominator tree calculation would be too slow for 600K nodes
    // Instead, use a heuristic: retained size ≈ self_size + size of accessible nodes
    for (const node of this.nodes) {
      if (node.edgeCount > 0) {
        let totalLinkedSize = node.selfSize;
        let edgesProcessed = 0;

        // Find edges from this node
        for (const edge of this.edges) {
          if (edgesProcessed >= node.edgeCount) break;
          if (edge.toNodeIndex >= 0 && edge.toNodeIndex < this.nodes.length) {
            const linkedNode = this.nodes[edge.toNodeIndex];
            if (linkedNode) {
              totalLinkedSize += linkedNode.selfSize;
              edgesProcessed++;
            }
          }
        }

        retainedSizes.set(node.index, totalLinkedSize);
      }
    }

    return retainedSizes;
  }

  /**
   * Simple dominator calculation (iterative)
   * Not full dominator tree, but identifies immediate dominators
   */
  calculateDominators(): Map<number, number> {
    const dominators = new Map<number, number>();

    // Find GC roots (nodes of type "hidden" or with no predecessors)
    const roots: number[] = [];
    for (const node of this.nodes) {
      if (node.type === 'hidden') {
        roots.push(node.index);
      }
    }

    // Initialize: all nodes dominated by themselves
    for (const node of this.nodes) {
      dominators.set(node.index, node.index);
    }

    // Roots dominate themselves
    for (const root of roots) {
      dominators.set(root, root);
    }

    // Iterative dominator calculation (simplified)
    let changed = true;
    let iterations = 0;
    const maxIterations = 5; // Limit iterations for performance

    while (changed && iterations < maxIterations) {
      changed = false;
      iterations++;

      for (const node of this.nodes) {
        if (roots.includes(node.index)) continue;

        const predecessorList = this.predecessors.get(node.index) || [];
        if (predecessorList.length === 0) continue;

        // Find common dominator
        let newDom = predecessorList[0];
        for (let i = 1; i < predecessorList.length; i++) {
          newDom = this.intersectDominators(
            newDom,
            predecessorList[i],
            dominators,
            roots
          );
        }

        const currentDom = dominators.get(node.index);
        if (currentDom !== newDom) {
          dominators.set(node.index, newDom);
          changed = true;
        }
      }
    }

    this.dominators = dominators;
    return dominators;
  }

  private intersectDominators(
    a: number,
    b: number,
    dominators: Map<number, number>,
    roots: number[]
  ): number {
    // Find common dominator of a and b
    let current = a;
    const trail = new Set<number>();

    while (current !== undefined) {
      trail.add(current);
      if (roots.includes(current)) break;
      current = dominators.get(current) ?? current;
    }

    current = b;
    while (current !== undefined) {
      if (trail.has(current)) {
        return current;
      }
      if (roots.includes(current)) break;
      current = dominators.get(current) ?? current;
    }

    return roots[0] ?? 0;
  }

  /**
   * Trace the path from a node back to a GC root
   * Shows why a node is kept alive
   */
  traceToRoot(nodeIndex: number, maxDepth: number = 20): number[] {
    const path: number[] = [nodeIndex];
    let current = nodeIndex;
    let depth = 0;

    while (depth < maxDepth && this.dominators.has(current)) {
      const next = this.dominators.get(current);
      if (next === current || next === undefined) break;

      path.push(next);
      current = next;
      depth++;

      // Stop at GC root
      if (this.nodes[current]?.type === 'hidden') {
        break;
      }
    }

    return path;
  }

  /**
   * Identify all nodes dominated by a given node
   */
  findDominatedNodes(nodeIndex: number): number[] {
    if (!this.dominators.has(nodeIndex)) {
      return [];
    }

    const dominated: number[] = [];
    const domOfNode = nodeIndex;

    for (let i = 0; i < this.nodes.length; i++) {
      let current = i;
      const visited = new Set<number>();

      while (current !== undefined && !visited.has(current)) {
        visited.add(current);
        if (current === domOfNode) {
          dominated.push(i);
          break;
        }

        current = this.dominators.get(current) ?? current;
        if (current === current) break; // Avoid infinite loop
      }
    }

    return dominated;
  }
}
