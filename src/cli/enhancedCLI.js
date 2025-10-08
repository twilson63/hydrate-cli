/**
 * Enhanced CLI with Phase 4 integration for advanced analytics, export, optimization, and monitoring
 * Main command-line interface for comprehensive system management
 */

const { Command } = require('commander');
const path = require('path');
const fs = require('fs');
const { Logger } = require('../utils/logger');
const { ErrorHandler, ValidationError } = require('../utils/errors');
const { Phase4Integration } = require('../integrations/phase4');
const { loadConfiguration } = require('../config');
const { LiveTail } = require('./liveTail');
const { LogAnalyzer } = require('./logAnalyzer');
const { Dashboard } = require('./dashboard');

/**
 * Enhanced CLI with Phase 4 integration for advanced analytics, export, optimization, and monitoring
 */
class EnhancedCLI {
  constructor() {
    this.program = new Command();
    this.logger = null;
    this.errorHandler = null;
    this.phase4 = null;
    this.setupCommands();
  }
  
  /**
   * Setup CLI commands with Phase 4 integration
   */
  setupCommands() {
    this.program
      .name('hydrate-tokens')
      .description('Enhanced CLI for AO token hydration with Phase 4 analytics, export, optimization, and monitoring')
      .version('2.0.0');

    // Phase 4 Analytics commands
    this.setupAnalyticsCommands();
    
    // Phase 4 Export commands
    this.setupExportCommands();
    
    // Phase 4 Optimization commands
    this.setupOptimizationCommands();
    
    // Phase 4 Monitoring commands
    this.setupMonitoringCommands();
    
    // Enhanced existing commands with Phase 4 integration
    this.setupEnhancedCommands();
    
    // Phase 4 Configuration commands
    this.setupConfigCommands();
    
    // Legacy commands for backward compatibility
    this.setupLegacyCommands();
  }

  /**
   * Setup Phase 4 Analytics commands
   */
  setupAnalyticsCommands() {
    const analyticsCmd = this.program
      .command('analytics')
      .description('Advanced analytics and reporting with predictive capabilities');

    analyticsCmd
      .command('report')
      .description('Generate comprehensive analytics report with predictions and trends')
      .option('-f, --format <format>', 'Output format (json|csv|html)', 'json')
      .option('-o, --output <file>', 'Output file path')
      .option('--include-predictions', 'Include prediction analysis')
      .option('--include-trends', 'Include trend analysis')
      .option('--include-bottlenecks', 'Include bottleneck analysis')
      .option('--include-profiles', 'Include process profiles')
      .option('--time-range <range>', 'Time range (start,end)')
      .action(async (options) => {
        try {
          await this.handleAnalyticsReport(options);
        } catch (error) {
          this.errorHandler.handle(error, { type: 'analytics_report' });
        }
      });

    analyticsCmd
      .command('predict')
      .description('Predict ETA for process completion using machine learning')
      .requiredOption('-p, --process <id>', 'Process ID')
      .requiredOption('-c, --current <slot>', 'Current slot', parseInt)
      .requiredOption('-t, --target <slot>', 'Target slot', parseInt)
      .action(async (options) => {
        try {
          await this.handleAnalyticsPredict(options);
        } catch (error) {
          this.errorHandler.handle(error, { type: 'analytics_predict' });
        }
      });

    analyticsCmd
      .command('compare')
      .description('Compare performance between processes or time periods')
      .option('--processes <ids>', 'Comma-separated process IDs')
      .option('--time-ranges <ranges>', 'Comma-separated time ranges')
      .option('--metrics <metrics>', 'Metrics to compare (duration,successRate,throughput)', 'duration,successRate')
      .action(async (options) => {
        try {
          await this.handleAnalyticsCompare(options);
        } catch (error) {
          this.errorHandler.handle(error, { type: 'analytics_compare' });
        }
      });

    analyticsCmd
      .command('bottlenecks')
      .description('Analyze performance bottlenecks and degradation')
      .option('--severity <level>', 'Minimum severity (low|medium|high|critical)', 'medium')
      .option('--process <id>', 'Filter by process ID')
      .option('--format <format>', 'Output format (json|table)', 'table')
      .action(async (options) => {
        try {
          await this.handleAnalyticsBottlenecks(options);
        } catch (error) {
          this.errorHandler.handle(error, { type: 'analytics_bottlenecks' });
        }
      });
  }

  /**
   * Setup Phase 4 Export commands
   */
  setupExportCommands() {
    const exportCmd = this.program
      .command('export')
      .description('Export data to various formats including Prometheus, DataDog, Grafana');

    exportCmd
      .command('data')
      .description('Export analytics data with filtering and formatting')
      .option('-f, --format <format>', 'Export format (json|csv|prometheus|datadog|grafana)', 'json')
      .option('-o, --output <file>', 'Output file path')
      .option('--compress', 'Compress output')
      .option('--include-historical', 'Include historical data')
      .option('--include-profiles', 'Include process profiles')
      .option('--include-predictions', 'Include predictions')
      .action(async (options) => {
        try {
          await this.handleExportData(options);
        } catch (error) {
          this.errorHandler.handle(error, { type: 'export_data' });
        }
      });

    exportCmd
      .command('prometheus')
      .description('Export metrics in Prometheus format for monitoring integration')
      .option('-o, --output <file>', 'Output file path')
      .option('--push-gateway <url>', 'Push gateway URL')
      .action(async (options) => {
        try {
          await this.handleExportPrometheus(options);
        } catch (error) {
          this.errorHandler.handle(error, { type: 'export_prometheus' });
        }
      });

    exportCmd
      .command('grafana')
      .description('Generate Grafana dashboard for visualization')
      .option('-o, --output <file>', 'Output file path', 'grafana-dashboard.json')
      .option('--dashboard-name <name>', 'Dashboard name', 'Hydrate Tokens Analytics')
      .action(async (options) => {
        try {
          await this.handleExportGrafana(options);
        } catch (error) {
          this.errorHandler.handle(error, { type: 'export_grafana' });
        }
      });
  }

  /**
   * Setup Phase 4 Optimization commands
   */
  setupOptimizationCommands() {
    const optimizeCmd = this.program
      .command('optimize')
      .description('Performance optimization and resource management');

    optimizeCmd
      .command('cleanup')
      .description('Perform system cleanup and optimization')
      .option('--logs', 'Clean up old log files')
      .option('--exports', 'Clean up old export files')
      .option('--compress', 'Compress old log files')
      .option('--force', 'Force cleanup even if recent')
      .action(async (options) => {
        try {
          await this.handleOptimizeCleanup(options);
        } catch (error) {
          this.errorHandler.handle(error, { type: 'optimize_cleanup' });
        }
      });

    optimizeCmd
      .command('memory')
      .description('Memory optimization and monitoring')
      .option('--check', 'Check current memory usage')
      .option('--cleanup', 'Perform memory cleanup')
      .option('--stats', 'Show memory statistics')
      .action(async (options) => {
        try {
          await this.handleOptimizeMemory(options);
        } catch (error) {
          this.errorHandler.handle(error, { type: 'optimize_memory' });
        }
      });

    optimizeCmd
      .command('recommendations')
      .description('Get optimization recommendations based on system analysis')
      .action(async (options) => {
        try {
          await this.handleOptimizeRecommendations(options);
        } catch (error) {
          this.errorHandler.handle(error, { type: 'optimize_recommendations' });
        }
      });
  }

  /**
   * Setup Phase 4 Monitoring commands
   */
  setupMonitoringCommands() {
    const monitorCmd = this.program
      .command('monitor')
      .description('System monitoring, alerting, and webhook integration');

    monitorCmd
      .command('status')
      .description('Show comprehensive system status and performance metrics')
      .option('--detailed', 'Show detailed metrics')
      .option('--json', 'Output in JSON format')
      .action(async (options) => {
        try {
          await this.handleMonitorStatus(options);
        } catch (error) {
          this.errorHandler.handle(error, { type: 'monitor_status' });
        }
      });

    monitorCmd
      .command('webhook')
      .description('Test webhook notifications and integrations')
      .requiredOption('--url <url>', 'Webhook URL')
      .option('--event <type>', 'Event type (critical|performance|info)', 'info')
      .option('--message <text>', 'Test message', 'Test webhook notification')
      .action(async (options) => {
        try {
          await this.handleMonitorWebhook(options);
        } catch (error) {
          this.errorHandler.handle(error, { type: 'monitor_webhook' });
        }
      });

    monitorCmd
      .command('alerts')
      .description('Configure alerting rules and thresholds')
      .option('--list', 'List current alert rules')
      .option('--add <rule>', 'Add new alert rule')
      .option('--remove <id>', 'Remove alert rule by ID')
      .action(async (options) => {
        try {
          await this.handleMonitorAlerts(options);
        } catch (error) {
          this.errorHandler.handle(error, { type: 'monitor_alerts' });
        }
      });
  }
  
  /**
   * Initialize logger, error handler, and Phase 4 integration
   */
  async initialize() {
    try {
      // Load base configuration
      const config = loadConfiguration();
      
      // Initialize logger
      this.logger = new Logger({
        level: config.output.logLevel,
        format: config.output.format,
        colors: config.output.colors,
        showTimestamp: true
      });

      // Initialize error handler
      this.errorHandler = new ErrorHandler(this.logger);

      // Initialize Phase 4 integration
      this.phase4 = new Phase4Integration({
        logger: this.logger,
        enabled: true,
        autoStart: false
      });

      this.logger.info('Enhanced CLI with Phase 4 features initialized');
      
    } catch (error) {
      if (this.logger) {
        this.logger.error(`Failed to initialize enhanced CLI: ${error.message}`);
      } else {
        console.error(`Failed to initialize enhanced CLI: ${error.message}`);
      }
      throw error;
    }
  }
  
  /**
   * Setup legacy commands for backward compatibility
   */
  setupLegacyCommands() {
    // Legacy tail command (enhanced with Phase 4)
    this.program
      .command('tail')
      .description('Real-time log monitoring with optional Phase 4 analytics')
      .option('-f, --file <file>', 'Specific log file to tail')
      .option('-d, --dir <directory>', 'Log directory to watch', './logs')
      .option('-F, --format <format>', 'Output format (simple, detailed, json)', 'simple')
      .option('-n, --lines <number>', 'Number of lines to show initially', '100')
      .option('-r, --refresh <ms>', 'Refresh interval in milliseconds', '1000')
      .option('--no-colors', 'Disable colored output')
      .option('--no-stats', 'Hide statistics')
      .option('-l, --level <level>', 'Filter by log level (error, warn, info, debug)')
      .option('-p, --process <id>', 'Filter by process ID')
      .option('-s, --slot-range <min-max>', 'Filter by slot range (e.g., 100-200)')
      .option('-t, --search <term>', 'Search term for filtering')
      .option('--export <format>', 'Export data (json, csv)')
      .option('-o, --output <file>', 'Output file for export')
      .option('--analytics', 'Enable Phase 4 real-time analytics')
      .option('--predictions', 'Show ETA predictions')
      .action(async (options) => {
        try {
          await this.initialize();
          if (options.analytics || options.predictions) {
            await this.handleEnhancedTail(options);
          } else {
            await this.handleTailCommand(options);
          }
        } catch (error) {
          this.errorHandler.handle(error, { type: 'tail_command' });
        }
      });
    
    // Legacy analyze command (enhanced with Phase 4)
    this.program
      .command('analyze')
      .description('Comprehensive log analysis with optional Phase 4 features')
      .option('-f, --files <files>', 'Comma-separated list of log files')
      .option('-d, --dir <directory>', 'Log directory to analyze', './logs')
      .option('-o, --output <format>', 'Output format (json, csv, summary)', 'summary')
      .option('-r, --report <file>', 'Save report to file')
      .option('-p, --processes <ids>', 'Filter by process IDs (comma-separated)')
      .option('-s, --slot-range <min-max>', 'Filter by slot range')
      .option('-t, --time-range <start-end>', 'Filter by time range (ISO format)')
      .option('-e, --error-types <types>', 'Filter by error types (comma-separated)')
      .option('--include-metrics', 'Include detailed performance metrics', true)
      .option('--patterns', 'Enable pattern detection', true)
      .option('--performance', 'Enable performance analysis', true)
      .option('--advanced', 'Enable Phase 4 advanced analytics')
      .option('--predictions', 'Include predictions in analysis')
      .option('--export <format>', 'Export results (json|csv|html)')
      .action(async (options) => {
        try {
          await this.initialize();
          if (options.advanced || options.predictions) {
            await this.handleEnhancedAnalyze(options);
          } else {
            await this.handleAnalyzeCommand(options);
          }
        } catch (error) {
          this.errorHandler.handle(error, { type: 'analyze_command' });
        }
      });
    
    // Legacy dashboard command (enhanced with Phase 4)
    this.program
      .command('dashboard')
      .description('Real-time interactive dashboard with optional Phase 4 analytics')
      .option('-f, --file <file>', 'Specific log file to monitor')
      .option('-d, --dir <directory>', 'Log directory to monitor', './logs')
      .option('-r, --refresh <ms>', 'Refresh interval in milliseconds', '1000')
      .option('--no-progress', 'Hide progress indicators')
      .option('--no-errors', 'Hide error statistics')
      .option('--no-performance', 'Hide performance metrics')
      .option('--analytics', 'Enable Phase 4 analytics widgets')
      .option('--predictions', 'Show prediction widgets')
      .option('--alerts', 'Enable alerting widgets')
      .action(async (options) => {
        try {
          await this.initialize();
          if (options.analytics || options.predictions || options.alerts) {
            await this.handleEnhancedDashboard(options);
          } else {
            await this.handleDashboardCommand(options);
          }
        } catch (error) {
          this.errorHandler.handle(error, { type: 'dashboard_command' });
        }
      });
    
    // Legacy export command (enhanced with Phase 4)
    this.program
      .command('export')
      .description('Export log data to various formats including Prometheus, DataDog, Grafana')
      .option('-f, --files <files>', 'Comma-separated list of log files')
      .option('-d, --dir <directory>', 'Log directory', './logs')
      .option('-o, --output <file>', 'Output file', 'export.json')
      .option('-F, --format <format>', 'Export format (json, csv, prometheus, datadog, grafana)', 'json')
      .option('-p, --processes <ids>', 'Filter by process IDs')
      .option('-s, --slot-range <min-max>', 'Filter by slot range')
      .option('-t, --time-range <start-end>', 'Filter by time range')
      .action(async (options) => {
        try {
          await this.initialize();
          if (['prometheus', 'datadog', 'grafana'].includes(options.format)) {
            await this.handleExportData(options);
          } else {
            await this.handleExportCommand(options);
          }
        } catch (error) {
          this.errorHandler.handle(error, { type: 'export_command' });
        }
      });
    
    // Help command
    this.program
      .command('help')
      .description('Display detailed help information for all commands')
      .action(() => {
        this.displayDetailedHelp();
      });
  }
  
  /**
   * Handle Phase 4 analytics report command
   */
  async handleAnalyticsReport(options) {
    await this.phase4.start();
    
    const report = this.phase4.getAnalyticsReport({
      includePredictions: options.includePredictions,
      includeTrends: options.includeTrends,
      includeBottlenecks: options.includeBottlenecks,
      includeProcessProfiles: options.includeProfiles
    });

    let output;
    switch (options.format) {
      case 'json':
        output = JSON.stringify(report, null, 2);
        break;
      case 'csv':
        output = this.convertReportToCSV(report);
        break;
      case 'html':
        output = this.convertReportToHTML(report);
        break;
      default:
        output = JSON.stringify(report, null, 2);
    }

    if (options.output) {
      fs.writeFileSync(options.output, output);
      this.logger.info(`Report saved to: ${options.output}`);
    } else {
      console.log(output);
    }
  }

  /**
   * Handle Phase 4 analytics prediction command
   */
  async handleAnalyticsPredict(options) {
    const prediction = this.phase4.predictETA(
      options.process,
      options.current,
      options.target
    );

    if (prediction.success) {
      console.log(`ETA Prediction for ${options.process}:`);
      console.log(`  Current slot: ${options.current}`);
      console.log(`  Target slot: ${options.target}`);
      console.log(`  Remaining slots: ${prediction.remainingSlots}`);
      console.log(`  Estimated time: ${this.formatDuration(prediction.eta)}`);
      console.log(`  Confidence: ${(prediction.confidence * 100).toFixed(1)}%`);
      console.log(`  Trend: ${prediction.trend}`);
    } else {
      console.log(`Prediction failed: ${prediction.error}`);
    }
  }

  /**
   * Handle Phase 4 analytics comparison command
   */
  async handleAnalyticsCompare(options) {
    const compareOptions = {};
    
    if (options.processes) {
      compareOptions.processIds = options.processes.split(',');
    }
    
    if (options.timeRanges) {
      compareOptions.timeRanges = options.timeRanges.split(',').map(range => {
        const [start, end] = range.split(':');
        return { start, end };
      });
    }
    
    if (options.metrics) {
      compareOptions.metrics = options.metrics.split(',');
    }
    
    const comparison = this.phase4.analytics.comparePerformance(compareOptions);
    console.log(JSON.stringify(comparison, null, 2));
  }

  /**
   * Handle Phase 4 analytics bottlenecks command
   */
  async handleAnalyticsBottlenecks(options) {
    const report = this.phase4.getAnalyticsReport({
      includeBottlenecks: true
    });
    
    const bottlenecks = report.bottlenecks.recentBottlenecks.filter(b => {
      if (options.process && b.processId !== options.process) return false;
      if (options.severity && b.severity !== options.severity) return false;
      return true;
    });

    if (options.format === 'table') {
      console.log('\nRecent Bottlenecks:');
      console.log('Process ID | Severity | Type | Duration | Average | Detected At');
      console.log('-'.repeat(70));
      
      bottlenecks.forEach(b => {
        console.log(`${b.processId.padEnd(10)} | ${b.severity.padEnd(8)} | ${b.type.padEnd(12)} | ${b.duration}ms | ${b.averageDuration}ms | ${new Date(b.detectedAt).toLocaleString()}`);
      });
    } else {
      console.log(JSON.stringify(bottlenecks, null, 2));
    }
  }

  /**
   * Handle Phase 4 export data command
   */
  async handleExportData(options) {
    const analyticsData = this.phase4.analytics.exportData('json', {
      includeHistorical: options.includeHistorical,
      includeProfiles: options.includeProfiles,
      includePredictions: options.includePredictions
    });
    
    const data = JSON.parse(analyticsData);
    
    const result = await this.phase4.exportData(data, options.format, {
      output: options.output,
      compress: options.compress
    });
    
    if (result.success) {
      this.logger.info(`Data exported successfully to: ${result.filePath}`);
      this.logger.info(`Export size: ${result.exportSize} bytes`);
    }
  }

  /**
   * Handle Phase 4 export Prometheus command
   */
  async handleExportPrometheus(options) {
    const analyticsData = this.phase4.analytics.exportData('json', {
      includeHistorical: true
    });
    
    const data = JSON.parse(analyticsData);
    
    const result = await this.phase4.exportData(data, 'prometheus', {
      output: options.output
    });
    
    if (result.success) {
      if (options.pushGateway) {
        this.logger.info(`Metrics would be pushed to: ${options.pushGateway}`);
      }
      
      if (options.output) {
        this.logger.info(`Prometheus metrics saved to: ${result.filePath}`);
      } else {
        console.log(result.data);
      }
    }
  }

  /**
   * Handle Phase 4 export Grafana command
   */
  async handleExportGrafana(options) {
    const analyticsData = this.phase4.analytics.exportData('json', {
      includeHistorical: true
    });
    
    const data = JSON.parse(analyticsData);
    
    const result = await this.phase4.exportData(data, 'grafana', {
      output: options.output
    });
    
    if (result.success) {
      this.logger.info(`Grafana dashboard saved to: ${result.filePath}`);
      this.logger.info('Import this dashboard into Grafana to visualize your analytics data');
    }
  }

  /**
   * Handle Phase 4 optimization cleanup command
   */
  async handleOptimizeCleanup(options) {
    this.logger.info('Performing system cleanup and optimization...');
    
    if (options.logs) {
      await this.phase4.optimizer.compressOldLogs();
      this.logger.info('Log compression completed');
    }
    
    if (options.exports) {
      await this.phase4.exporter.cleanupOldExports();
      this.logger.info('Export cleanup completed');
    }
    
    this.logger.info('Cleanup completed successfully');
  }

  /**
   * Handle Phase 4 optimization memory command
   */
  async handleOptimizeMemory(options) {
    if (options.check) {
      const metrics = this.phase4.getPerformanceMetrics();
      console.log('Current Memory Usage:');
      console.log(`  Current: ${this.formatBytes(metrics.optimizer.memory.currentUsage)}`);
      console.log(`  Peak: ${this.formatBytes(metrics.optimizer.memory.peakUsage)}`);
      console.log(`  Cleanup Count: ${metrics.optimizer.memory.cleanupCount}`);
    }
    
    if (options.cleanup) {
      this.logger.info('Performing memory cleanup...');
      await this.phase4.optimizer.performMemoryCleanup();
      this.logger.info('Memory cleanup completed');
    }
    
    if (options.stats) {
      const metrics = this.phase4.getPerformanceMetrics();
      console.log('Memory Statistics:');
      console.log(JSON.stringify(metrics.optimizer.memory, null, 2));
    }
  }

  /**
   * Handle Phase 4 optimization recommendations command
   */
  async handleOptimizeRecommendations(options) {
    const recommendations = this.phase4.optimizer.getOptimizationRecommendations();
    
    if (recommendations.length === 0) {
      console.log('No optimization recommendations at this time.');
      return;
    }
    
    console.log('\nOptimization Recommendations:');
    recommendations.forEach((rec, index) => {
      console.log(`${index + 1}. [${rec.priority.toUpperCase()}] ${rec.type}`);
      console.log(`   ${rec.message}`);
      console.log(`   Current: ${rec.currentValue}`);
      console.log(`   Recommended: ${rec.recommendedValue}`);
      console.log('');
    });
  }

  /**
   * Handle Phase 4 monitor status command
   */
  async handleMonitorStatus(options) {
    const status = this.phase4.getStatus();
    const metrics = this.phase4.getPerformanceMetrics();
    
    if (options.json) {
      console.log(JSON.stringify({
        status,
        metrics: options.detailed ? metrics : status.metrics
      }, null, 2));
    } else {
      console.log('\n=== System Status ===');
      console.log(`Status: ${status.running ? 'Running' : 'Stopped'}`);
      console.log(`Analytics: ${status.components.analytics ? 'Enabled' : 'Disabled'}`);
      console.log(`Export: ${status.components.exporter ? 'Enabled' : 'Disabled'}`);
      console.log(`Optimization: ${status.components.optimizer ? 'Enabled' : 'Disabled'}`);
      
      if (options.detailed) {
        console.log('\n=== Performance Metrics ===');
        console.log(`Analytics Events: ${metrics.integration.analyticsEvents}`);
        console.log(`Export Operations: ${metrics.integration.exportOperations}`);
        console.log(`Optimization Runs: ${metrics.integration.optimizationRuns}`);
        console.log(`Errors: ${metrics.integration.errors}`);
      }
    }
  }

  /**
   * Handle Phase 4 monitor webhook command
   */
  async handleMonitorWebhook(options) {
    const result = await this.phase4.sendNotification({
      type: 'test',
      severity: options.event,
      message: options.message,
      timestamp: new Date().toISOString()
    });
    
    console.log(`Webhook test result: ${result.success ? 'SUCCESS' : 'FAILED'}`);
    if (result.results) {
      result.results.forEach(r => {
        console.log(`  ${r.endpoint}: ${r.success ? 'OK' : 'FAILED'}`);
      });
    }
  }

  /**
   * Handle Phase 4 monitor alerts command
   */
  async handleMonitorAlerts(options) {
    // This would be implemented with actual alert management
    console.log('Alert management functionality would be implemented here');
  }

  /**
   * Handle enhanced tail command with Phase 4 integration
   */
  async handleEnhancedTail(options) {
    await this.phase4.start();
    
    const liveTail = new LiveTail({
      logFile: options.file,
      logDir: options.dir,
      format: options.format,
      tailLines: parseInt(options.lines),
      refreshInterval: parseInt(options.refresh),
      colors: true,
      showStats: true,
      logger: this.logger
    });

    if (options.analytics) {
      liveTail.on('log', (entry) => {
        // Process log entry for analytics
        if (entry.event === 'slot_complete' || entry.event === 'slot_error') {
          this.phase4.recordSlotData({
            processId: entry.processId,
            slot: entry.slot,
            duration: entry.duration,
            status: entry.event === 'slot_complete' ? 'success' : 'failed',
            timestamp: entry.timestamp
          });
        }
      });
    }

    await liveTail.start();
  }

  /**
   * Handle enhanced analyze command with Phase 4 integration
   */
  async handleEnhancedAnalyze(options) {
    await this.phase4.start();
    
    if (options.advanced) {
      // Use Phase 4 analytics
      const report = this.phase4.getAnalyticsReport({
        includePredictions: options.predictions,
        includeTrends: true,
        includeBottlenecks: true,
        includeProcessProfiles: true
      });
      
      if (options.export) {
        const result = await this.phase4.exportData(report, options.export);
        this.logger.info(`Analysis exported to: ${result.filePath}`);
      } else {
        console.log(JSON.stringify(report, null, 2));
      }
    } else {
      // Use existing analyzer
      const analyzer = new LogAnalyzer({
        logDir: options.dir,
        outputFormat: options.output,
        logger: this.logger
      });
      
      const results = await analyzer.analyze();
      const output = analyzer.exportResults();
      console.log(output);
    }
  }

  /**
   * Handle enhanced dashboard command with Phase 4 integration
   */
  async handleEnhancedDashboard(options) {
    await this.phase4.start();
    
    const dashboard = new Dashboard({
      logDir: options.dir,
      refreshInterval: parseInt(options.refresh),
      showProgress: options.progress !== false,
      showErrors: options.errors !== false,
      showPerformance: options.performance !== false,
      logger: this.logger
    });

    if (options.analytics) {
      // Add analytics widgets to dashboard
      dashboard.on('update', () => {
        const metrics = this.phase4.getPerformanceMetrics();
        // Update dashboard with analytics data
        this.updateDashboardAnalytics(dashboard, metrics);
      });
    }

    await dashboard.start();
  }

  /**
   * Handle legacy tail command
   */
  async handleTailCommand(options) {
    const liveTail = new LiveTail({
      logFile: options.file,
      logDir: options.dir,
      format: options.format,
      tailLines: parseInt(options.lines),
      refreshInterval: parseInt(options.refresh),
      colors: options.colors,
      showStats: options.stats,
      logger: this.logger
    });
    
    // Set filters
    if (options.level) {
      liveTail.setFilter('level', options.level);
    }
    
    if (options.process) {
      liveTail.setFilter('processId', options.process);
    }
    
    if (options.slotRange) {
      const [min, max] = options.slotRange.split('-').map(Number);
      liveTail.setFilter('slotRange', [min, max]);
    }
    
    if (options.search) {
      liveTail.setFilter('searchTerm', options.search);
    }
    
    // Handle export
    if (options.export) {
      liveTail.on('stop', () => {
        const data = liveTail.exportData(options.export);
        
        if (options.output) {
          fs.writeFileSync(options.output, data);
          this.logger.info(`Data exported to: ${options.output}`);
        } else {
          console.log(data);
        }
      });
    }
    
    await liveTail.start();
  }
  
  /**
   * Handle dashboard command
   */
  async handleDashboardCommand(options) {
    try {
      this.initialize();
      
      this.logger.info('Starting dashboard...');
      
      // Create dashboard
      const dashboard = new Dashboard({
        logFile: options.file,
        logDir: options.dir,
        refreshInterval: parseInt(options.refresh),
        showProgress: options.progress,
        showErrors: options.errors,
        showPerformance: options.performance,
        logger: this.logger
      });
      
      // Start dashboard
      await dashboard.start();
      
    } catch (error) {
      this.errorHandler.handle(error, { type: 'dashboard_command' });
      throw error;
    }
  }
  
  /**
   * Handle legacy analyze command
   */
  async handleAnalyzeCommand(options) {
    // Parse options
    const logFiles = options.files ? options.files.split(',') : [];
    const processIds = options.processes ? options.processes.split(',') : [];
    let slotRange = null;
    let timeRange = null;
    
    if (options.slotRange) {
      const [min, max] = options.slotRange.split('-').map(Number);
      slotRange = [min, max];
    }
    
    if (options.timeRange) {
      const [start, end] = options.timeRange.split(',');
      timeRange = [new Date(start).getTime(), new Date(end).getTime()];
    }
    
    const errorTypes = options.errorTypes ? options.errorTypes.split(',') : [];
    
    // Create analyzer
    const analyzer = new LogAnalyzer({
      logFiles,
      logDir: options.dir,
      outputFormat: options.output,
      processIds,
      slotRange,
      timeRange,
      errorTypes,
      includeMetrics: options.includeMetrics,
      logger: this.logger
    });
    
    // Run analysis
    const results = await analyzer.analyze();
    
    // Output results
    const output = analyzer.exportResults();
    
    if (options.report) {
      fs.writeFileSync(options.report, output);
      this.logger.info(`Analysis report saved to: ${options.report}`);
    } else {
      console.log(output);
    }
    
    this.logger.info('Analysis completed successfully');
  }
  
  /**
   * Handle legacy dashboard command
   */
  async handleDashboardCommand(options) {
    // Create dashboard
    const dashboard = new Dashboard({
      logFile: options.file,
      logDir: options.dir,
      refreshInterval: parseInt(options.refresh),
      showProgress: options.progress,
      showErrors: options.errors,
      showPerformance: options.performance,
      logger: this.logger
    });
    
    // Start dashboard
    await dashboard.start();
  }
  
  /**
   * Handle legacy export command
   */
  async handleExportCommand(options) {
    try {
      // Parse options
      const logFiles = options.files ? options.files.split(',') : [];
      const processIds = options.processes ? options.processes.split(',') : [];
      let slotRange = null;
      let timeRange = null;
      
      if (options.slotRange) {
        const [min, max] = options.slotRange.split('-').map(Number);
        slotRange = [min, max];
      }
      
      if (options.timeRange) {
        const [start, end] = options.timeRange.split(',');
        timeRange = [new Date(start).getTime(), new Date(end).getTime()];
      }
      
      // Create analyzer for export
      const analyzer = new LogAnalyzer({
        logFiles,
        logDir: options.dir,
        outputFormat: options.format,
        processIds,
        slotRange,
        timeRange,
        logger: this.logger
      });
      
      // Load and analyze data
      const files = await analyzer.initialize();
      await analyzer.loadLogFiles(files);
      
      // Export data
      const data = analyzer.exportResults(options.format);
      
      fs.writeFileSync(options.output, data);
      
      this.logger.info(`Data exported to: ${options.output}`);
      this.logger.info(`Exported ${analyzer.logEntries.length} log entries`);
      
    } catch (error) {
      this.errorHandler.handle(error, { type: 'export_command' });
      throw error;
    }
  }
  
  /**
   * Setup Phase 4 Configuration commands
   */
  setupConfigCommands() {
    const configCmd = this.program
      .command('config')
      .description('Advanced configuration management for Phase 4 features');

    configCmd
      .command('show')
      .description('Show current Phase 4 configuration')
      .option('--section <section>', 'Show specific section (analytics|exports|performance|monitoring|retention|integration)')
      .option('--json', 'Output in JSON format')
      .action(async (options) => {
        try {
          await this.handleConfigShow(options);
        } catch (error) {
          this.errorHandler.handle(error, { type: 'config_show' });
        }
      });

    configCmd
      .command('set')
      .description('Set Phase 4 configuration values')
      .requiredOption('--section <section>', 'Configuration section')
      .requiredOption('--key <key>', 'Configuration key')
      .requiredOption('--value <value>', 'Configuration value')
      .action(async (options) => {
        try {
          await this.handleConfigSet(options);
        } catch (error) {
          this.errorHandler.handle(error, { type: 'config_set' });
        }
      });

    configCmd
      .command('export')
      .description('Export Phase 4 configuration')
      .option('-o, --output <file>', 'Output file path')
      .option('--format <format>', 'Export format (json|yaml)', 'json')
      .action(async (options) => {
        try {
          await this.handleConfigExport(options);
        } catch (error) {
          this.errorHandler.handle(error, { type: 'config_export' });
        }
      });

    configCmd
      .command('import')
      .description('Import Phase 4 configuration')
      .requiredOption('-f, --file <file>', 'Configuration file to import')
      .option('--merge', 'Merge with existing configuration')
      .action(async (options) => {
        try {
          await this.handleConfigImport(options);
        } catch (error) {
          this.errorHandler.handle(error, { type: 'config_import' });
        }
      });
  }

  /**
   * Handle Phase 4 config show command
   */
  async handleConfigShow(options) {
    const config = this.phase4.config.getConfig();
    
    if (options.section) {
      const sectionConfig = config[options.section];
      if (!sectionConfig) {
        console.log(`Section '${options.section}' not found`);
        return;
      }
      
      if (options.json) {
        console.log(JSON.stringify(sectionConfig, null, 2));
      } else {
        console.log(`${options.section} Configuration:`);
        console.log(JSON.stringify(sectionConfig, null, 2));
      }
    } else {
      if (options.json) {
        console.log(JSON.stringify(config, null, 2));
      } else {
        const summary = this.phase4.config.getConfigSummary();
        console.log('Configuration Summary:');
        console.log(JSON.stringify(summary, null, 2));
      }
    }
  }

  /**
   * Handle Phase 4 config set command
   */
  async handleConfigSet(options) {
    const updates = {};
    updates[options.section] = {};
    updates[options.section][options.key] = this.parseValue(options.value);
    
    this.phase4.updateConfig(updates);
    console.log(`Configuration updated: ${options.section}.${options.key} = ${options.value}`);
  }

  /**
   * Handle Phase 4 config export command
   */
  async handleConfigExport(options) {
    const exported = this.phase4.config.exportConfig(options.format);
    
    if (options.output) {
      fs.writeFileSync(options.output, exported);
      console.log(`Configuration exported to: ${options.output}`);
    } else {
      console.log(exported);
    }
  }

  /**
   * Handle Phase 4 config import command
   */
  async handleConfigImport(options) {
    const configData = fs.readFileSync(options.file, 'utf8');
    
    this.phase4.config.importConfig(configData, options.format || 'json');
    console.log(`Configuration imported from: ${options.file}`);
  }

  /**
   * Update dashboard with Phase 4 analytics data
   */
  updateDashboardAnalytics(dashboard, metrics) {
    // This would integrate with the dashboard to show analytics widgets
    // Implementation depends on dashboard API
    // For now, this is a placeholder for future integration
  }

  /**
   * Convert report to CSV format
   */
  convertReportToCSV(report) {
    // Simple CSV conversion for tabular data
    const lines = [];
    
    if (report.processProfiles) {
      lines.push('Process ID,Total Slots,Completed Slots,Failed Slots,Success Rate,Average Duration,Performance Score');
      
      Object.entries(report.processProfiles).forEach(([processId, profile]) => {
        lines.push([
          processId,
          profile.totalSlots,
          profile.completedSlots,
          profile.failedSlots,
          profile.successRate,
          profile.averageDuration,
          profile.performanceScore
        ].join(','));
      });
    }
    
    return lines.join('\n');
  }

  /**
   * Convert report to HTML format
   */
  convertReportToHTML(report) {
    // Simple HTML conversion
    let html = '<html><head><title>Hydrate Tokens Analytics Report</title></head><body>';
    html += '<h1>Hydrate Tokens Analytics Report</h1>';
    html += `<p>Generated: ${report.timestamp}</p>`;
    
    if (report.summary) {
      html += '<h2>Summary</h2>';
      html += '<pre>' + JSON.stringify(report.summary, null, 2) + '</pre>';
    }
    
    html += '</body></html>';
    return html;
  }

  /**
   * Format duration in human readable format
   */
  formatDuration(ms) {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    if (ms < 3600000) return `${(ms / 60000).toFixed(1)}m`;
    return `${(ms / 3600000).toFixed(1)}h`;
  }

  /**
   * Format bytes in human readable format
   */
  formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Parse configuration value
   */
  parseValue(value) {
    // Try to parse as JSON first
    try {
      return JSON.parse(value);
    } catch {
      // If not JSON, return as string
      return value;
    }
  }

  /**
   * Display comprehensive help for all commands
   */
  displayDetailedHelp() {
    console.log(`
AO Hydrate Tokens CLI - Phase 4 Enhanced Analytics & Monitoring v2.0.0

USAGE:
  hydrate-tokens <command> [options]

PHASE 4 COMMANDS:
  analytics         Advanced analytics and reporting
    report          Generate comprehensive analytics report
    predict         Predict ETA for process completion
    compare         Compare performance between processes/time periods
    bottlenecks     Analyze performance bottlenecks
  
  export            Export data to various formats
    data            Export analytics data with filtering
    prometheus      Export metrics in Prometheus format
    grafana         Generate Grafana dashboard
  
  optimize          Performance optimization tools
    cleanup         System cleanup and optimization
    memory          Memory optimization and monitoring
    recommendations Get optimization recommendations
  
  monitor           System monitoring and alerting
    status          Show comprehensive system status
    webhook         Test webhook notifications
    alerts          Configure alerting rules
  
  config            Advanced configuration management
    show            Show current configuration
    set             Set configuration values
    export          Export configuration
    import          Import configuration

LEGACY COMMANDS (Enhanced with Phase 4):
  tail              Real-time log monitoring with optional analytics
  analyze           Log analysis with optional advanced features
  dashboard         Interactive dashboard with optional analytics
  export            Data export with extended format support
  help              Display this help information

EXAMPLES:

  # Phase 4 Analytics
  hydrate-tokens analytics report --include-predictions --include-trends
  hydrate-tokens analytics predict --process "proc123" --current 100 --target 200
  hydrate-tokens analytics compare --processes "proc1,proc2,proc3" --metrics duration,successRate
  hydrate-tokens analytics bottlenecks --severity high --format table

  # Phase 4 Export
  hydrate-tokens export data --format prometheus --output metrics.txt
  hydrate-tokens export grafana --dashboard-name "AO Analytics"
  hydrate-tokens export prometheus --push-gateway http://localhost:9091

  # Phase 4 Optimization
  hydrate-tokens optimize cleanup --logs --exports --compress
  hydrate-tokens optimize memory --check --cleanup
  hydrate-tokens optimize recommendations

  # Phase 4 Monitoring
  hydrate-tokens monitor status --detailed
  hydrate-tokens monitor webhook --url http://localhost:8080/webhook --event critical
  hydrate-tokens config show --section analytics --json

  # Enhanced Legacy Commands
  hydrate-tokens tail --dir ./logs --analytics --predictions
  hydrate-tokens analyze --dir ./logs --advanced --predictions --export html
  hydrate-tokens dashboard --dir ./logs --analytics --alerts
  hydrate-tokens export --dir ./logs --format datadog

FILTERING OPTIONS:
  --process <id>          Filter by specific process ID
  --slot-range <min-max>  Filter by slot number range (e.g., 100-200)
  --level <level>         Filter by log level (error, warn, info, debug)
  --search <term>         Search for specific text in log messages
  --time-range <start,end> Filter by time range (ISO format)
  --severity <level>      Filter by severity (low, medium, high, critical)

OUTPUT FORMATS:
  json      JSON format for programmatic processing
  csv       Comma-separated values for spreadsheet import
  html      HTML format for web viewing
  table     Human-readable table format
  prometheus Prometheus metrics format
  datadog   DataDog metrics format
  grafana   Grafana dashboard format

KEYBOARD SHORTCUTS (Dashboard):
  q         Quit
  1-4       Switch between views (Overview, Processes, Errors, Performance)
  r         Refresh display
  Tab       Focus process table
  Ctrl+C    Force quit

For more information, visit: https://github.com/ao-network/hydrate-tokens-cli
    `);
  }

  /**
   * Run the enhanced CLI with Phase 4 integration
   */
  async run() {
    try {
      await this.initialize();
      this.setupCommands();
      
      // Parse command line arguments
      await this.program.parseAsync(process.argv);
      
    } catch (error) {
      this.logger.error(`Enhanced CLI error: ${error.message}`);
      process.exit(1);
    } finally {
      if (this.phase4) {
        await this.phase4.close();
      }
    }
  }
}

// Main execution
if (require.main === module) {
  const cli = new EnhancedCLI();
  cli.run().catch(error => {
    console.error(`Fatal error: ${error.message}`);
    process.exit(1);
  });
}

module.exports = { EnhancedCLI };