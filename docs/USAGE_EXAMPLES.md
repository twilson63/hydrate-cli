# Usage Examples and Tutorials

This document provides comprehensive examples and tutorials for using the enhanced hydrate-tokens CLI with real-time slot logging and monitoring capabilities.

## Table of Contents

1. [Basic Usage](#basic-usage)
2. [Slot Logging Configuration](#slot-logging-configuration)
3. [Live Monitoring](#live-monitoring)
4. [Log Analysis](#log-analysis)
5. [Dashboard Usage](#dashboard-usage)
6. [Advanced Scenarios](#advanced-scenarios)
7. [Troubleshooting](#troubleshooting)

## Basic Usage

### Simple Hydration with Slot Logging

```bash
# Basic hydration with slot logging enabled
hydrate-tokens --processes "process1,process2,process3" --url "http://localhost:8734" --live-log

# Using configuration file with slot logging
hydrate-tokens --config ./config.json --live-log
```

### Configuration File Examples

**JSON Configuration:**
```json
{
  "nodeUrl": "http://localhost:8734",
  "processes": ["process1", "process2", "process3"],
  "output": {
    "format": "json",
    "logLevel": "info",
    "showProgress": true,
    "colors": true
  },
  "slotLogging": {
    "enabled": true,
    "logFile": "./logs/slot-events.log",
    "format": "json",
    "includeMetrics": true
  },
  "waiting": {
    "interval": 2000,
    "adaptive": true,
    "maxInterval": 10000,
    "minInterval": 500
  }
}
```

**YAML Configuration:**
```yaml
nodeUrl: http://localhost:8734
processes:
  - process1
  - process2
  - process3
output:
  format: table
  logLevel: debug
  showProgress: true
  colors: true
slotLogging:
  enabled: true
  logFile: ./logs/slot-events.log
  format: structured
  includeMetrics: true
waiting:
  interval: 2000
  adaptive: true
  maxInterval: 10000
  minInterval: 500
```

### Environment Variables

```bash
# Set environment variables
export HB_URL="http://localhost:8734"
export HB_PROCESSES="process1,process2,process3"
export HB_SLOT_LOGGING="true"
export HB_SLOT_LOG_FILE="./logs/slot-events.log"
export HB_SLOT_LOG_FORMAT="json"

# Run with environment variables
hydrate-tokens --live-log
```

## Slot Logging Configuration

### Enabling Slot Logging

There are multiple ways to enable slot logging:

1. **CLI Flag:**
   ```bash
   hydrate-tokens --processes "proc1,proc2" --live-log
   ```

2. **Configuration File:**
   ```json
   {
     "slotLogging": {
       "enabled": true,
       "logFile": "./logs/slots.log",
       "format": "json"
     }
   }
   ```

3. **Environment Variables:**
   ```bash
   export HB_SLOT_LOGGING="true"
   hydrate-tokens
   ```

### Slot Log Formats

**JSON Format:**
```json
{
  "timestamp": "2024-01-01T12:00:00.000Z",
  "level": "info",
  "message": "Slot 150 completed for process proc1",
  "processId": "proc1",
  "slot": 150,
  "target": 200,
  "duration": 2500,
  "retryCount": 0,
  "event": "slot_complete"
}
```

**Structured Format:**
```
2024-01-01 12:00:00 [INFO] Slot 150 completed for process proc1 (Target: 200, Duration: 2500ms, Progress: 75.0%)
```

### Slot Log File Management

```bash
# Configure log rotation
{
  "slotLogging": {
    "enabled": true,
    "logFile": "./logs/slot-events.log",
    "format": "json",
    "maxFileSize": 52428800,  // 50MB
    "maxFiles": 10
  }
}
```

## Live Monitoring

### Real-time Log Tailing

```bash
# Basic log tailing
hydrate-tokens tail --dir ./logs

# Tail with filtering
hydrate-tokens tail --dir ./logs --level error --process proc1

# Tail with slot range filtering
hydrate-tokens tail --dir ./logs --slot-range 100-200

# Tail with search term
hydrate-tokens tail --dir ./logs --search "slot_error"

# Tail with custom format and export
hydrate-tokens tail --dir ./logs --format detailed --export json --output report.json
```

### Advanced Tail Filtering

```bash
# Multiple filters combined
hydrate-tokens tail \
  --dir ./logs \
  --level error \
  --process proc1,proc2 \
  --slot-range 100-500 \
  --search "timeout" \
  --format json \
  --lines 50

# Real-time monitoring with statistics
hydrate-tokens tail \
  --dir ./logs \
  --format detailed \
  --refresh 500 \
  --no-colors
```

## Log Analysis

### Basic Analysis

```bash
# Analyze all logs in directory
hydrate-tokens analyze --dir ./logs --output summary

# Analyze specific files
hydrate-tokens analyze --files app.log,error.log --output json

# Generate detailed report
hydrate-tokens analyze --dir ./logs --report analysis.txt
```

### Advanced Analysis

```bash
# Analysis with time range
hydrate-tokens analyze \
  --dir ./logs \
  --time-range "2024-01-01T00:00:00,2024-01-02T00:00:00" \
  --output json \
  --report daily-report.json

# Analysis with process filtering
hydrate-tokens analyze \
  --dir ./logs \
  --processes "proc1,proc2,proc3" \
  --slot-range 1000-2000 \
  --error-types "NetworkError,TimeoutError" \
  --include-metrics \
  --patterns

# Performance analysis
hydrate-tokens analyze \
  --dir ./logs \
  --performance \
  --include-metrics \
  --output csv \
  --report performance.csv
```

### Analysis Output Examples

**Summary Output:**
```
=== Log Analysis Summary ===
Total entries: 1,247
Error entries: 23
Warning entries: 156
Info entries: 1,068

=== Process Statistics ===
proc1: 456 entries, 5 errors, avg slot time: 2.3s
proc2: 791 entries, 18 errors, avg slot time: 1.8s

=== Error Analysis ===
NetworkError: 15 occurrences
TimeoutError: 8 occurrences

=== Performance Metrics ===
Average slot completion time: 2.1s
Fastest slot: 0.8s
Slowest slot: 8.2s
```

**JSON Output:**
```json
{
  "summary": {
    "totalEntries": 1247,
    "errorEntries": 23,
    "warningEntries": 156,
    "infoEntries": 1068
  },
  "processes": {
    "proc1": {
      "entries": 456,
      "errors": 5,
      "averageSlotTime": 2.3
    },
    "proc2": {
      "entries": 791,
      "errors": 18,
      "averageSlotTime": 1.8
    }
  },
  "errors": {
    "NetworkError": 15,
    "TimeoutError": 8
  },
  "performance": {
    "averageCompletionTime": 2.1,
    "fastestSlot": 0.8,
    "slowestSlot": 8.2
  }
}
```

## Dashboard Usage

### Interactive Dashboard

```bash
# Start interactive dashboard
hydrate-tokens dashboard --dir ./logs

# Dashboard with custom refresh rate
hydrate-tokens dashboard --dir ./logs --refresh 500

# Dashboard for specific log file
hydrate-tokens dashboard --file app.log --refresh 1000

# Dashboard with custom display options
hydrate-tokens dashboard \
  --dir ./logs \
  --refresh 250 \
  --no-progress \
  --no-errors
```

### Dashboard Features

- **Real-time Updates:** Live monitoring of log files
- **Process Overview:** Individual process statistics
- **Error Tracking:** Error rate and type analysis
- **Performance Metrics:** Slot completion times and trends
- **Keyboard Shortcuts:** Navigate between views
- **Export Capability:** Save dashboard data

### Dashboard Keyboard Shortcuts

- `q` - Quit dashboard
- `1-4` - Switch between views (Overview, Processes, Errors, Performance)
- `r` - Refresh display
- `Tab` - Focus process table
- `Ctrl+C` - Force quit

## Advanced Scenarios

### Production Monitoring Setup

```bash
#!/bin/bash
# Production monitoring script

# Create log directory
mkdir -p /var/log/hydrate-tokens

# Start slot logging hydration
hydrate-tokens \
  --config /etc/hydrate-tokens/production.json \
  --live-log &

# Start log tailing in background
hydrate-tokens tail \
  --dir /var/log/hydrate-tokens \
  --level error \
  --format json \
  --export json \
  --output /var/log/hydrate-tokens/errors.json &

# Start dashboard for monitoring
hydrate-tokens dashboard \
  --dir /var/log/hydrate-tokens \
  --refresh 1000
```

### Automated Analysis and Reporting

```bash
#!/bin/bash
# Daily analysis and reporting script

DATE=$(date +%Y-%m-%d)
LOG_DIR="/var/log/hydrate-tokens"
REPORT_DIR="/var/reports/hydrate-tokens"

# Create report directory
mkdir -p "$REPORT_DIR/$DATE"

# Generate daily analysis report
hydrate-tokens analyze \
  --dir "$LOG_DIR" \
  --time-range "${DATE}T00:00:00,${DATE}T23:59:59" \
  --output json \
  --report "$REPORT_DIR/$DATE/daily-analysis.json" \
  --include-metrics \
  --patterns

# Generate performance report
hydrate-tokens analyze \
  --dir "$LOG_DIR" \
  --time-range "${DATE}T00:00:00,${DATE}T23:59:59" \
  --output csv \
  --report "$REPORT_DIR/$DATE/performance.csv" \
  --performance

# Export raw data
hydrate-tokens export \
  --dir "$LOG_DIR" \
  --output "$REPORT_DIR/$DATE/raw-data.json" \
  --format json

# Generate summary email (requires additional scripting)
echo "Daily hydrate-tokens report for $DATE generated" | \
  mail -s "Hydrate Tokens Daily Report - $DATE" admin@example.com
```

### CI/CD Integration

```yaml
# GitHub Actions example
name: Hydrate Tokens Monitoring

on:
  schedule:
    - cron: '0 */6 * * *'  # Run every 6 hours
  workflow_dispatch:

jobs:
  monitor:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      
      - name: Setup Node.js
        uses: actions/setup-node@v2
        with:
          node-version: '16'
      
      - name: Install dependencies
        run: npm install -g hydrate-tokens-cli
      
      - name: Run hydration with monitoring
        run: |
          hydrate-tokens \
            --config ./config/production.json \
            --live-log \
            --format json > hydration-results.json
      
      - name: Analyze logs
        run: |
          hydrate-tokens analyze \
            --dir ./logs \
            --output json \
            --report analysis-report.json \
            --include-metrics
      
      - name: Upload results
        uses: actions/upload-artifact@v2
        with:
          name: hydration-results
          path: |
            hydration-results.json
            analysis-report.json
```

### Multi-Environment Setup

```bash
# Development environment
export NODE_ENV=development
export HB_URL="http://localhost:8734"
export HB_SLOT_LOGGING="true"
export HB_SLOT_LOG_FILE="./logs/dev-slots.log"

hydrate-tokens --config config/development.json --live-log

# Staging environment
export NODE_ENV=staging
export HB_URL="https://ao-staging.com"
export HB_SLOT_LOGGING="true"
export HB_SLOT_LOG_FILE="/var/log/staging-slots.log"

hydrate-tokens --config config/staging.json --live-log

# Production environment
export NODE_ENV=production
export HB_URL="https://ao-mainnet.com"
export HB_SLOT_LOGGING="true"
export HB_SLOT_LOG_FILE="/var/log/prod-slots.log"

hydrate-tokens --config config/production.json --live-log
```

## Troubleshooting

### Common Issues

**1. Slot logging not working:**
```bash
# Check if slot logging is enabled
hydrate-tokens --config your-config.json --help | grep -A5 "slotLogging"

# Verify log file permissions
ls -la /path/to/slot-events.log

# Test with minimal configuration
hydrate-tokens --processes "test-process" --live-log --format json
```

**2. Live tail not showing updates:**
```bash
# Check if log files exist
ls -la ./logs/

# Test with explicit file
hydrate-tokens tail --file ./logs/app.log --format simple

# Check file permissions
chmod 644 ./logs/*.log
```

**3. Analysis taking too long:**
```bash
# Use time range filtering
hydrate-tokens analyze \
  --dir ./logs \
  --time-range "2024-01-01T00:00:00,2024-01-01T12:00:00" \
  --output summary

# Use process filtering
hydrate-tokens analyze \
  --dir ./logs \
  --processes "proc1,proc2" \
  --output summary
```

**4. Dashboard display issues:**
```bash
# Try different terminal
export TERM=xterm-256color

# Disable colors
hydrate-tokens dashboard --dir ./logs --no-colors

# Use simple format
hydrate-tokens dashboard --dir ./logs --refresh 1000
```

### Performance Optimization

**1. Large log files:**
```bash
# Use time-based filtering
hydrate-tokens analyze \
  --dir ./logs \
  --time-range "2024-01-01T00:00:00,2024-01-01T23:59:59" \
  --output summary

# Use slot range filtering
hydrate-tokens analyze \
  --dir ./logs \
  --slot-range 1000-2000 \
  --output summary
```

**2. Memory usage:**
```bash
# Limit tail buffer size
hydrate-tokens tail \
  --dir ./logs \
  --lines 100 \
  --format simple

# Use specific files instead of directory
hydrate-tokens analyze \
  --files recent.log \
  --output summary
```

**3. Network latency:**
```bash
# Adjust refresh intervals
hydrate-tokens tail \
  --dir ./logs \
  --refresh 2000 \
  --format simple

hydrate-tokens dashboard \
  --dir ./logs \
  --refresh 1500
```

### Debug Mode

```bash
# Enable debug logging
export HB_LOG_LEVEL="debug"

# Run with verbose output
hydrate-tokens --config config.json --live-log --format json 2>&1 | tee debug.log

# Debug specific component
hydrate-tokens tail --dir ./logs --debug 2>&1 | grep -i error
```

### Getting Help

```bash
# General help
hydrate-tokens --help

# Command-specific help
hydrate-tokens tail --help
hydrate-tokens analyze --help
hydrate-tokens dashboard --help
hydrate-tokens export --help

# Version information
hydrate-tokens --version
```

For additional support, please refer to:
- [GitHub Issues](https://github.com/ao-network/hydrate-tokens-cli/issues)
- [Documentation](https://github.com/ao-network/hydrate-tokens-cli#readme)
- [API Reference](./API.md)