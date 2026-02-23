/**
 * Report Generator
 * Aggregates all detector findings into a structured report
 */

import { MemoryAnomaly, AnalysisReport, SnapshotStats, AnalysisPattern, ParsedNode, ParsedEdge, AnalysisConfig } from './types';
import { ReactQueryDetector } from './detectors/react-query';
import { FlatListDetector } from './detectors/flatlist';
import { AsyncStorageDetector } from './detectors/async-storage';
import { EventListenerDetector } from './detectors/event-listeners';
import { DetachedNodeDetector } from './detectors/detached-nodes';
import { ArrayBufferDetector } from './detectors/array-buffers';
import { RetainmentChainDetector } from './detectors/chains';
import { RepeatedAllocationsDetector } from './detectors/repetitions';
import { DominatorTreeCalculator } from './dominator';

export class ReportGenerator {
  private nodes: ParsedNode[];
  private edges: ParsedEdge[];
  private retainedSizes: Map<number, number>;
  private config: AnalysisConfig;
  private heapFile: string;
  private calculator: DominatorTreeCalculator;

  constructor(
    nodes: ParsedNode[],
    edges: ParsedEdge[],
    retainedSizes: Map<number, number>,
    config: AnalysisConfig,
    heapFile: string
  ) {
    this.nodes = nodes;
    this.edges = edges;
    this.retainedSizes = retainedSizes;
    this.config = config;
    this.heapFile = heapFile;
    this.calculator = new DominatorTreeCalculator(nodes, edges, 7);
  }

  generate(): AnalysisReport {
    const detectors = [
      new ReactQueryDetector(this.nodes, this.edges, this.retainedSizes, this.config, this.calculator),
      new FlatListDetector(this.nodes, this.edges, this.retainedSizes, this.config, this.calculator),
      new AsyncStorageDetector(this.nodes, this.edges, this.retainedSizes, this.config, this.calculator),
      new EventListenerDetector(this.nodes, this.edges, this.retainedSizes, this.config, this.calculator),
      new DetachedNodeDetector(this.nodes, this.edges, this.retainedSizes, this.config, this.calculator),
      new ArrayBufferDetector(this.nodes, this.edges, this.retainedSizes, this.config, this.calculator),
      new RetainmentChainDetector(this.nodes, this.edges, this.retainedSizes, this.config, this.calculator),
      new RepeatedAllocationsDetector(this.nodes, this.edges, this.retainedSizes, this.config, this.calculator),
    ];

    // Collect all anomalies
    const allAnomalies: MemoryAnomaly[] = [];
    for (const detector of detectors) {
      allAnomalies.push(...detector.detect());
    }

    // Sort by severity and retained size
    allAnomalies.sort((a, b) => {
      const severityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
      const severityDiff = severityOrder[a.severity] - severityOrder[b.severity];
      if (severityDiff !== 0) return severityDiff;
      return b.retainedSize - a.retainedSize;
    });

    // Categorize by severity
    const findings = {
      critical: allAnomalies.filter((a) => a.severity === 'critical'),
      high: allAnomalies.filter((a) => a.severity === 'high'),
      medium: allAnomalies.filter((a) => a.severity === 'medium'),
      low: allAnomalies.filter((a) => a.severity === 'low'),
    };

    // Generate patterns
    const patterns = this.generatePatterns(findings);

    // Stats
    const stats = this.calculateStats();

    // Recommendations
    const recommendations = this.generateRecommendations(findings, patterns);

    // Summary
    const summary = this.generateSummary(findings, stats);

    return {
      timestamp: new Date().toISOString(),
      heapFile: this.heapFile,
      stats,
      findings,
      patterns,
      recommendations,
      summary,
    };
  }

  private calculateStats(): SnapshotStats {
    const totalRetainedSize = Array.from(this.retainedSizes.values()).reduce(
      (sum, size) => sum + size,
      0
    );

    let largestNode = this.nodes[0];
    for (const node of this.nodes) {
      if (this.retainedSizes.get(node.index)! > this.retainedSizes.get(largestNode.index)!) {
        largestNode = node;
      }
    }

    const largestNodeRetainedSize = largestNode
      ? this.retainedSizes.get(largestNode.index) ?? 0
      : 0;

    return {
      nodeCount: this.nodes.length,
      edgeCount: this.edges.length,
      stringCount: 0, // Would need original strings array
      heapSize: totalRetainedSize,
      largestNode,
      largestNodeRetainedSize,
      totalRetainedSize,
    };
  }

  private generatePatterns(findings: any): { [key: string]: AnalysisPattern } {
    const patterns: { [key: string]: AnalysisPattern } = {};

    const patternDefs = [
      {
        key: 'reactQuery',
        name: 'React Query Cache Issues',
        types: ['ReactQueryCacheExplosion', 'ReactQueryPaginationRetention'],
        recommendation:
          'Reduce React Query staleTime, implement cache invalidation on navigation, or use gcTime strategy',
      },
      {
        key: 'flatList',
        name: 'FlatList Pagination Leaks',
        types: ['FlatListPaginationRetention', 'FlatListItemAccumulation'],
        recommendation: 'Clear cache on tab change, add useFocusEffect for list reset, or ensure proper key props',
      },
      {
        key: 'asyncStorage',
        name: 'AsyncStorage Data Bloat',
        types: ['AsyncStorageDataBloat'],
        recommendation: 'Persist only essential keys, implement selective loading, clear cache on logout',
      },
      {
        key: 'eventListeners',
        name: 'Event Listener Leaks',
        types: ['UncleanedEventListeners'],
        recommendation: 'Add cleanup returns to useEffect hooks, properly unsubscribe from AppState listeners',
      },
      {
        key: 'detachedNodes',
        name: 'Detached DOM Elements',
        types: ['DetachedWebViewElement'],
        recommendation: 'Ensure WebView cleanup in componentWillUnmount, properly dispose PDF viewers',
      },
      {
        key: 'arrayBuffers',
        name: 'ArrayBuffer Accumulation',
        types: ['ExcessiveArrayBuffers', 'LargeIndividualBuffer'],
        recommendation:
          'Implement image cache limits, dispose PDFs properly, use Image.prefetch() selectively',
      },
      {
        key: 'retainmentChains',
        name: 'Closure Captures',
        types: ['LongRetainmentChain'],
        recommendation: 'Fix useCallback/useMemo dependency arrays, avoid form state closures',
      },
      {
        key: 'repeatedAllocations',
        name: 'Repeated Allocations',
        types: ['MassiveRepeatedAllocations'],
        recommendation: 'Add key props to FlatList items, avoid creating closures per render',
      },
    ];

    for (const pattern of patternDefs) {
      const anomalies = Object.values(findings)
        .flat()
        .filter((a: any) => pattern.types.includes(a.type));

      if (anomalies.length > 0) {
        patterns[pattern.key] = {
          name: pattern.name,
          description: `Found ${anomalies.length} issue(s) related to ${pattern.name.toLowerCase()}`,
          anomalies: anomalies as MemoryAnomaly[],
          recommendation: pattern.recommendation,
        };
      }
    }

    return patterns;
  }

  private generateRecommendations(findings: any, patterns: any): any {
    const immediate: string[] = [];
    const shortTerm: string[] = [];
    const architectural: string[] = [];

    if (findings.critical.length > 0) {
      immediate.push(
        `Fix ${findings.critical.length} critical memory leaks: ` +
          findings.critical.map((f: any) => f.reason.split(':')[0]).join(', ')
      );
    }

    if (patterns.reactQuery) {
      shortTerm.push(
        'Reduce React Query staleTime from 30s to 10-15s or implement route-aware cache invalidation'
      );
    }

    if (patterns.flatList) {
      shortTerm.push('Add useFocusEffect hook to FlatList screens to clear pagination on return');
    }

    if (patterns.asyncStorage) {
      shortTerm.push('Audit AsyncStorage keys - persist only auth state, load dashboard data fresh');
    }

    if (patterns.eventListeners) {
      immediate.push('Search codebase for AppState.addEventListener without cleanup return');
    }

    architectural.push('Implement React Query devtools to monitor cache sizes in development');
    architectural.push('Add memory profiling to CI/CD pipeline using Hermes Memory Profiler');
    architectural.push('Consider implementing React.memo for expensive list items');

    return {
      immediate: [...new Set(immediate)],
      shortTerm: [...new Set(shortTerm)],
      architectural: [...new Set(architectural)],
    };
  }

  private generateSummary(findings: any, stats: any): string {
    const criticalCount = findings.critical.length;
    const highCount = findings.high.length;
    const totalAnomalies = criticalCount + highCount + findings.medium.length + findings.low.length;

    const heapSizeMB = (stats.heapSize / 1024 / 1024).toFixed(2);
    const largestNodeSizeMB = (
      (this.retainedSizes.get(stats.largestNode?.index) || 0) /
      1024 /
      1024
    ).toFixed(2);

    let summary = `Heap snapshot analysis detected ${totalAnomalies} potential memory issues `;
    summary += `(${criticalCount} critical, ${highCount} high severity). `;
    summary += `Total heap: ${heapSizeMB}MB. `;
    summary += `Largest retained object: ${stats.largestNode?.name} (${largestNodeSizeMB}MB). `;
    summary += criticalCount > 0
      ? 'These must be fixed for optimal performance.'
      : 'Most issues are high-priority optimizations.';

    return summary;
  }
}
