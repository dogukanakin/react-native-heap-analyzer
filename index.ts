/**
 * Heap Snapshot Analysis - Main Entry Point
 * Orchestrates the full analysis pipeline
 */

import * as fs from 'fs';
import * as path from 'path';
import { HeapSnapshotParser } from './heap-parser';
import { DominatorTreeCalculator } from './dominator';
import { ReportGenerator } from './report-generator';
import { MarkdownReportWriter } from './markdown-writer';
import { DEFAULT_CONFIG } from './types';

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.error('Usage: npm run analyze -- <heap-snapshot-file> [--quick|--full]');
    process.exit(1);
  }

  const snapshotFile = args[0];
  const scanMode = args[1] === '--full' ? 'full' : 'quick';

  // Validate file exists
  if (!fs.existsSync(snapshotFile)) {
    console.error(`Error: Snapshot file not found: ${snapshotFile}`);
    process.exit(1);
  }

  console.log(`📸 Analyzing heap snapshot: ${snapshotFile}`);
  console.log(`🔍 Scan mode: ${scanMode}`);
  console.log('');

  const config = {
    ...DEFAULT_CONFIG,
    quickScan: scanMode === 'quick',
  };

  try {
    // 1. Parse snapshot
    console.log('📖 Parsing heap snapshot...');
    const parser = new HeapSnapshotParser(config);
    const snapshotData = await parser.parseSnapshot(snapshotFile);

    console.log(
      `✓ Loaded ${snapshotData.nodeCount.toLocaleString()} nodes, ${snapshotData.edgeCount.toLocaleString()} edges`
    );

    // 2. Parse nodes and edges
    console.log('🔬 Processing nodes and edges...');
    const nodes = parser.parseNodes(snapshotData.data.nodes, snapshotData.data.strings);
    const edges: any[] = []; // Simplified for this version

    console.log(`✓ Found ${nodes.length} significant nodes (filtered for quick scan)`);

    // 3. Calculate retained sizes
    console.log('📏 Calculating retained sizes...');
    const calculator = new DominatorTreeCalculator(nodes, edges, 7);
    const retainedSizes = calculator.calculateRetainedSizes();

    const totalRetained = Array.from(retainedSizes.values()).reduce((a, b) => a + b, 0);
    console.log(`✓ Total retained size: ${(totalRetained / 1024 / 1024).toFixed(2)}MB`);

    // 4. Run detectors
    console.log('🔍 Detecting memory anomalies...');
    const reportGen = new ReportGenerator(
      nodes,
      edges,
      retainedSizes,
      config,
      path.basename(snapshotFile)
    );
    const report = reportGen.generate();

    const totalAnomalies =
      report.findings.critical.length +
      report.findings.high.length +
      report.findings.medium.length +
      report.findings.low.length;

    console.log(`✓ Detected ${totalAnomalies} potential issues`);
    if (report.findings.critical.length > 0) {
      console.log(`  🚨 ${report.findings.critical.length} critical`);
    }
    if (report.findings.high.length > 0) {
      console.log(`  🟠 ${report.findings.high.length} high`);
    }

    // 5. Generate markdown report
    console.log('📝 Generating markdown report...');
    const writer = new MarkdownReportWriter();
    const reportPath = path.join(
      path.dirname(snapshotFile),
      'snapshot.md'
    );
    writer.write(reportPath, report);

    // 6. Generate JSON report
    console.log('📋 Generating JSON report...');
    const jsonPath = path.join(
      path.dirname(snapshotFile),
      'analysis.json'
    );
    fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2), 'utf8');
    console.log(`✅ Report written to: ${jsonPath}`);

    // 7. Print summary
    console.log('');
    console.log('═══════════════════════════════════════════════════════');
    console.log('📊 ANALYSIS SUMMARY');
    console.log('═══════════════════════════════════════════════════════');
    console.log(report.summary);
    console.log('');
    console.log('🔴 Critical Issues:', report.findings.critical.length);
    console.log('🟠 High Priority:', report.findings.high.length);
    console.log('🟡 Medium Priority:', report.findings.medium.length);
    console.log('🔵 Low Priority:', report.findings.low.length);
    console.log('');
    console.log('📁 Reports generated:');
    console.log(`   - Markdown: ${reportPath}`);
    console.log(`   - JSON: ${jsonPath}`);
    console.log('═══════════════════════════════════════════════════════');
    console.log('');

    // Exit with status based on critical issues
    if (report.findings.critical.length > 0) {
      console.log('⚠️  Critical issues found! Please review and fix.');
      process.exit(1);
    }

    console.log('✅ Analysis complete!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error during analysis:', error);
    process.exit(1);
  }
}

main();
