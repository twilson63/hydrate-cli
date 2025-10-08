# Phase 2: Real-time Monitoring & Analysis Tools

This document describes the enhanced monitoring and analysis tools implemented in Phase 2 of the AO Hydrate Tokens CLI real-time at-slot logging system.

## Overview

Phase 2 introduces three powerful command-line tools for real-time monitoring, comprehensive analysis, and interactive visualization of slot-level logging data:

1. **Live Tail** - Real-time log monitoring with advanced filtering
2. **Log Analyzer** - Comprehensive log analysis and reporting
3. **Dashboard** - Interactive real-time dashboard with visualizations

## Installation

The Phase 2 tools are included in the main hydrate-tokens CLI. Ensure you have the latest version installed:

```bash
npm install -g hydrate-tokens-cli
```

## Tools Overview

### 1. Live Tail (`hydrate-tokens tail`)

Real-time log monitoring with advanced filtering, search capabilities, and multiple output formats.

#### Features
- **Real-time file watching** using chokidar
- **Advanced filtering** by process ID, slot range, error types, log level, and search terms
- **Multiple output formats**: simple, detailed, JSON
- **Statistics and summary information**
- **Export capabilities** (JSON, CSV)

#### Usage Examples

```bash
# Basic live tail
hydrate-tokens tail --dir ./logs

# Filter by process and error level
hydrate-tokens tail --dir ./logs --process "process123" --level error

# Search for specific patterns
hydrate-tokens tail --file app.log --search "slot_error" --format detailed

# Filter by slot range with JSON output
hydrate-tokens tail --dir ./logs --slot-range 100-200 --format json

# Export filtered data
hydrate-tokens tail --dir ./logs --level error --export json --output errors.json
```

#### Options
- `-f, --file <file>` - Specific log file to tail
- `-d, --dir <directory>` - Log directory to watch (default: ./logs)
- `-F, --format <format>` - Output format: simple, detailed, json (default: simple)
- `-n, --lines <number>` - Number of lines to show initially (default: 100)
- `-r, --refresh <ms>` - Refresh interval in milliseconds (default: 1000)
- `--no-colors` - Disable colored output
- `--no-stats` - Hide statistics
- `-l, --level <level>` - Filter by log level (error, warn, info, debug)
- `-p, --process <id>` - Filter by process ID
- `-s, --slot-range <min-max>` - Filter by slot range (e.g., 100-200)
- `-t, --search <term>` - Search term for filtering
- `--export <format>` - Export data (json, csv)
- `-o, --output <file>` - Output file for export

### 2. Log Analyzer (`hydrate-tokens analyze`)

Comprehensive log analysis with pattern detection, performance metrics, and detailed reporting.

#### Features
- **Log aggregation and statistical analysis**
- **Error pattern detection and reporting**
- **Performance metrics calculation** (response times, success rates, throughput)
- **Multiple export formats** (JSON, CSV, summary reports)
- **Time-based filtering and analysis**
- **Process-specific analysis**

#### Usage Examples

```bash
# Basic analysis with summary output
hydrate-tokens analyze --dir ./logs

# Analyze specific files with detailed metrics
hydrate-tokens analyze --files app.log,error.log --output json

# Filter by process and time range
hydrate-tokens analyze --dir ./logs --processes "proc1,proc2" \
  --time-range 2024-01-01T00:00:00,2024-01-02T00:00:00

# Generate comprehensive report
hydrate-tokens analyze --dir ./logs --report analysis.txt --patterns --performance

# Analyze specific slot range
hydrate-tokens analyze --dir ./logs --slot-range 1000-2000 --output csv
```

#### Options
- `-f, --files <files>` - Comma-separated list of log files
- `-d, --dir <directory>` - Log directory to analyze (default: ./logs)
- `-o, --output <format>` - Output format: json, csv, summary (default: summary)
- `-r, --report <file>` - Save report to file
- `-p, --processes <ids>` - Filter by process IDs (comma-separated)
- `-s, --slot-range <min-max>` - Filter by slot range
- `-t, --time-range <start,end>` - Filter by time range (ISO format)
- `-e, --error-types <types>` - Filter by error types (comma-separated)
- `--include-metrics` - Include detailed performance metrics (default: true)
- `--patterns` - Enable pattern detection (default: true)
- `--performance` - Enable performance analysis (default: true)

### 3. Dashboard (`hydrate-tokens dashboard`)

Interactive real-time dashboard with live visualizations and monitoring capabilities.

#### Features
- **Text-based real-time dashboard** using blessed library
- **Live progress tracking** with rate and ETA calculations
- **Error statistics and trends**
- **Interactive controls** for filtering and navigation
- **Multiple view modes** (Overview, Processes, Errors, Performance)
- **Keyboard shortcuts** for navigation

#### Usage Examples

```bash
# Start dashboard with default logs directory
hydrate-tokens dashboard

# Monitor specific log file
hydrate-tokens dashboard --file app.log

# Custom refresh interval
hydrate-tokens dashboard --dir ./logs --refresh 500

# Minimal dashboard (hide some components)
hydrate-tokens dashboard --dir ./logs --no-progress --no-errors
```

#### Options
- `-f, --file <file>` - Specific log file to monitor
- `-d, --dir <directory>` - Log directory to monitor (default: ./logs)
- `-r, --refresh <ms>` - Refresh interval in milliseconds (default: 1000)
- `--no-progress` - Hide progress indicators
- `--no-errors` - Hide error statistics
- `--no-performance` - Hide performance metrics

#### Keyboard Shortcuts
- `q` - Quit dashboard
- `1-4` - Switch between views (Overview, Processes, Errors, Performance)
- `r` - Refresh display
- `Tab` - Focus process table
- `Ctrl+C` - Force quit

### 4. Export Tool (`hydrate-tokens export`)

Utility for exporting log data to various formats with filtering capabilities.

#### Usage Examples

```bash
# Export all logs to JSON
hydrate-tokens export --dir ./logs --output data.json

# Export to CSV with filtering
hydrate-tokens export --dir ./logs --output data.csv --format csv \
  --processes "proc1,proc2" --slot-range 100-200

# Export specific time range
hydrate-tokens export --files *.log --output export.json \
  --time-range 2024-01-01T00:00:00,2024-01-02T00:00:00
```

## Architecture

### Component Structure
```
src/cli/
├── liveTail.js      # Real-time log monitoring
├── logAnalyzer.js   # Comprehensive log analysis
├── dashboard.js     # Interactive dashboard
└── enhancedCLI.js   # Main CLI interface
```

### Key Dependencies
- **chokidar** - File system watching for live tail
- **blessed/blessed-contrib** - Terminal UI for dashboard
- **csv-parser/json2csv** - Data format conversion
- **commander** - CLI framework (existing)

### Integration with Phase 1

The Phase 2 tools seamlessly integrate with the slot logging infrastructure from Phase 1:

- **Live Tail** reads from the same JSON log files created by `SlotLogger`
- **Log Analyzer** processes structured log entries with slot-level metadata
- **Dashboard** displays real-time metrics from ongoing hydration processes

## Performance Considerations

### Memory Management
- Log buffer size limits (10,000 entries max in Live Tail)
- Automatic cleanup of old timeline data
- Efficient data structures for real-time processing

### File Watching
- Uses chokidar with optimized settings for large log files
- Handles log rotation and file creation/deletion gracefully
- Implements backpressure for high-frequency updates

### CPU Usage
- Configurable refresh intervals to balance responsiveness vs. CPU usage
- Efficient filtering algorithms for large datasets
- Batch processing for analysis operations

## Error Handling

### Robust Error Recovery
- Graceful handling of corrupted log files
- Continued operation when individual files are inaccessible
- Comprehensive error logging with context

### Validation
- Input validation for all command options
- File existence checks before processing
- Time range validation for temporal filters

## Testing

Comprehensive unit tests are provided for all components:

```bash
# Run all tests
npm test

# Run specific test suites
npm test -- tests/liveTail.test.js
npm test -- tests/logAnalyzer.test.js
npm test -- tests/dashboard.test.js
npm test -- tests/enhancedCLI.test.js

# Run with coverage
npm run test:coverage
```

## Examples and Use Cases

### Monitoring Active Hydration
```bash
# Monitor ongoing hydration with real-time dashboard
hydrate-tokens dashboard --dir ./logs

# Watch for errors in real-time
hydrate-tokens tail --dir ./logs --level error --format detailed

# Track specific process performance
hydrate-tokens tail --dir ./logs --process "target-process" --show-stats
```

### Post-Hydration Analysis
```bash
# Generate comprehensive analysis report
hydrate-tokens analyze --dir ./logs --report hydration-analysis.txt

# Analyze error patterns across all processes
hydrate-tokens analyze --dir ./logs --patterns --output json

# Export performance data for external analysis
hydrate-tokens export --dir ./logs --output performance.csv --format csv
```

### Troubleshooting
```bash
# Find all network-related errors
hydrate-tokens analyze --dir ./logs --error-types NetworkError --output summary

# Search for specific error messages
hydrate-tokens tail --dir ./logs --search "timeout" --format detailed

# Analyze performance during specific time window
hydrate-tokens analyze --dir ./logs \
  --time-range 2024-01-01T14:00:00,2024-01-01T16:00:00 \
  --performance --report troubleshooting.txt
```

## Future Enhancements

### Planned Features
- **Web-based dashboard** alternative to terminal UI
- **Alert system** for error thresholds
- **Historical trend analysis** across multiple hydration sessions
- **Integration with external monitoring systems** (Prometheus, Grafana)
- **Machine learning** for anomaly detection

### Performance Optimizations
- **Database backend** for large-scale log storage
- **Parallel processing** for analysis operations
- **Caching mechanisms** for frequently accessed data
- **Compression** for long-term log storage

## Support and Troubleshooting

### Common Issues
1. **Dashboard display issues** - Ensure terminal supports Unicode and colors
2. **File permission errors** - Check read permissions on log directories
3. **Memory usage** - Reduce buffer sizes for large log files
4. **Performance issues** - Adjust refresh intervals based on system capabilities

### Getting Help
```bash
# Display comprehensive help
hydrate-tokens help

# Command-specific help
hydrate-tokens tail --help
hydrate-tokens analyze --help
hydrate-tokens dashboard --help
```

For additional support, please visit: https://github.com/ao-network/hydrate-tokens-cli