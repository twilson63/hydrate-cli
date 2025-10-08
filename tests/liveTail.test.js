/**
 * Unit tests for LiveTail CLI tool
 */

const fs = require('fs');
const path = require('path');
const { LiveTail } = require('../src/cli/liveTail');
const { Logger } = require('../src/utils/logger');

describe('LiveTail', () => {
  let liveTail;
  let mockLogger;
  let tempLogDir;
  let tempLogFile;
  
  beforeEach(() => {
    // Create temporary directory for test logs
    tempLogDir = path.join(__dirname, 'temp-live-tail-logs');
    tempLogFile = path.join(tempLogDir, 'test.log');
    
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
      slotStart: jest.fn(),
      slotProgress: jest.fn(),
      slotComplete: jest.fn(),
      slotError: jest.fn(),
      child: jest.fn().mockReturnThis()
    };
    
    jest.clearAllMocks();
  });
  
  afterEach(() => {
    if (liveTail && liveTail.stop) {
      liveTail.stop(false); // Don't exit process in tests
    }
    
    // Clean up temp directory
    if (fs.existsSync(tempLogDir)) {
      fs.rmSync(tempLogDir, { recursive: true, force: true });
    }
  });
  
  describe('Constructor', () => {
    test('should initialize with default options', () => {
      liveTail = new LiveTail({ logger: mockLogger });
      
      expect(liveTail.options.format).toBe('simple');
      expect(liveTail.options.follow).toBe(true);
      expect(liveTail.options.tailLines).toBe(100);
      expect(liveTail.options.refreshInterval).toBe(1000);
      expect(liveTail.options.colors).toBe(true);
      expect(liveTail.options.showStats).toBe(true);
    });
    
    test('should accept custom options', () => {
      const customOptions = {
        format: 'json',
        follow: false,
        tailLines: 50,
        refreshInterval: 500,
        colors: false,
        showStats: false
      };
      
      liveTail = new LiveTail({ ...customOptions, logger: mockLogger });
      
      expect(liveTail.options.format).toBe('json');
      expect(liveTail.options.follow).toBe(false);
      expect(liveTail.options.tailLines).toBe(50);
      expect(liveTail.options.refreshInterval).toBe(500);
      expect(liveTail.options.colors).toBe(false);
      expect(liveTail.options.showStats).toBe(false);
    });
    
    test('should initialize statistics', () => {
      liveTail = new LiveTail({ logger: mockLogger });
      
      expect(liveTail.stats.totalLines).toBe(0);
      expect(liveTail.stats.errorLines).toBe(0);
      expect(liveTail.stats.startTime).toBeDefined();
    });
    
    test('should initialize filters', () => {
      liveTail = new LiveTail({ logger: mockLogger });
      
      expect(liveTail.activeFilters.processId).toBeNull();
      expect(liveTail.activeFilters.slotRange).toBeNull();
      expect(liveTail.activeFilters.errorTypes).toEqual([]);
      expect(liveTail.activeFilters.searchTerm).toBeNull();
      expect(liveTail.activeFilters.level).toBeNull();
    });
  });
  
  describe('Log Parsing', () => {
    beforeEach(() => {
      liveTail = new LiveTail({ logger: mockLogger });
    });
    
    test('should parse JSON log entries', () => {
      const jsonLine = JSON.stringify({
        timestamp: '2024-01-01T12:00:00.000Z',
        level: 'info',
        event: 'slot_start',
        processId: 'test-process',
        slot: 123
      });
      
      const result = liveTail.parseLogLine(jsonLine, 'test.log');
      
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
      
      const result = liveTail.parseLogLine(structuredLine, 'test.log');
      
      expect(result).toBeTruthy();
      expect(result.timestamp).toBe('2024-01-01T12:00:00.000Z');
      expect(result.level).toBe('info');
      expect(result.message).toBe('Process: slot_start slot: 123');
      expect(result.file).toBe('test.log');
    });
    
    test('should handle plain text log entries', () => {
      const plainLine = 'This is a plain text log message';
      
      const result = liveTail.parseLogLine(plainLine, 'test.log');
      
      expect(result).toBeTruthy();
      expect(result.level).toBe('info');
      expect(result.message).toBe('This is a plain text log message');
      expect(result.file).toBe('test.log');
    });
    
    test('should return null for invalid JSON', () => {
      const invalidJson = '{"invalid": json}';
      
      const result = liveTail.parseLogLine(invalidJson, 'test.log');
      
      expect(result).toBeNull(); // Invalid JSON should return null
    });
    
    test('should handle empty lines', () => {
      const result = liveTail.parseLogLine('', 'test.log');
      
      expect(result).toBeTruthy(); // Empty line becomes plain text entry
      expect(result.message).toBe('');
      expect(result.level).toBe('info');
    });
  });
  
  describe('Filtering', () => {
    beforeEach(() => {
      liveTail = new LiveTail({ logger: mockLogger });
      
      // Add some test entries to buffer
      liveTail.logBuffer = [
        { processId: 'proc1', slot: 100, level: 'info', event: 'slot_start', message: 'test1' },
        { processId: 'proc2', slot: 200, level: 'error', event: 'slot_error', message: 'test2' },
        { processId: 'proc1', slot: 150, level: 'info', event: 'slot_complete', message: 'test3' },
        { processId: 'proc3', slot: 300, level: 'warn', event: 'slot_retry', message: 'test4' }
      ];
    });
    
    test('should filter by process ID', () => {
      liveTail.setFilter('processId', 'proc1');
      
      const filtered = liveTail.getFilteredEntries();
      
      expect(filtered.length).toBe(2);
      expect(filtered.every(entry => entry.processId === 'proc1')).toBe(true);
    });
    
    test('should filter by slot range', () => {
      liveTail.setFilter('slotRange', [100, 200]);
      
      const filtered = liveTail.getFilteredEntries();
      
      expect(filtered.length).toBe(3);
      expect(filtered.every(entry => entry.slot >= 100 && entry.slot <= 200)).toBe(true);
    });
    
    test('should filter by search term', () => {
      liveTail.setFilter('searchTerm', 'test2');
      
      const filtered = liveTail.getFilteredEntries();
      
      expect(filtered.length).toBe(1);
      expect(filtered[0].message).toBe('test2');
    });
    
    test('should filter by level', () => {
      liveTail.setFilter('level', 'error');
      
      const filtered = liveTail.getFilteredEntries();
      
      expect(filtered.length).toBe(1);
      expect(filtered[0].level).toBe('error');
    });
    
    test('should apply multiple filters', () => {
      liveTail.setFilter('processId', 'proc1');
      liveTail.setFilter('level', 'info');
      
      const filtered = liveTail.getFilteredEntries();
      
      expect(filtered.length).toBe(2);
      expect(filtered.every(entry => entry.processId === 'proc1' && entry.level === 'info')).toBe(true);
    });
    
    test('should clear filters', () => {
      liveTail.setFilter('processId', 'proc1');
      liveTail.clearFilter('processId');
      
      const filtered = liveTail.getFilteredEntries();
      
      expect(filtered.length).toBe(4); // All entries
    });
    
    test('should clear all filters', () => {
      liveTail.setFilter('processId', 'proc1');
      liveTail.setFilter('level', 'info');
      liveTail.clearAllFilters();
      
      const filtered = liveTail.getFilteredEntries();
      
      expect(filtered.length).toBe(4); // All entries
    });
  });
  
  describe('Statistics', () => {
    beforeEach(() => {
      liveTail = new LiveTail({ logger: mockLogger });
    });
    
    test('should update statistics correctly', () => {
      const entry1 = { level: 'info' };
      const entry2 = { level: 'error' };
      const entry3 = { level: 'warn' };
      const entry4 = { level: 'debug' };
      
      liveTail.updateStats(entry1);
      liveTail.updateStats(entry2);
      liveTail.updateStats(entry3);
      liveTail.updateStats(entry4);
      
      expect(liveTail.stats.totalLines).toBe(4);
      expect(liveTail.stats.infoLines).toBe(1);
      expect(liveTail.stats.errorLines).toBe(1);
      expect(liveTail.stats.warningLines).toBe(1);
      expect(liveTail.stats.debugLines).toBe(1);
    });
  });
  
  describe('File Operations', () => {
    beforeEach(() => {
      liveTail = new LiveTail({ 
        logDir: tempLogDir,
        logger: mockLogger 
      });
    });
    
    test('should get log files from directory', async () => {
      // Create test log files
      fs.writeFileSync(path.join(tempLogDir, 'app.log'), 'test content');
      fs.writeFileSync(path.join(tempLogDir, 'error.log'), 'error content');
      fs.writeFileSync(path.join(tempLogDir, 'readme.txt'), 'not a log file');
      
      const logFiles = liveTail.getLogFiles();
      
      expect(logFiles.length).toBe(2);
      expect(logFiles.every(file => file.endsWith('.log'))).toBe(true);
    });
    
    test('should handle missing directory gracefully', () => {
      liveTail.options.logDir = '/nonexistent/directory';
      
      const logFiles = liveTail.getLogFiles();
      
      expect(logFiles).toEqual([]);
    });
    
    test('should process log file correctly', async () => {
      const testContent = [
        JSON.stringify({ timestamp: '2024-01-01T12:00:00.000Z', level: 'info', message: 'test1' }),
        JSON.stringify({ timestamp: '2024-01-01T12:01:00.000Z', level: 'error', message: 'test2' }),
        '' // Empty line
      ].join('\n');
      
      fs.writeFileSync(tempLogFile, testContent);
      
      await liveTail.processLogFile(tempLogFile);
      
      expect(liveTail.logBuffer.length).toBe(2);
      expect(liveTail.stats.totalLines).toBe(2);
    });
  });
  
  describe('Export Functionality', () => {
    beforeEach(() => {
      liveTail = new LiveTail({ logger: mockLogger });
      
      // Add test entries
      liveTail.logBuffer = [
        { timestamp: '2024-01-01T12:00:00.000Z', level: 'info', processId: 'proc1', message: 'test1' },
        { timestamp: '2024-01-01T12:01:00.000Z', level: 'error', processId: 'proc2', message: 'test2' }
      ];
    });
    
    test('should export to JSON', () => {
      const json = liveTail.exportData('json');
      
      expect(() => JSON.parse(json)).not.toThrow();
      
      const parsed = JSON.parse(json);
      expect(parsed.entries).toHaveLength(2);
      expect(parsed.stats).toBeDefined();
      expect(parsed.filters).toBeDefined();
    });
    
    test('should export to CSV', () => {
      const csv = liveTail.exportData('csv');
      
      expect(csv).toContain('timestamp,level,processId,message');
      expect(csv.split('\n').length).toBe(3); // Header + 2 entries
    });
    
    test('should handle empty data export', () => {
      liveTail.logBuffer = [];
      
      const json = liveTail.exportData('json');
      const csv = liveTail.exportData('csv');
      
      expect(JSON.parse(json).entries).toEqual([]);
      expect(csv).toBe('');
    });
  });
  
  describe('Error Handling', () => {
    test('should handle initialization errors gracefully', async () => {
      liveTail = new LiveTail({ 
        logFile: '/nonexistent/file.log',
        logger: mockLogger 
      });
      
      await expect(liveTail.initialize()).rejects.toThrow();
    });
    
    test('should handle invalid log file paths', () => {
      liveTail = new LiveTail({ logger: mockLogger });
      
      expect(() => liveTail.processLogFile('/nonexistent/file.log')).not.toThrow();
    });
  });
});