/**
 * Log Analyzer for comprehensive log analysis and reporting
 * Provides aggregation, pattern detection, and performance metrics
 */

const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');
const { Logger } = require('../utils/logger');
const { ErrorHandler, ValidationError } = require('../utils/errors');

/**
 * Log Analyzer for comprehensive log analysis
 */
class LogAnalyzer extends EventEmitter {
  constructor(options = {}) {
    super();
    
    this.options = {
      logFiles: options.logFiles || [],
      logDir: options.logDir || './logs',
      outputFormat: options.outputFormat || 'json', // json, csv, summary
      timeRange: options.timeRange || null,
      processIds: options.processIds || [],
      slotRange: options.slotRange || null,
      errorTypes: options.errorTypes || [],
      includeMetrics: options.includeMetrics !== false,
      ...options
    };
    
    this.logger = options.logger || new Logger({
      level: options.logLevel || 'info'
    });
    
    this.errorHandler = new ErrorHandler(this.logger);
    
    // Analysis data
    this.logEntries = [];
    this.analysisResults = {
      summary: {},
      patterns: {},
      metrics: {},
      errors: {},
      performance: {}
    };
    
    this.isAnalyzing = false;
  }
  
  /**
   * Initialize the analyzer
   */
  async initialize() {
    try {
      this.logger.info('Initializing log analyzer...');
      
      // Validate inputs
      if (this.options.logFiles.length === 0 && !this.options.logDir) {
        throw new ValidationError('Either logFiles or logDir must be specified');
      }
      
      // Collect log files
      const logFiles = await this.collectLogFiles();
      
      if (logFiles.length === 0) {
        throw new ValidationError('No log files found for analysis');
      }
      
      this.logger.info(`Found ${logFiles.length} log files for analysis`);
      
      return logFiles;
      
    } catch (error) {
      this.errorHandler.handle(error, { type: 'initialization' });
      throw error;
    }
  }
  
  /**
   * Collect log files
   */
  async collectLogFiles() {
    const logFiles = [];
    
    // Add specified files
    for (const file of this.options.logFiles) {
      if (fs.existsSync(file)) {
        logFiles.push(file);
      } else {
        this.logger.warn(`Log file not found: ${file}`);
      }
    }
    
    // Add files from directory
    if (this.options.logDir && fs.existsSync(this.options.logDir)) {
      const files = fs.readdirSync(this.options.logDir)
        .filter(file => file.endsWith('.log') || file.endsWith('.json'))
        .map(file => path.join(this.options.logDir, file))
        .filter(file => fs.statSync(file).isFile());
      
      logFiles.push(...files);
    }
    
    return [...new Set(logFiles)]; // Remove duplicates
  }
  
  /**
   * Load and parse log files
   */
  async loadLogFiles(logFiles) {
    this.logger.info('Loading log files...');
    
    for (const file of logFiles) {
      try {
        this.logger.debug(`Processing file: ${file}`);
        await this.processLogFile(file);
      } catch (error) {
        this.errorHandler.handle(error, { type: 'file_loading', file });
      }
    }
    
    this.logger.info(`Loaded ${this.logEntries.length} log entries`);
  }
  
  /**
   * Process individual log file
   */
  async processLogFile(filePath) {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n').filter(line => line.trim());
    
    for (const line of lines) {
      try {
        const entry = this.parseLogEntry(line, filePath);
        if (entry && this.shouldIncludeEntry(entry)) {
          this.logEntries.push(entry);
        }
      } catch (error) {
        this.logger.debug(`Failed to parse line: ${line.substring(0, 100)}...`);
      }
    }
  }
  
  /**
   * Parse log entry
   */
  parseLogEntry(line, filePath) {
    try {
      // Try JSON format
      if (line.startsWith('{')) {
        const parsed = JSON.parse(line);
        return {
          ...parsed,
          file: filePath,
          raw: line,
          timestamp: new Date(parsed.timestamp || Date.now()).toISOString()
        };
      }
      
      // Try structured format
      const structuredMatch = line.match(/^(\S+)\s+\[(\w+)\]\s+(.+)$/);
      if (structuredMatch) {
        const [, timestamp, level, message] = structuredMatch;
        return {
          timestamp: new Date(timestamp).toISOString(),
          level: level.toLowerCase(),
          message: message.trim(),
          file: filePath,
          raw: line
        };
      }
      
      // Fallback to plain text
      return {
        timestamp: new Date().toISOString(),
        level: 'info',
        message: line.trim(),
        file: filePath,
        raw: line
      };
      
    } catch (error) {
      return null;
    }
  }
  
  /**
   * Check if entry should be included based on filters
   */
  shouldIncludeEntry(entry) {
    // Time range filter
    if (this.options.timeRange) {
      const entryTime = new Date(entry.timestamp).getTime();
      const [start, end] = this.options.timeRange;
      if (entryTime < start || entryTime > end) {
        return false;
      }
    }
    
    // Process ID filter
    if (this.options.processIds.length > 0) {
      if (!entry.processId || !this.options.processIds.includes(entry.processId)) {
        return false;
      }
    }
    
    // Slot range filter
    if (this.options.slotRange && entry.slot) {
      const [min, max] = this.options.slotRange;
      if (entry.slot < min || entry.slot > max) {
        return false;
      }
    }
    
    // Error types filter
    if (this.options.errorTypes.length > 0) {
      if (!entry.errorType || !this.options.errorTypes.includes(entry.errorType)) {
        return false;
      }
    }
    
    return true;
  }
  
  /**
   * Generate summary analysis
   */
  generateSummary() {
    this.logger.info('Generating summary analysis...');
    
    const summary = {
      totalEntries: this.logEntries.length,
      timeRange: this.getTimeRange(),
      levelDistribution: this.getLevelDistribution(),
      eventDistribution: this.getEventDistribution(),
      processDistribution: this.getProcessDistribution(),
      fileDistribution: this.getFileDistribution()
    };
    
    this.analysisResults.summary = summary;
    return summary;
  }
  
  /**
   * Get time range of log entries
   */
  getTimeRange() {
    if (this.logEntries.length === 0) {
      return { start: null, end: null };
    }
    
    const timestamps = this.logEntries
      .map(entry => new Date(entry.timestamp).getTime())
      .filter(time => !isNaN(time))
      .sort((a, b) => a - b);
    
    return {
      start: timestamps.length > 0 ? new Date(timestamps[0]).toISOString() : null,
      end: timestamps.length > 0 ? new Date(timestamps[timestamps.length - 1]).toISOString() : null,
      duration: timestamps.length > 0 ? timestamps[timestamps.length - 1] - timestamps[0] : 0
    };
  }
  
  /**
   * Get level distribution
   */
  getLevelDistribution() {
    const distribution = {};
    
    this.logEntries.forEach(entry => {
      const level = entry.level || 'unknown';
      distribution[level] = (distribution[level] || 0) + 1;
    });
    
    return distribution;
  }
  
  /**
   * Get event distribution
   */
  getEventDistribution() {
    const distribution = {};
    
    this.logEntries.forEach(entry => {
      const event = entry.event || 'unknown';
      distribution[event] = (distribution[event] || 0) + 1;
    });
    
    return distribution;
  }
  
  /**
   * Get process distribution
   */
  getProcessDistribution() {
    const distribution = {};
    
    this.logEntries.forEach(entry => {
      const processId = entry.processId || 'unknown';
      distribution[processId] = (distribution[processId] || 0) + 1;
    });
    
    return distribution;
  }
  
  /**
   * Get file distribution
   */
  getFileDistribution() {
    const distribution = {};
    
    this.logEntries.forEach(entry => {
      const file = entry.file || 'unknown';
      distribution[file] = (distribution[file] || 0) + 1;
    });
    
    return distribution;
  }
  
  /**
   * Detect error patterns
   */
  detectErrorPatterns() {
    this.logger.info('Detecting error patterns...');
    
    const errorEntries = this.logEntries.filter(entry => 
      entry.level === 'error' || entry.event === 'slot_error'
    );
    
    const patterns = {
      totalErrors: errorEntries.length,
      errorsByType: this.groupBy(errorEntries, 'errorType'),
      errorsByProcess: this.groupBy(errorEntries, 'processId'),
      errorsByTime: this.groupErrorsByTime(errorEntries),
      commonErrorMessages: this.findCommonPatterns(errorEntries, 'error'),
      errorFrequencies: this.calculateErrorFrequencies(errorEntries),
      retryPatterns: this.analyzeRetryPatterns()
    };
    
    this.analysisResults.patterns = patterns;
    return patterns;
  }
  
  /**
   * Group entries by key
   */
  groupBy(entries, key) {
    const groups = {};
    
    entries.forEach(entry => {
      const value = entry[key] || 'unknown';
      groups[value] = (groups[value] || 0) + 1;
    });
    
    return groups;
  }
  
  /**
   * Group errors by time periods
   */
  groupErrorsByTime(errorEntries) {
    const hourly = {};
    const daily = {};
    
    errorEntries.forEach(entry => {
      const date = new Date(entry.timestamp);
      const hourKey = date.toISOString().slice(0, 13); // YYYY-MM-DDTHH
      const dayKey = date.toISOString().slice(0, 10); // YYYY-MM-DD
      
      hourly[hourKey] = (hourly[hourKey] || 0) + 1;
      daily[dayKey] = (daily[dayKey] || 0) + 1;
    });
    
    return { hourly, daily };
  }
  
  /**
   * Find common patterns in messages
   */
  findCommonPatterns(entries, field) {
    const messages = entries
      .map(entry => entry[field])
      .filter(msg => msg && typeof msg === 'string')
      .map(msg => msg.toLowerCase());
    
    const patterns = {};
    
    messages.forEach(message => {
      // Extract common words/phrases
      const words = message.split(/\s+/).filter(word => word.length > 3);
      words.forEach(word => {
        patterns[word] = (patterns[word] || 0) + 1;
      });
    });
    
    // Sort by frequency and return top 10
    return Object.entries(patterns)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 10)
      .reduce((obj, [key, value]) => ({ ...obj, [key]: value }), {});
  }
  
  /**
   * Calculate error frequencies
   */
  calculateErrorFrequencies(errorEntries) {
    if (errorEntries.length === 0) return {};
    
    const timeRange = this.getTimeRange();
    const durationHours = timeRange.duration / (1000 * 60 * 60);
    
    return {
      totalErrors: errorEntries.length,
      errorsPerHour: durationHours > 0 ? errorEntries.length / durationHours : 0,
      errorRate: this.logEntries.length > 0 ? 
        (errorEntries.length / this.logEntries.length) * 100 : 0
    };
  }
  
  /**
   * Analyze retry patterns
   */
  analyzeRetryPatterns() {
    const retryEntries = this.logEntries.filter(entry => 
      entry.event === 'slot_retry'
    );
    
    const patterns = {
      totalRetries: retryEntries.length,
      retriesByProcess: this.groupBy(retryEntries, 'processId'),
      retryAttempts: this.groupBy(retryEntries, 'attempt'),
      averageDelay: this.calculateAverageRetryDelay(retryEntries)
    };
    
    return patterns;
  }
  
  /**
   * Calculate average retry delay
   */
  calculateAverageRetryDelay(retryEntries) {
    if (retryEntries.length === 0) return 0;
    
    const totalDelay = retryEntries
      .filter(entry => entry.delay)
      .reduce((sum, entry) => sum + entry.delay, 0);
    
    const entriesWithDelay = retryEntries.filter(entry => entry.delay).length;
    
    return entriesWithDelay > 0 ? totalDelay / entriesWithDelay : 0;
  }
  
  /**
   * Calculate performance metrics
   */
  calculatePerformanceMetrics() {
    this.logger.info('Calculating performance metrics...');
    
    const slotCompleteEntries = this.logEntries.filter(entry => 
      entry.event === 'slot_complete'
    );
    
    const slotStartEntries = this.logEntries.filter(entry => 
      entry.event === 'slot_start'
    );
    
    const metrics = {
      slotMetrics: this.calculateSlotMetrics(slotCompleteEntries),
      processMetrics: this.calculateProcessMetrics(slotCompleteEntries, slotStartEntries),
      throughputMetrics: this.calculateThroughputMetrics(),
      responseTimeMetrics: this.calculateResponseTimeMetrics(slotCompleteEntries)
    };
    
    this.analysisResults.performance = metrics;
    return metrics;
  }
  
  /**
   * Calculate slot metrics
   */
  calculateSlotMetrics(completeEntries) {
    const metrics = {
      totalSlots: completeEntries.length,
      averageDuration: 0,
      minDuration: Infinity,
      maxDuration: 0,
      durationDistribution: {}
    };
    
    if (completeEntries.length === 0) return metrics;
    
    let totalDuration = 0;
    
    completeEntries.forEach(entry => {
      const duration = entry.duration || 0;
      totalDuration += duration;
      
      metrics.minDuration = Math.min(metrics.minDuration, duration);
      metrics.maxDuration = Math.max(metrics.maxDuration, duration);
      
      // Duration distribution (in 100ms buckets)
      const bucket = Math.floor(duration / 100) * 100;
      metrics.durationDistribution[bucket] = (metrics.durationDistribution[bucket] || 0) + 1;
    });
    
    metrics.averageDuration = totalDuration / completeEntries.length;
    
    if (metrics.minDuration === Infinity) {
      metrics.minDuration = 0;
    }
    
    return metrics;
  }
  
  /**
   * Calculate process metrics
   */
  calculateProcessMetrics(completeEntries, startEntries) {
    const processMetrics = {};
    
    // Initialize process metrics
    startEntries.forEach(entry => {
      const processId = entry.processId;
      if (!processMetrics[processId]) {
        processMetrics[processId] = {
          totalSlots: 0,
          completedSlots: 0,
          failedSlots: 0,
          totalDuration: 0,
          averageDuration: 0,
          minDuration: Infinity,
          maxDuration: 0
        };
      }
      processMetrics[processId].totalSlots++;
    });
    
    // Update with completion data
    completeEntries.forEach(entry => {
      const processId = entry.processId;
      if (processMetrics[processId]) {
        processMetrics[processId].completedSlots++;
        const duration = entry.duration || 0;
        processMetrics[processId].totalDuration += duration;
        processMetrics[processId].minDuration = Math.min(processMetrics[processId].minDuration, duration);
        processMetrics[processId].maxDuration = Math.max(processMetrics[processId].maxDuration, duration);
      }
    });
    
    // Calculate averages and success rates
    Object.keys(processMetrics).forEach(processId => {
      const metrics = processMetrics[processId];
      metrics.averageDuration = metrics.completedSlots > 0 ? 
        metrics.totalDuration / metrics.completedSlots : 0;
      metrics.successRate = metrics.totalSlots > 0 ? 
        (metrics.completedSlots / metrics.totalSlots) * 100 : 0;
      
      if (metrics.minDuration === Infinity) {
        metrics.minDuration = 0;
      }
    });
    
    return processMetrics;
  }
  
  /**
   * Calculate throughput metrics
   */
  calculateThroughputMetrics() {
    const timeRange = this.getTimeRange();
    const durationHours = timeRange.duration / (1000 * 60 * 60);
    
    const slotCompleteEntries = this.logEntries.filter(entry => 
      entry.event === 'slot_complete'
    );
    
    return {
      slotsPerHour: durationHours > 0 ? slotCompleteEntries.length / durationHours : 0,
      totalSlots: slotCompleteEntries.length,
      analysisDuration: timeRange.duration
    };
  }
  
  /**
   * Calculate response time metrics
   */
  calculateResponseTimeMetrics(completeEntries) {
    const responseTimes = completeEntries
      .map(entry => entry.duration || 0)
      .filter(duration => duration > 0)
      .sort((a, b) => a - b);
    
    if (responseTimes.length === 0) {
      return {
        average: 0,
        median: 0,
        p95: 0,
        p99: 0,
        min: 0,
        max: 0
      };
    }
    
    const percentile = (arr, p) => {
      const index = Math.ceil(arr.length * p) - 1;
      return arr[Math.max(0, index)];
    };
    
    return {
      average: responseTimes.reduce((sum, time) => sum + time, 0) / responseTimes.length,
      median: percentile(responseTimes, 0.5),
      p95: percentile(responseTimes, 0.95),
      p99: percentile(responseTimes, 0.99),
      min: responseTimes[0],
      max: responseTimes[responseTimes.length - 1]
    };
  }
  
  /**
   * Run complete analysis
   */
  async analyze() {
    try {
      this.isAnalyzing = true;
      this.logger.info('Starting log analysis...');
      
      const startTime = Date.now();
      
      // Initialize and load data
      const logFiles = await this.initialize();
      await this.loadLogFiles(logFiles);
      
      if (this.logEntries.length === 0) {
        this.logger.warn('No log entries found for analysis');
        return this.generateEmptyResults();
      }
      
      // Perform analyses
      this.generateSummary();
      this.detectErrorPatterns();
      this.calculatePerformanceMetrics();
      
      const duration = Date.now() - startTime;
      this.analysisResults.analysisDuration = duration;
      
      this.logger.info(`Analysis completed in ${duration}ms`);
      
      return this.analysisResults;
      
    } catch (error) {
      this.errorHandler.handle(error, { type: 'analysis' });
      throw error;
    } finally {
      this.isAnalyzing = false;
    }
  }
  
  /**
   * Generate empty results
   */
  generateEmptyResults() {
    return {
      summary: { totalEntries: 0 },
      patterns: { totalErrors: 0 },
      metrics: {},
      errors: {},
      performance: {},
      analysisDuration: 0
    };
  }
  
  /**
   * Export analysis results
   */
  exportResults(format = null) {
    const exportFormat = format || this.options.outputFormat;
    
    switch (exportFormat) {
      case 'json':
        return JSON.stringify(this.analysisResults, null, 2);
      
      case 'csv':
        return this.exportToCsv();
      
      case 'summary':
        return this.generateSummaryReport();
      
      default:
        throw new Error(`Unsupported export format: ${exportFormat}`);
    }
  }
  
  /**
   * Export to CSV
   */
  exportToCsv() {
    const entries = this.logEntries;
    if (entries.length === 0) return '';
    
    const headers = Object.keys(entries[0]).filter(key => key !== 'raw');
    const csv = [headers.join(',')];
    
    entries.forEach(entry => {
      const row = headers.map(header => {
        const value = entry[header];
        return typeof value === 'string' && value.includes(',') ? 
          `"${value.replace(/"/g, '""')}"` : value;
      });
      csv.push(row.join(','));
    });
    
    return csv.join('\n');
  }
  
  /**
   * Generate summary report
   */
  generateSummaryReport() {
    const summary = this.analysisResults.summary;
    const patterns = this.analysisResults.patterns;
    const performance = this.analysisResults.performance;
    
    let report = '=== Log Analysis Summary Report ===\n\n';
    
    // Basic summary
    report += `Total Entries: ${summary.totalEntries}\n`;
    report += `Time Range: ${summary.timeRange.start} to ${summary.timeRange.end}\n`;
    report += `Duration: ${Math.round(summary.timeRange.duration / (1000 * 60))} minutes\n\n`;
    
    // Error summary
    report += `Total Errors: ${patterns.totalErrors}\n`;
    report += `Error Rate: ${((patterns.totalErrors / summary.totalEntries) * 100).toFixed(2)}%\n\n`;
    
    // Performance summary
    if (performance.slotMetrics) {
      report += `Average Slot Duration: ${performance.slotMetrics.averageDuration.toFixed(2)}ms\n`;
      report += `Slots Per Hour: ${performance.throughputMetrics.slotsPerHour.toFixed(2)}\n\n`;
    }
    
    // Top errors by process
    if (Object.keys(patterns.errorsByProcess).length > 0) {
      report += 'Top Processes by Error Count:\n';
      Object.entries(patterns.errorsByProcess)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 5)
        .forEach(([process, count]) => {
          report += `  ${process}: ${count} errors\n`;
        });
      report += '\n';
    }
    
    // Top error messages
    if (Object.keys(patterns.commonErrorMessages).length > 0) {
      report += 'Most Common Error Messages:\n';
      Object.entries(patterns.commonErrorMessages)
        .slice(0, 5)
        .forEach(([message, count]) => {
          report += `  "${message}": ${count} occurrences\n`;
        });
    }
    
    return report;
  }
}

module.exports = { LogAnalyzer };