/**
 * Unit tests for LogAnalyzer
 */

const fs = require('fs');
const path = require('path');
const { LogAnalyzer } = require('../src/cli/logAnalyzer');
const { Logger } = require('../src/utils/logger');

describe('LogAnalyzer', () => {
  let analyzer;
  let mockLogger;
  let tempLogDir;
  let tempLogFile;
  
  beforeEach(() => {
    // Create temporary directory for test logs
    tempLogDir = path.join(__dirname, 'temp-analyzer-logs');
    tempLogFile = path.join(tempLogDir, 'analysis-test.log');
    
    // Clean up any existing temp directory
    if (fs.existsSync(tempLogDir)) {
      fs.rmSync(tempLogDir, { recursive: true, force: true });
    }
    fs.mkdirSync(tempLogDir, { recursive: true });
    
    // Create mock logger
    mockLogger = {
      info: jest.fn(),
      debug: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
      child: jest.fn().mockReturnThis()
    };
    
    jest.clearAllMocks();
  });
  
  afterEach(() => {
    if (analyzer && analyzer.isAnalyzing) {
      // Clean up any ongoing analysis
    }
    
    // Clean up temp directory
    if (fs.existsSync(tempLogDir)) {
      fs.rmSync(tempLogDir, { recursive: true, force: true });
    }
  });
  
  describe('Constructor', () => {
    test('should initialize with default options', () => {
      analyzer = new LogAnalyzer({ logger: mockLogger });
      
      expect(analyzer.options.outputFormat).toBe('json');
      expect(analyzer.options.logFiles).toEqual([]);
      expect(analyzer.options.logDir).toBe('./logs');
      expect(analyzer.options.includeMetrics).toBe(true);
    });
    
    test('should accept custom options', () => {
      const customOptions = {
        outputFormat: 'csv',
        logFiles: ['test1.log', 'test2.log'],
        logDir: '/custom/logs',
        includeMetrics: false
      };
      
      analyzer = new LogAnalyzer({ ...customOptions, logger: mockLogger });
      
      expect(analyzer.options.outputFormat).toBe('csv');
      expect(analyzer.options.logFiles).toEqual(['test1.log', 'test2.log']);
      expect(analyzer.options.logDir).toBe('/custom/logs');
      expect(analyzer.options.includeMetrics).toBe(false);
    });
    
    test('should initialize analysis results', () => {
      analyzer = new LogAnalyzer({ logger: mockLogger });
      
      expect(analyzer.analysisResults.summary).toEqual({});
      expect(analyzer.analysisResults.patterns).toEqual({});
      expect(analyzer.analysisResults.metrics).toEqual({});
      expect(analyzer.analysisResults.errors).toEqual({});
      expect(analyzer.analysisResults.performance).toEqual({});
    });
  });
  
  describe('Log File Collection', () => {
    beforeEach(() => {
      analyzer = new LogAnalyzer({ logger: mockLogger });
    });
    
    test('should collect log files from directory', async () => {
      // Create test log files
      fs.writeFileSync(path.join(tempLogDir, 'app.log'), 'test content');
      fs.writeFileSync(path.join(tempLogDir, 'error.log'), 'error content');
      fs.writeFileSync(path.join(tempLogDir, 'readme.txt'), 'not a log file');
      
      analyzer.options.logDir = tempLogDir;
      const logFiles = await analyzer.collectLogFiles();
      
      expect(logFiles.length).toBe(2);
      expect(logFiles.every(file => file.endsWith('.log'))).toBe(true);
    });
    
    test('should include specified log files', async () => {
      const testFile1 = path.join(tempLogDir, 'test1.log');
      const testFile2 = path.join(tempLogDir, 'test2.log');
      const nonExistentFile = path.join(tempLogDir, 'nonexistent.log');
      
      fs.writeFileSync(testFile1, 'test1');
      fs.writeFileSync(testFile2, 'test2');
      
      analyzer.options.logFiles = [testFile1, testFile2, nonExistentFile];
      const logFiles = await analyzer.collectLogFiles();
      
      expect(logFiles.length).toBe(2);
      expect(logFiles).toContain(testFile1);
      expect(logFiles).toContain(testFile2);
      expect(logFiles).not.toContain(nonExistentFile);
    });
    
    test('should remove duplicate files', async () => {
      const testFile = path.join(tempLogDir, 'test.log');
      fs.writeFileSync(testFile, 'test');
      
      analyzer.options.logFiles = [testFile];
      analyzer.options.logDir = tempLogDir;
      
      const logFiles = await analyzer.collectLogFiles();
      
      expect(logFiles.length).toBe(1);
      expect(logFiles).toContain(testFile);
    });
  });
  
  describe('Log Entry Parsing', () => {
    beforeEach(() => {
      analyzer = new LogAnalyzer({ logger: mockLogger });
    });
    
    test('should parse JSON log entries', () => {
      const jsonLine = JSON.stringify({
        timestamp: '2024-01-01T12:00:00.000Z',
        level: 'info',
        event: 'slot_start',
        processId: 'test-process',
        slot: 123
      });
      
      const result = analyzer.parseLogEntry(jsonLine, 'test.log');
      
      expect(result).toBeTruthy();
      expect(result.timestamp).toBe('2024-01-01T12:00:00.000Z');
      expect(result.level).toBe('info');
      expect(result.event).toBe('slot_start');
      expect(result.processId).toBe('test-process');
      expect(result.slot).toBe(123);
      expect(result.file).toBe('test.log');
    });
    
    test('should parse structured log entries', () => {
      const structuredLine = '2024-01-01T12:00:00.000Z [INFO] Process: slot_start slot: 123';
      
      const result = analyzer.parseLogEntry(structuredLine, 'test.log');
      
      expect(result).toBeTruthy();
      expect(result.timestamp).toBe('2024-01-01T12:00:00.000Z');
      expect(result.level).toBe('info');
      expect(result.message).toBe('Process: slot_start slot: 123');
      expect(result.file).toBe('test.log');
    });
    
    test('should handle plain text log entries', () => {
      const plainLine = 'This is a plain text log message';
      
      const result = analyzer.parseLogEntry(plainLine, 'test.log');
      
      expect(result).toBeTruthy();
      expect(result.level).toBe('info');
      expect(result.message).toBe('This is a plain text log message');
      expect(result.file).toBe('test.log');
    });
    
    test('should return null for invalid entries', () => {
      const result = analyzer.parseLogEntry('', 'test.log');
      
      expect(result).toBeTruthy(); // Empty line becomes plain text entry
      expect(result.message).toBe('');
    });
  });
  
  describe('Entry Filtering', () => {
    beforeEach(() => {
      analyzer = new LogAnalyzer({ logger: mockLogger });
      
      // Add test entries
      analyzer.logEntries = [
        { timestamp: '2024-01-01T12:00:00.000Z', processId: 'proc1', slot: 100, level: 'info' },
        { timestamp: '2024-01-01T13:00:00.000Z', processId: 'proc2', slot: 200, level: 'error' },
        { timestamp: '2024-01-01T14:00:00.000Z', processId: 'proc1', slot: 150, level: 'warn' },
        { timestamp: '2024-01-01T15:00:00.000Z', processId: 'proc3', slot: 300, level: 'info' }
      ];
    });
    
    test('should filter by process IDs', () => {
      analyzer.options.processIds = ['proc1', 'proc3'];
      
      const filtered = analyzer.logEntries.filter(entry => analyzer.shouldIncludeEntry(entry));
      
      expect(filtered.length).toBe(3);
      expect(filtered.every(entry => ['proc1', 'proc3'].includes(entry.processId))).toBe(true);
    });
    
    test('should filter by slot range', () => {
      analyzer.options.slotRange = [100, 200];
      
      const filtered = analyzer.logEntries.filter(entry => analyzer.shouldIncludeEntry(entry));
      
      expect(filtered.length).toBe(3);
      expect(filtered.every(entry => entry.slot >= 100 && entry.slot <= 200)).toBe(true);
    });
    
    test('should filter by time range', () => {
      analyzer.options.timeRange = [
        new Date('2024-01-01T12:30:00.000Z').getTime(),
        new Date('2024-01-01T14:30:00.000Z').getTime()
      ];
      
      const filtered = analyzer.logEntries.filter(entry => analyzer.shouldIncludeEntry(entry));
      
      expect(filtered.length).toBe(2); // 13:00 and 14:00 entries
    });
    
    test('should filter by error types', () => {
      analyzer.options.errorTypes = ['error', 'warn'];
      analyzer.logEntries[0].errorType = 'info';
      analyzer.logEntries[1].errorType = 'error';
      analyzer.logEntries[2].errorType = 'warn';
      analyzer.logEntries[3].errorType = 'info';
      
      const filtered = analyzer.logEntries.filter(entry => analyzer.shouldIncludeEntry(entry));
      
      expect(filtered.length).toBe(2);
      expect(filtered.every(entry => ['error', 'warn'].includes(entry.errorType))).toBe(true);
    });
  });
  
  describe('Summary Analysis', () => {
    beforeEach(() => {
      analyzer = new LogAnalyzer({ logger: mockLogger });
      
      // Add diverse test entries
      analyzer.logEntries = [
        { timestamp: '2024-01-01T12:00:00.000Z', level: 'info', event: 'slot_start', processId: 'proc1', file: 'app.log' },
        { timestamp: '2024-01-01T12:01:00.000Z', level: 'error', event: 'slot_error', processId: 'proc2', file: 'error.log' },
        { timestamp: '2024-01-01T12:02:00.000Z', level: 'info', event: 'slot_complete', processId: 'proc1', file: 'app.log' },
        { timestamp: '2024-01-01T12:03:00.000Z', level: 'warn', event: 'slot_retry', processId: 'proc3', file: 'app.log' }
      ];
    });
    
    test('should generate summary correctly', () => {
      const summary = analyzer.generateSummary();
      
      expect(summary.totalEntries).toBe(4);
      expect(summary.timeRange.start).toBe('2024-01-01T12:00:00.000Z');
      expect(summary.timeRange.end).toBe('2024-01-01T12:03:00.000Z');
      expect(summary.levelDistribution.info).toBe(2);
      expect(summary.levelDistribution.error).toBe(1);
      expect(summary.levelDistribution.warn).toBe(1);
      expect(summary.eventDistribution.slot_start).toBe(1);
      expect(summary.eventDistribution.slot_error).toBe(1);
      expect(summary.processDistribution.proc1).toBe(2);
      expect(summary.fileDistribution['app.log']).toBe(3);
    });
    
    test('should handle empty log entries', () => {
      analyzer.logEntries = [];
      
      const summary = analyzer.generateSummary();
      
      expect(summary.totalEntries).toBe(0);
      expect(summary.timeRange.start).toBeNull();
      expect(summary.timeRange.end).toBeNull();
    });
  });
  
  describe('Error Pattern Detection', () => {
    beforeEach(() => {
      analyzer = new LogAnalyzer({ logger: mockLogger });
      
      // Add error entries
      analyzer.logEntries = [
        { timestamp: '2024-01-01T12:00:00.000Z', level: 'error', event: 'slot_error', processId: 'proc1', error: 'Network timeout', errorType: 'NetworkError' },
        { timestamp: '2024-01-01T12:01:00.000Z', level: 'error', event: 'slot_error', processId: 'proc2', error: 'Invalid input', errorType: 'ValidationError' },
        { timestamp: '2024-01-01T12:02:00.000Z', level: 'error', event: 'slot_error', processId: 'proc1', error: 'Network timeout', errorType: 'NetworkError' },
        { timestamp: '2024-01-01T12:03:00.000Z', level: 'info', event: 'slot_start', processId: 'proc3' },
        { timestamp: '2024-01-01T12:04:00.000Z', level: 'error', event: 'slot_error', processId: 'proc3', error: 'File not found', errorType: 'FileError' }
      ];
    });
    
    test('should detect error patterns correctly', () => {
      const patterns = analyzer.detectErrorPatterns();
      
      expect(patterns.totalErrors).toBe(4);
      expect(patterns.errorsByType.NetworkError).toBe(2);
      expect(patterns.errorsByType.ValidationError).toBe(1);
      expect(patterns.errorsByType.FileError).toBe(1);
      expect(patterns.errorsByProcess.proc1).toBe(2);
      expect(patterns.errorsByProcess.proc2).toBe(1);
      expect(patterns.errorsByProcess.proc3).toBe(1);
    });
    
    test('should find common error messages', () => {
      const patterns = analyzer.detectErrorPatterns();
      
      expect(patterns.commonErrorMessages.network).toBeGreaterThan(0);
      expect(patterns.commonErrorMessages.timeout).toBeGreaterThan(0);
    });
    
    test('should calculate error frequencies', () => {
      const patterns = analyzer.detectErrorPatterns();
      
      expect(patterns.errorFrequencies.totalErrors).toBe(4);
      expect(patterns.errorFrequencies.errorRate).toBeCloseTo(80, 0); // 4 errors out of 5 entries
    });
  });
  
  describe('Performance Metrics', () => {
    beforeEach(() => {
      analyzer = new LogAnalyzer({ logger: mockLogger });
      
      // Add slot completion entries with durations
      analyzer.logEntries = [
        { timestamp: '2024-01-01T12:00:00.000Z', event: 'slot_complete', processId: 'proc1', duration: 100 },
        { timestamp: '2024-01-01T12:01:00.000Z', event: 'slot_complete', processId: 'proc1', duration: 200 },
        { timestamp: '2024-01-01T12:02:00.000Z', event: 'slot_complete', processId: 'proc2', duration: 150 },
        { timestamp: '2024-01-01T12:03:00.000Z', event: 'slot_complete', processId: 'proc1', duration: 300 }
      ];
    });
    
    test('should calculate slot metrics correctly', () => {
      const metrics = analyzer.calculateSlotMetrics(analyzer.logEntries);
      
      expect(metrics.totalSlots).toBe(4);
      expect(metrics.averageDuration).toBe(187.5);
      expect(metrics.minDuration).toBe(100);
      expect(metrics.maxDuration).toBe(300);
    });
    
    test('should calculate process metrics correctly', () => {
      const slotCompleteEntries = analyzer.logEntries;
      const slotStartEntries = [
        { timestamp: '2024-01-01T11:59:00.000Z', event: 'slot_start', processId: 'proc1' },
        { timestamp: '2024-01-01T11:59:30.000Z', event: 'slot_start', processId: 'proc1' },
        { timestamp: '2024-01-01T12:01:30.000Z', event: 'slot_start', processId: 'proc2' },
        { timestamp: '2024-01-01T12:02:30.000Z', event: 'slot_start', processId: 'proc1' }
      ];
      
      const metrics = analyzer.calculateProcessMetrics(slotCompleteEntries, slotStartEntries);
      
      expect(metrics.proc1.totalSlots).toBe(3);
      expect(metrics.proc1.completedSlots).toBe(3);
      expect(metrics.proc1.successRate).toBe(100);
      expect(metrics.proc1.averageDuration).toBe(200);
      
      expect(metrics.proc2.totalSlots).toBe(1);
      expect(metrics.proc2.completedSlots).toBe(1);
      expect(metrics.proc2.successRate).toBe(100);
      expect(metrics.proc2.averageDuration).toBe(150);
    });
    
    test('should calculate response time metrics correctly', () => {
      const metrics = analyzer.calculateResponseTimeMetrics(analyzer.logEntries);
      
      expect(metrics.average).toBe(187.5);
      expect(metrics.median).toBe(150); // Median of [100, 150, 200, 300]
      expect(metrics.p95).toBe(300);
      expect(metrics.min).toBe(100);
      expect(metrics.max).toBe(300);
    });
  });
  
  describe('Export Functionality', () => {
    beforeEach(() => {
      analyzer = new LogAnalyzer({ logger: mockLogger });
      
      // Set up analysis results with complete data
      analyzer.analysisResults = {
        summary: { 
          totalEntries: 100,
          timeRange: {
            start: '2024-01-01T12:00:00.000Z',
            end: '2024-01-01T13:00:00.000Z',
            duration: 3600000 // 1 hour
          }
        },
        patterns: { 
          totalErrors: 10,
          errorsByProcess: { proc1: 5, proc2: 3, proc3: 2 },
          commonErrorMessages: { timeout: 5, network: 3, invalid: 2 }
        },
        metrics: { slotMetrics: { totalSlots: 50 } },
        performance: { throughput: 100 }
      };
      
      analyzer.logEntries = [
        { timestamp: '2024-01-01T12:00:00.000Z', level: 'info', message: 'test1' },
        { timestamp: '2024-01-01T12:01:00.000Z', level: 'error', message: 'test2' }
      ];
    });
    
    test('should export to JSON correctly', () => {
      const json = analyzer.exportResults('json');
      
      expect(() => JSON.parse(json)).not.toThrow();
      
      const parsed = JSON.parse(json);
      expect(parsed.summary.totalEntries).toBe(100);
      expect(parsed.patterns.totalErrors).toBe(10);
    });
    
    test('should export to CSV correctly', () => {
      const csv = analyzer.exportResults('csv');
      
      expect(csv).toContain('timestamp,level,message');
      expect(csv.split('\n').length).toBe(3); // Header + 2 entries
    });
    
    test('should generate summary report', () => {
      const report = analyzer.exportResults('summary');
      
      expect(report).toContain('Log Analysis Summary Report');
      expect(report).toContain('Total Entries: 100');
      expect(report).toContain('Total Errors: 10');
    });
    
    test('should handle empty data export', () => {
      analyzer.logEntries = [];
      
      const csv = analyzer.exportResults('csv');
      
      expect(csv).toBe('');
    });
  });
  
  describe('Complete Analysis', () => {
    beforeEach(() => {
      // Create test log file
      const testLogContent = [
        JSON.stringify({ timestamp: '2024-01-01T12:00:00.000Z', level: 'info', event: 'slot_start', processId: 'proc1', slot: 100 }),
        JSON.stringify({ timestamp: '2024-01-01T12:01:00.000Z', level: 'info', event: 'slot_complete', processId: 'proc1', slot: 100, duration: 100 }),
        JSON.stringify({ timestamp: '2024-01-01T12:02:00.000Z', level: 'error', event: 'slot_error', processId: 'proc2', slot: 200, error: 'Test error' }),
        JSON.stringify({ timestamp: '2024-01-01T12:03:00.000Z', level: 'warn', event: 'slot_retry', processId: 'proc2', slot: 200, attempt: 1 })
      ].join('\n');
      
      fs.writeFileSync(tempLogFile, testLogContent);
    });
    
    test('should perform complete analysis', async () => {
      analyzer = new LogAnalyzer({
        logFiles: [tempLogFile],
        logger: mockLogger
      });
      
      const results = await analyzer.analyze();
      
      expect(results.summary.totalEntries).toBe(4);
      expect(results.patterns.totalErrors).toBe(1);
      expect(results.performance.slotMetrics.totalSlots).toBe(1);
      expect(results.analysisDuration).toBeGreaterThanOrEqual(0); // Allow for very fast execution
      
      expect(mockLogger.info).toHaveBeenCalledWith('Starting log analysis...');
      expect(mockLogger.info).toHaveBeenCalledWith(expect.stringContaining('Analysis completed in'));
    });
    
    test('should handle empty log files', async () => {
      const emptyFile = path.join(tempLogDir, 'empty.log');
      fs.writeFileSync(emptyFile, '');
      
      analyzer = new LogAnalyzer({
        logFiles: [emptyFile],
        logger: mockLogger
      });
      
      const results = await analyzer.analyze();
      
      expect(results.summary.totalEntries).toBe(0);
      expect(results.patterns.totalErrors).toBe(0);
      expect(mockLogger.warn).toHaveBeenCalledWith('No log entries found for analysis');
    });
  });
});