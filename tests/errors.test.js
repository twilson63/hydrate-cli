const {
  HydrateTokensError,
  ConfigurationError,
  NetworkError,
  ValidationError,
  ProcessError,
  ErrorHandler,
  retryWithBackoff,
  validateProcessId,
  validateUrl
} = require('../src/utils/errors');

// Mock logger for testing
const mockLogger = {
  error: jest.fn(),
  warn: jest.fn(),
  info: jest.fn(),
  debug: jest.fn()
};

describe('Error Classes', () => {
  describe('HydrateTokensError', () => {
    test('should create error with correct properties', () => {
      const error = new HydrateTokensError('Test message', 'TEST_CODE', { key: 'value' });
      
      expect(error.name).toBe('HydrateTokensError');
      expect(error.message).toBe('Test message');
      expect(error.code).toBe('TEST_CODE');
      expect(error.details).toEqual({ key: 'value' });
      expect(error.timestamp).toBeDefined();
    });

    test('should serialize to JSON correctly', () => {
      const error = new HydrateTokensError('Test message', 'TEST_CODE', { key: 'value' });
      const json = error.toJSON();
      
      expect(json.name).toBe('HydrateTokensError');
      expect(json.message).toBe('Test message');
      expect(json.code).toBe('TEST_CODE');
      expect(json.details).toEqual({ key: 'value' });
      expect(json.timestamp).toBeDefined();
      expect(json.stack).toBeDefined();
    });
  });

  describe('Specialized Error Classes', () => {
    test('ConfigurationError should have correct name and code', () => {
      const error = new ConfigurationError('Config error', { missing: 'file' });
      expect(error.name).toBe('ConfigurationError');
      expect(error.code).toBe('CONFIG_ERROR');
      expect(error.details).toEqual({ missing: 'file' });
    });

    test('NetworkError should have correct name and code', () => {
      const error = new NetworkError('Network error', { statusCode: 500 });
      expect(error.name).toBe('NetworkError');
      expect(error.code).toBe('NETWORK_ERROR');
      expect(error.details).toEqual({ statusCode: 500 });
    });

    test('ValidationError should have correct name and code', () => {
      const error = new ValidationError('Validation error', { field: 'name' });
      expect(error.name).toBe('ValidationError');
      expect(error.code).toBe('VALIDATION_ERROR');
      expect(error.details).toEqual({ field: 'name' });
    });

    test('ProcessError should have correct name, code, and processId', () => {
      const error = new ProcessError('Process error', 'test-process', { failed: true });
      expect(error.name).toBe('ProcessError');
      expect(error.code).toBe('PROCESS_ERROR');
      expect(error.processId).toBe('test-process');
      expect(error.details).toEqual({ processId: 'test-process', failed: true });
    });
  });
});

describe('ErrorHandler', () => {
  let errorHandler;

  beforeEach(() => {
    errorHandler = new ErrorHandler(mockLogger);
    jest.clearAllMocks();
  });

  test('should handle HydrateTokensError correctly', () => {
    const error = new HydrateTokensError('Test error', 'TEST_CODE', { key: 'value' });
    errorHandler.handle(error);

    expect(mockLogger.error).toHaveBeenCalledWith(
      'HydrateTokensError: Test error',
      expect.objectContaining({
        code: 'TEST_CODE',
        details: { key: 'value' }
      })
    );
  });

  test('should handle generic errors correctly', () => {
    const error = new Error('Generic error');
    errorHandler.handle(error);

    expect(mockLogger.error).toHaveBeenCalledWith(
      'Unexpected error: Generic error',
      expect.objectContaining({
        name: 'Error',
        stack: expect.any(String)
      })
    );
  });

  test('should handle ConfigurationError with specific advice', () => {
    const error = new ConfigurationError('Config error', { missingFile: true });
    errorHandler.handle(error);

    expect(mockLogger.error).toHaveBeenCalled();
    expect(mockLogger.info).toHaveBeenCalledWith('Tip: Create a configuration file or use command-line arguments.');
  });

  test('should handle NetworkError with specific advice', () => {
    const error = new NetworkError('Network error', { statusCode: 500 });
    errorHandler.handle(error);

    expect(mockLogger.error).toHaveBeenCalled();
    expect(mockLogger.info).toHaveBeenCalledWith(expect.stringContaining('HTTP 500'));
  });

  test('should track errors in error log', () => {
    const error1 = new Error('Error 1');
    const error2 = new Error('Error 2');

    errorHandler.handle(error1, { context: 'test1' });
    errorHandler.handle(error2, { context: 'test2' });

    const summary = errorHandler.getErrorSummary();
    expect(summary.totalErrors).toBe(2);
    expect(summary.errorsByType.Error).toBe(2);
  });

  test('should export error log in JSON format', () => {
    const error = new Error('Test error');
    errorHandler.handle(error);

    const exportData = errorHandler.exportErrorLog('json');
    const parsed = JSON.parse(exportData);

    expect(Array.isArray(parsed)).toBe(true);
    expect(parsed.length).toBe(1);
    expect(parsed[0].error.message).toBe('Test error');
  });

  test('should export error log in CSV format', () => {
    const error = new Error('Test error');
    errorHandler.handle(error);

    const exportData = errorHandler.exportErrorLog('csv');
    const lines = exportData.split('\n').filter(line => line.trim() !== '');

    expect(lines.length).toBeGreaterThanOrEqual(1); // header + at least 1 error
    expect(lines[0]).toContain('Timestamp');
    expect(lines[0]).toContain('Error Type');
    expect(lines[1]).toContain('Test error');
  });

  test('should clear error log', () => {
    errorHandler.handle(new Error('Test error'));
    expect(errorHandler.getErrorSummary().totalErrors).toBe(1);

    errorHandler.clear();
    expect(errorHandler.getErrorSummary().totalErrors).toBe(0);
  });
});

describe('retryWithBackoff', () => {
  test('should succeed on first attempt', async () => {
    const fn = jest.fn().mockResolvedValue('success');
    const result = await retryWithBackoff(fn);

    expect(result).toBe('success');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  test('should retry on failure and eventually succeed', async () => {
    const fn = jest.fn()
      .mockRejectedValueOnce(new Error('error 1'))
      .mockRejectedValueOnce(new Error('error 2'))
      .mockResolvedValue('success');

    const result = await retryWithBackoff(fn, { maxAttempts: 3 });

    expect(result).toBe('success');
    expect(fn).toHaveBeenCalledTimes(3);
  });

  test('should throw after max attempts', async () => {
    const fn = jest.fn().mockRejectedValue(new Error('persistent error'));

    await expect(retryWithBackoff(fn, { maxAttempts: 2 })).rejects.toThrow('persistent error');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  test('should call onRetry callback', async () => {
    const fn = jest.fn()
      .mockRejectedValueOnce(new Error('error'))
      .mockResolvedValue('success');

    const onRetry = jest.fn();
    await retryWithBackoff(fn, { maxAttempts: 2, onRetry });

    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onRetry).toHaveBeenCalledWith(expect.any(Error), 1, expect.any(Number));
  });

  test('should respect shouldRetry function', async () => {
    const fn = jest.fn()
      .mockRejectedValueOnce(new Error('retryable'))
      .mockRejectedValueOnce(new Error('non-retryable'));

    const shouldRetry = (error) => error.message === 'retryable';

    await expect(retryWithBackoff(fn, { maxAttempts: 3, shouldRetry })).rejects.toThrow('non-retryable');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  test('should respect max backoff limit', async () => {
    const fn = jest.fn()
      .mockRejectedValueOnce(new Error('error 1'))
      .mockRejectedValueOnce(new Error('error 2'))
      .mockRejectedValueOnce(new Error('error 3'))
      .mockResolvedValue('success');

    const startTime = Date.now();
    await retryWithBackoff(fn, { 
      maxAttempts: 4, 
      backoff: 100, 
      maxBackoff: 200 
    });
    const duration = Date.now() - startTime;

    // Should not take too long due to maxBackoff limit
    expect(duration).toBeLessThan(1000);
  });
});

describe('Validation Functions', () => {
  describe('validateProcessId', () => {
    test('should validate correct process IDs', () => {
      expect(validateProcessId('valid-process-123')).toBe(true);
      expect(validateProcessId('process_with_underscores')).toBe(true);
      expect(validateProcessId('PROCESS-WITH-DASHES')).toBe(true);
      expect(validateProcessId('123numeric')).toBe(true);
    });

    test('should reject invalid process IDs', () => {
      expect(validateProcessId('')).toBe(false);
      expect(validateProcessId(null)).toBe(false);
      expect(validateProcessId(undefined)).toBe(false);
      expect(validateProcessId('process with spaces')).toBe(false);
      expect(validateProcessId('process@invalid')).toBe(false);
      expect(validateProcessId('process#invalid')).toBe(false);
      expect(validateProcessId('a'.repeat(257))).toBe(false); // too long
    });
  });

  describe('validateUrl', () => {
    test('should validate correct URLs', () => {
      expect(validateUrl('http://localhost:8734')).toBe(true);
      expect(validateUrl('https://example.com')).toBe(true);
      expect(validateUrl('https://example.com:8080/path')).toBe(true);
      expect(validateUrl('http://192.168.1.1:3000')).toBe(true);
    });

    test('should reject invalid URLs', () => {
      expect(validateUrl('')).toBe(false);
      expect(validateUrl('not-a-url')).toBe(false);
      expect(validateUrl('http://')).toBe(false);
      expect(validateUrl('://invalid')).toBe(false);
      expect(validateUrl(null)).toBe(false);
      expect(validateUrl(undefined)).toBe(false);
    });
  });
});