/**
 * Markdown Report Writer
 * Generates formatted markdown report from analysis results
 */

import * as fs from 'fs';
import { AnalysisReport } from './types';

export class MarkdownReportWriter {
  generateMarkdown(report: AnalysisReport): string {
    let md = `# Heap Snapshot Analysis Report\n\n`;
    md += `**Generated**: ${new Date(report.timestamp).toLocaleString()}\n`;
    md += `**Snapshot File**: ${report.heapFile}\n\n`;

    // Executive Summary
    md += `## 📊 Executive Summary\n\n`;
    md += `${report.summary}\n\n`;

    // Statistics
    md += this.generateStats(report);

    // Critical Findings
    if (report.findings.critical.length > 0) {
      md += this.generateCriticalFindings(report);
    }

    // Findings by Category
    md += this.generateFindingsByPattern(report);

    // Detailed Recommendations
    md += this.generateRecommendations(report);

    // How to Fix
    md += this.generateFixGuide(report);

    return md;
  }

  private generateStats(report: AnalysisReport): string {
    const { stats } = report;
    let md = `## 📈 Heap Statistics\n\n`;
    md += `| Metric | Value |\n`;
    md += `|--------|-------|\n`;
    md += `| Total Nodes | ${stats.nodeCount.toLocaleString()} |\n`;
    md += `| Total Edges | ${stats.edgeCount.toLocaleString()} |\n`;
    md += `| Heap Size | ${(stats.heapSize / 1024 / 1024).toFixed(2)} MB |\n`;
    const largestSizeMB = (stats.largestNodeRetainedSize ?? 0) / 1024 / 1024;
    md += `| Largest Retained Object | ${stats.largestNode?.name || 'N/A'} (${largestSizeMB.toFixed(2)} MB) |\n`;
    md += `| Total Anomalies Detected | ${
      report.findings.critical.length +
      report.findings.high.length +
      report.findings.medium.length +
      report.findings.low.length
    } |\n\n`;
    return md;
  }

  private generateCriticalFindings(report: AnalysisReport): string {
    let md = `## 🚨 Critical Issues (Must Fix)\n\n`;
    md += `${report.findings.critical.length} critical memory leaks detected that significantly impact performance:\n\n`;

    for (const anomaly of report.findings.critical) {
      md += `### ${anomaly.type}: ${anomaly.nodeInfo?.name}\n\n`;
      md += `- **Retained Size**: ${(anomaly.retainedSize / 1024 / 1024).toFixed(2)} MB\n`;
      md += `- **Issue**: ${anomaly.reason}\n\n`;
    }

    return md;
  }

  private generateFindingsByPattern(report: AnalysisReport): string {
    let md = `## 🔍 Findings by Pattern\n\n`;

    for (const [key, pattern] of Object.entries(report.patterns)) {
      if (!pattern) continue;

      const severity =
        pattern.anomalies.filter((a) => a.severity === 'critical').length > 0
          ? '🔴'
          : pattern.anomalies.filter((a) => a.severity === 'high').length > 0
          ? '🟠'
          : '🟡';

      md += `### ${severity} ${pattern.name}\n\n`;
      md += `**Description**: ${pattern.description}\n\n`;

      for (const anomaly of pattern.anomalies.slice(0, 3)) {
        // Limit to 3 per pattern
        const sizeMB = (anomaly.retainedSize / 1024 / 1024).toFixed(2);
        md += `- **${anomaly.nodeInfo?.name}** (${sizeMB}MB): ${anomaly.reason.substring(0, 120)}...\n`;
      }

      md += `\n**Recommendation**: ${pattern.recommendation}\n\n`;
    }

    return md;
  }

  private generateRecommendations(report: AnalysisReport): string {
    let md = `## 💡 Recommendations\n\n`;

    if (report.recommendations.immediate.length > 0) {
      md += `### 🔴 Immediate Actions\n`;
      for (const rec of report.recommendations.immediate) {
        md += `- ${rec}\n`;
      }
      md += `\n`;
    }

    if (report.recommendations.shortTerm.length > 0) {
      md += `### 🟠 Short-Term Fixes\n`;
      for (const rec of report.recommendations.shortTerm) {
        md += `- ${rec}\n`;
      }
      md += `\n`;
    }

    if (report.recommendations.architectural.length > 0) {
      md += `### 🟡 Architectural Improvements\n`;
      for (const rec of report.recommendations.architectural) {
        md += `- ${rec}\n`;
      }
      md += `\n`;
    }

    return md;
  }

  private generateFixGuide(report: AnalysisReport): string {
    let md = `## 🛠️ Step-by-Step Fix Guide\n\n`;

    // React Query fixes
    if (report.patterns.reactQuery) {
      md += `### Step 1: Fix React Query Cache Settings\n\n`;
      md += `**File**: \`/aposkal-react-native-expo/api/query-client.ts\`\n\n`;
      md += `\`\`\`typescript\n`;
      md += `// Reduce staleTime from 30s to 15s\n`;
      md += `const queryClient = new QueryClient({\n`;
      md += `  defaultOptions: {\n`;
      md += `    queries: {\n`;
      md += `      staleTime: 15_000, // Changed from 30_000\n`;
      md += `      gcTime: 1_000 * 60 * 5, // 5 min\n`;
      md += `      retry: 1,\n`;
      md += `    },\n`;
      md += `  },\n`;
      md += `});\n`;
      md += `\`\`\`\n\n`;
    }

    // FlatList fixes
    if (report.patterns.flatList) {
      md += `### Step 2: Clear Cache on Tab Change\n\n`;
      md += `**Files**: \`/app/(financial)/bank/index.tsx\`, \`/app/(documents)/inbox.tsx\`\n\n`;
      md += `\`\`\`typescript\n`;
      md += `import { useFocusEffect } from '@react-navigation/native';\n`;
      md += `import { useQueryClient } from '@tanstack/react-query';\n\n`;
      md += `export function BankScreen() {\n`;
      md += `  const queryClient = useQueryClient();\n\n`;
      md += `  useFocusEffect(() => {\n`;
      md += `    // Clear old pages when returning to this tab\n`;
      md += `    queryClient.invalidateQueries({ queryKey: ['bankAccounts'] });\n`;
      md += `  });\n\n`;
      md += `  // ... rest of component\n`;
      md += `}\n`;
      md += `\`\`\`\n\n`;
    }

    // AsyncStorage fixes
    if (report.patterns.asyncStorage) {
      md += `### Step 3: Optimize AsyncStorage Usage\n\n`;
      md += `**File**: \`/state/app-context.tsx\`\n\n`;
      md += `\`\`\`typescript\n`;
      md += `// Load only essential keys on app start\n`;
      md += `const ESSENTIAL_KEYS = ['auth_token', 'selected_company_id'];\n\n`;
      md += `// Dashboard stats should be fetched fresh, not persisted\n`;
      md += `const TRANSIENT_KEYS = ['dashboard_stats', 'monthly_income'];\n`;
      md += `\`\`\`\n\n`;
    }

    md += `### Additional Performance Tips\n\n`;
    md += `- Use React DevTools Profiler to identify render bottlenecks\n`;
    md += `- Enable Hermes strict mode in development\n`;
    md += `- Monitor memory usage with \`react-native log-ios\` or Android Studio\n`;
    md += `- Test on lower-end devices (simulate with throttling)\n\n`;

    return md;
  }

  write(reportPath: string, report: AnalysisReport): void {
    const markdown = this.generateMarkdown(report);
    fs.writeFileSync(reportPath, markdown, 'utf8');
    console.log(`✅ Report written to: ${reportPath}`);
  }
}
