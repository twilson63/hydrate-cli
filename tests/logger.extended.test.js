const fs = require('fs');
const path = require('path');
const { Logger, LOG_LEVELS } = require('../src/utils/logger');

describe('Extended Logger - File Streaming & Slot Logging', () => {
  let logger;
  let tempLogDir;
  let tempLogFile;

  beforeEach(() => {
    // Create temporary directory for test logs
    tempLogDir = path.join(__dirname, 'temp-logs');
    tempLogFile = path.join(tempLogDir, 'test.log');
    
    // Clean up any existing temp directory
    if (fs.existsSync(tempLogDir)) {
      fs.rmSync(tempLogDir, { recursive: true, force: true });
    }
    
    jest.clearAllMocks();
  });

  afterEach(() => {
    if (logger && logger.close) {
      logger.close();
    }
    
    // Clean up temp directory
    if (fs.existsSync(tempLogDir)) {
      fs.rmSync(tempLogDir, { recursive: true, force: true });
    }
  });

  describe('File Stream Initialization', () => {
    test('should create log directory if it does not exist', () => {
      logger = new Logger({
        level: 'info',
        format: 'json',
        fileOutput: tempLogFile
      });

      expect(fs.existsSync(tempLogDir)).toBe(true);
      expect(fs.existsSync(tempLogFile)).toBe(false); // File created on first write
    });

    test('should initialize file stream when fileOutput is specified', () => {
      logger = new Logger({
        level: 'info',
        format: 'json',
        fileOutput: tempLogFile
      });

      expect(logger.fileOutput).toBe(tempLogFile);
      expect(logger.fileStream).toBeDefined();
    });

    test('should not initialize file stream when fileOutput is not specified', () => {
      logger = new Logger({
        level: 'info',
        format: 'json'
      });

      expect(logger.fileOutput).toBeNull();
      expect(logger.fileStream).toBeNull();
    });
  });

  describe('File Writing', () => {
    test('should write log messages to file', (done) => {
      logger = new Logger({
        level: 'info',
        format: 'json',
        fileOutput: tempLogFile,
        colors: false
      });

      logger.info('Test message', { key: 'value' });

      // Wait for file write to complete
      setTimeout(() => {
        const content = fs.readFileSync(tempLogFile, 'utf8');
        expect(content).toContain('Test message');
        expect(content).toContain('"key":"value"');
        expect(content).toContain('"level":"info"');
        done();
      }, 100);
    });

    test('should write all log levels to file', (done) => {
      logger = new Logger({
        level: 'debug',
        format: 'json',
        fileOutput: tempLogFile,
        colors: false
      });

      logger.debug('Debug message');
      logger.info('Info message');
      logger.warn('Warning message');
      logger.error('Error message');

      setTimeout(() => {
        const content = fs.readFileSync(tempLogFile, 'utf8');
        expect(content).toContain('Debug message');
        expect(content).toContain('Info message');
        expect(content).toContain('Warning message');
        expect(content).toContain('Error message');
        done();
      }, 100);
    });

    test('should respect log level when writing to file', (done) => {
      logger = new Logger({
        level: 'warn',
        format: 'json',
        fileOutput: tempLogFile,
        colors: false
      });

      logger.debug('Debug message');
      logger.info('Info message');
      logger.warn('Warning message');
      logger.error('Error message');

      setTimeout(() => {
        const content = fs.readFileSync(tempLogFile, 'utf8');
        expect(content).not.toContain('Debug message');
        expect(content).not.toContain('Info message');
        expect(content).toContain('Warning message');
        expect(content).toContain('Error message');
        done();
      }, 100);
    });
  });

  describe('Slot Logging Methods', () => {
    beforeEach(() => {
      logger = new Logger({
        level: 'debug',
        format: 'json',
        fileOutput: tempLogFile,
        colors: false
      });
    });

    test('should log slot start events', (done) => {
      logger.slotStart('process-123', 100, 1000, { custom: 'data' });

      setTimeout(() => {
        const content = fs.readFileSync(tempLogFile, 'utf8');
        expect(content).toContain('Slot 100 started for process process-123');
        expect(content).toContain('"slot":100');
        expect(content).toContain('"target":1000');
        expect(content).toContain('"processId":"process-123"');
        expect(content).toContain('"custom":"data"');
        done();
      }, 100);
    });

    test('should log slot progress events', (done) => {
      logger.slotProgress('process-123', 500, 1000, { iteration: 10 });

      setTimeout(() => {
        const content = fs.readFileSync(tempLogFile, 'utf8');
        expect(content).toContain('Slot progress: 500/1000 (50.0%) for process process-123');
        expect(content).toContain('"current":500');
        expect(content).toContain('"progress":50');
        expect(content).toContain('"iteration":10');
        done();
      }, 100);
    });

    test('should log slot completion events', (done) => {
      logger.slotComplete('process-123', 1000, 1500, { success: true });

      setTimeout(() => {
        const content = fs.readFileSync(tempLogFile, 'utf8');
        expect(content).toContain('Slot 1000 completed for process process-123 in 1500ms');
        expect(content).toContain('"duration":1500');
        expect(content).toContain('"success":true');
        done();
      }, 100);
    });

    test('should log slot error events', (done) => {
      const error = new Error('Network timeout');
      logger.slotError('process-123', 500, error, { attempt: 3 });

      setTimeout(() => {
        const content = fs.readFileSync(tempLogFile, 'utf8');
        expect(content).toContain('Slot 500 error for process process-123: Network timeout');
        expect(content).toContain('"error":"Network timeout"');
        expect(content).toContain('"attempt":3');
        done();
      }, 100);
    });
  });

  describe('Slot Format', () => {
    test('should format slot-specific messages correctly', () => {
      logger = new Logger({
        level: 'info',
        format: 'slot',
        colors: false
      });

      const message = logger.formatMessage('info', 'Slot update', {
        processId: 'process-123',
        slot: 500,
        target: 1000,
        current: 500,
        progress: 50.0,
        duration: 1500,
        retryCount: 2
      });

      const parsed = JSON.parse(message);
      expect(parsed.message).toBe('Slot update');
      expect(parsed.processId).toBe('process-123');
      expect(parsed.slot).toBe(500);
      expect(parsed.target).toBe(1000);
      expect(parsed.current).toBe(500);
      expect(parsed.progress).toBe(50.0);
      expect(parsed.duration).toBe(1500);
      expect(parsed.retryCount).toBe(2);
    });
  });

  describe('File Rotation', () => {
    test('should handle file rotation configuration', (done) => {
      logger = new Logger({
        level: 'info',
        format: 'json',
        fileOutput: tempLogFile,
        maxFileSize: 1024, // 1KB for testing
        maxFiles: 5,
        colors: false
      });

      // Write some messages
      for (let i = 0; i < 5; i++) {
        logger.info(`Test message ${i}`, { index: i });
      }

      // Wait for file writes to complete
      setTimeout(() => {
        // Check that file stats are properly configured
        const stats = logger.getFileStats();
        expect(stats).toBeDefined();
        expect(stats.maxSize).toBe(1024);
        expect(stats.maxFiles).toBe(5);
        expect(stats.rotationEnabled).toBe(true);
        
        // File should exist and have content
        expect(fs.existsSync(tempLogFile)).toBe(true);
        const content = fs.readFileSync(tempLogFile, 'utf8');
        expect(content).toContain('Test message');
        done();
      }, 100);
    });

    test('should handle rotation errors gracefully', () => {
      logger = new Logger({
        level: 'info',
        format: 'json',
        fileOutput: '/invalid/path/test.log', // Invalid path
        maxFileSize: 100,
        colors: false
      });

      const errorHandler = jest.fn();
      logger.on('fileError', errorHandler);

      // Should not throw when writing
      expect(() => {
        logger.info('Test message');
      }).not.toThrow();
    });
  });

  describe('File Stats', () => {
    test('should return file statistics', (done) => {
      logger = new Logger({
        level: 'info',
        format: 'json',
        fileOutput: tempLogFile,
        maxFileSize: 1024 * 1024, // 1MB
        maxFiles: 5,
        colors: false
      });

      logger.info('Test message');

      setTimeout(() => {
        const stats = logger.getFileStats();
        expect(stats).toBeDefined();
        expect(stats.currentFile).toBe(tempLogFile);
        expect(stats.maxSize).toBe(1024 * 1024);
        expect(stats.maxFiles).toBe(5);
        expect(stats.rotationEnabled).toBe(true);
        expect(stats.currentSize).toBeGreaterThan(0);
        done();
      }, 100);
    });

    test('should return null for file stats when no file output', () => {
      logger = new Logger({
        level: 'info',
        format: 'json'
      });

      const stats = logger.getFileStats();
      expect(stats).toBeNull();
    });
  });

  describe('Child Logger with File Output', () => {
    test('should inherit file output configuration in child logger', () => {
      logger = new Logger({
        level: 'info',
        format: 'json',
        fileOutput: tempLogFile,
        maxFileSize: 2048,
        maxFiles: 10,
        colors: false
      });

      const childLogger = logger.child({ requestId: '123' });

      expect(childLogger.fileOutput).toBe(tempLogFile);
      expect(childLogger.maxFileSize).toBe(2048);
      expect(childLogger.maxFiles).toBe(10);
      expect(childLogger.fileRotationEnabled).toBe(true);
    });

    test('should write child logger messages to same file', (done) => {
      logger = new Logger({
        level: 'info',
        format: 'json',
        fileOutput: tempLogFile,
        colors: false
      });

      const childLogger = logger.child({ processId: 'process-123' });
      
      childLogger.info('Child message', { custom: 'data' });

      setTimeout(() => {
        const content = fs.readFileSync(tempLogFile, 'utf8');
        expect(content).toContain('Child message');
        expect(content).toContain('"processId":"process-123"');
        expect(content).toContain('"custom":"data"');
        done();
      }, 100);
    });
  });

  describe('Cleanup', () => {
    test('should close file stream properly', (done) => {
      logger = new Logger({
        level: 'info',
        format: 'json',
        fileOutput: tempLogFile,
        colors: false
      });

      expect(logger.fileStream).toBeDefined();
      
      logger.close();
      
      // Try to write after close - should not throw but not write either
      logger.info('Message after close');
      
      setTimeout(() => {
        const content = fs.readFileSync(tempLogFile, 'utf8');
        expect(content).not.toContain('Message after close');
        done();
      }, 100);
    });
  });
});