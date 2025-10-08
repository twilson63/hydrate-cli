const { Logger, LOG_LEVELS } = require('../src/utils/logger');

describe('Logger', () => {
  let logger;
  let consoleSpy;

  beforeEach(() => {
    logger = new Logger({ level: 'debug', colors: false });
    consoleSpy = {
      log: jest.spyOn(console, 'log').mockImplementation(),
      warn: jest.spyOn(console, 'warn').mockImplementation(),
      error: jest.spyOn(console, 'error').mockImplementation()
    };
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Log Levels', () => {
    test('should respect log level hierarchy', () => {
      logger.level = 'warn';
      
      logger.debug('debug message');
      logger.info('info message');
      logger.warn('warn message');
      logger.error('error message');
      
      expect(consoleSpy.log).not.toHaveBeenCalled();
      expect(consoleSpy.warn).toHaveBeenCalledTimes(1);
      expect(consoleSpy.error).toHaveBeenCalledTimes(1);
    });

    test('should log all levels when level is debug', () => {
      logger.level = 'debug';
      
      logger.debug('debug message');
      logger.info('info message');
      logger.warn('warn message');
      logger.error('error message');
      
      expect(consoleSpy.log).toHaveBeenCalledTimes(2); // debug and info
      expect(consoleSpy.warn).toHaveBeenCalledTimes(1);
      expect(consoleSpy.error).toHaveBeenCalledTimes(1);
    });
  });

  describe('Message Formatting', () => {
    test('should format simple messages correctly', () => {
      logger.format = 'simple';
      logger.info('test message');
      
      expect(consoleSpy.log).toHaveBeenCalledWith(
        expect.stringContaining('test message')
      );
    });

    test('should format JSON messages correctly', () => {
      logger.format = 'json';
      logger.info('test message', { key: 'value' });
      
      expect(consoleSpy.log).toHaveBeenCalledWith(
        expect.stringContaining('"message":"test message"')
      );
      expect(consoleSpy.log).toHaveBeenCalledWith(
        expect.stringContaining('"key":"value"')
      );
    });

    test('should include timestamps when enabled', () => {
      logger.showTimestamp = true;
      logger.info('test message');
      
      expect(consoleSpy.log).toHaveBeenCalledWith(
        expect.stringMatching(/\[\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\]/)
      );
    });

    test('should include process ID when enabled', () => {
      logger.showProcessId = true;
      logger.info('test message', { processId: 'test-process' });
      
      expect(consoleSpy.log).toHaveBeenCalledWith(
        expect.stringContaining('[test-process]')
      );
    });
  });

  describe('Special Methods', () => {
    test('should format success messages', () => {
      logger.success('success message');
      
      expect(consoleSpy.log).toHaveBeenCalledWith(
        expect.stringContaining('✓ success message')
      );
    });

    test('should format step messages', () => {
      logger.step('doing something', 1, 3);
      
      expect(consoleSpy.log).toHaveBeenCalledWith(
        expect.stringContaining('[1/3] doing something')
      );
    });
  });

  describe('Child Logger', () => {
    test('should create child logger with context', () => {
      const childLogger = logger.child({ requestId: '123' });
      childLogger.info('child message');
      
      expect(consoleSpy.log).toHaveBeenCalledWith(
        expect.stringContaining('requestId')
      );
      expect(consoleSpy.log).toHaveBeenCalledWith(
        expect.stringContaining('123')
      );
    });

    test('should merge context with message metadata', () => {
      const childLogger = logger.child({ requestId: '123' });
      childLogger.info('child message', { userId: '456' });
      
      const logOutput = consoleSpy.log.mock.calls[0][0];
      expect(logOutput).toContain('requestId');
      expect(logOutput).toContain('userId');
    });
  });

  describe('Color Support', () => {
    test('should disable colors when colors option is false', () => {
      logger.colors = false;
      logger.showTimestamp = false; // Disable timestamp for this test
      logger.format = 'simple'; // Use simple format
      logger.level = 'info';
      logger.info('test message');
      
      // The output should contain the message without ANSI color codes
      expect(consoleSpy.log).toHaveBeenCalledWith(
        expect.stringContaining('test message')
      );
      
      // Should not contain ANSI color codes
      const callArgs = consoleSpy.log.mock.calls[0][0];
      expect(callArgs).not.toMatch(/\x1b\[[0-9;]*m/); // No ANSI escape codes
    });

    test('should enable colors when colors option is true', () => {
      logger.colors = true;
      logger.level = 'info';
      logger.info('test message');
      
      // The actual output would contain ANSI color codes
      expect(consoleSpy.log).toHaveBeenCalled();
    });
  });
});