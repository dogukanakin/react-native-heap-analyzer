# React Native Heap Snapshot Analyzer

[![Node.js](https://img.shields.io/badge/node-%3E%3D18-brightgreen)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)](https://www.typescriptlang.org/)

CLI tool that analyzes Chrome DevTools heap snapshots from React Native (Hermes) applications to detect memory leaks, cache bloat, and performance bottlenecks.

## Purpose

This analyzer is designed for React Native apps—especially data-heavy applications like financial dashboards—with built-in detectors for common patterns:

- **React Query** cache accumulation and stale data retention
- **FlatList** pagination leaks and item accumulation
- **AsyncStorage** / AppContext data bloat
- **Event listener** leaks (AppState, subscriptions)
- **Detached DOM/WebView** nodes
- **ArrayBuffer/TypedArray** accumulation
- **Closure capture chains** (useCallback/useMemo issues)
- **Repeated allocations** (missing keys, per-render allocations)

## Features

- **8 specialized detectors** for React Native memory patterns
- **Severity levels**: Critical, High, Medium, Low
- **Dual output**: Markdown report (`snapshot.md`) and JSON (`analysis.json`)
- **Quick and full scan modes** for different analysis depths
- **Actionable recommendations** with code examples

## Requirements

- **Node.js** 18 or higher
- **TypeScript** (dev dependency)

## Installation

```bash
git clone <repository-url>
cd analyze
npm install
```

## Usage

```bash
# Quick scan (default) - filters nodes <100KB for faster analysis
npm run analyze -- path/to/snapshot.heapsnapshot --quick

# Full scan - analyzes all nodes (slower, more thorough)
npm run analyze -- path/to/snapshot.heapsnapshot --full
```

Or with `npx`:

```bash
npx ts-node index.ts path/to/snapshot.heapsnapshot [--quick|--full]
```

### Example

```bash
cd analyze
npm run analyze -- ../Heap-20260222T230513.heapsnapshot --quick
```

## Output

Reports are written next to the heap snapshot file:

| File | Description |
|------|-------------|
| `snapshot.md` | Human-readable report with executive summary, findings, and fix recommendations |
| `analysis.json` | Structured JSON for CI/CD, custom tooling, or further processing |

### Exit Codes

- `0` - Analysis completed successfully (no critical issues)
- `1` - Critical issues found or error occurred

## Capturing Heap Snapshots

### React Native (Hermes)

1. Run your app in development: `npx expo start` or `npx react-native run-ios`
2. Open Chrome and go to `chrome://inspect`
3. Find your app under **Remote Target** and click **inspect**
4. In DevTools: **Memory** tab → **Take heap snapshot**
5. Right-click the snapshot → **Save as...** → save as `.heapsnapshot`

### Alternative: Hermes Memory Profiler

If using Hermes, you can capture heap dumps via `hermes` CLI or React Native DevTools integration.

## Configuration

Adjust thresholds in `types.ts` (`DEFAULT_CONFIG`):

| Option | Default | Description |
|--------|---------|-------------|
| `quickScan` | `true` | Skip nodes <100KB in quick mode |
| `largeNodeThreshold` | 1MB | Minimum node size for quick scan consideration |
| `chainLengthThreshold` | 15 | Flag retainment chains longer than this |
| `maxChainDepth` | 20 | Max depth when tracing chains |
| `minArrayBufferSize` | 20MB | Total ArrayBuffer threshold to flag |
| `minRepeatedInstances` | 1000 | Min repeated object count to flag |

## Detectors

| Detector | What it finds | Thresholds |
|----------|---------------|------------|
| **React Query** | Query cache explosions, paginated data retention | Critical >50MB, High >5MB |
| **FlatList** | Paginated list data not cleared on navigation | Critical >30MB, High >10MB |
| **AsyncStorage** | Persistent state bloat | Critical >20MB, High >10MB |
| **Event Listeners** | Uncleaned subscriptions (>10 instances) | High >10MB total |
| **Detached Nodes** | WebView/DOM elements not disposed | Critical >5MB, High >1MB |
| **ArrayBuffers** | Excessive buffer allocations | Critical >50MB, High >20MB or >10MB individual |
| **Retainment Chains** | Closure captures (>15 nodes deep) | High >10MB, Medium >1MB |
| **Repeated Allocations** | >1000 instances of same object | Critical >30MB, High >10MB |

## Project Structure

```
analyze/
├── index.ts           # Main entry point
├── heap-parser.ts     # Chrome DevTools snapshot parser
├── dominator.ts       # Retained size calculator
├── report-generator.ts
├── markdown-writer.ts
├── types.ts           # Type definitions & config
└── detectors/         # Memory leak detectors
    ├── base-detector.ts
    ├── react-query.ts
    ├── flatlist.ts
    ├── async-storage.ts
    ├── event-listeners.ts
    ├── detached-nodes.ts
    ├── array-buffers.ts
    ├── chains.ts
    └── repetitions.ts
```

## License

MIT
