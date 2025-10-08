const { TokenHydrator } = require('../src/hydrator');
const { SlotLogger } = require('../src/utils/slotLogger');
const { Logger } = require('../src/utils/logger');
const { NetworkError, ProcessError } = require('../src/utils/errors');

describe('Hydrator Slot Logging Integration', () => {
  let hydrator;
  let mockLogger;
  let mockErrorHandler;
  let mockConfig;
  let mockProgressTracker;

  beforeEach(() => {
    // Create mock logger with slot logging methods
    mockLogger = {
      info: jest.fn(),
      debug: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
      success: jest.fn(),
      child: jest.fn().mockReturnThis(),
      slotStart: jest.fn(),
      slotProgress: jest.fn(),
      slotComplete: jest.fn(),
      slotError: jest.fn(),
      close: jest.fn()
    };

    // Create mock error handler
    mockErrorHandler = {
      handle: jest.fn()
    };

    // Create mock progress tracker
    mockProgressTracker = {
      addProcess: jest.fn().mockReturnValue({
        update: jest.fn(),
        format: jest.fn().mockReturnValue('Progress: 50%'),
        getNextInterval: jest.fn().mockReturnValue(1000)
      }),
      updateProgressBar: jest.fn()
    };

    // Create mock config with slot logging enabled
    mockConfig = {
      nodeUrl: 'https://test-node.example.com',
      retry: {
        maxAttempts: 3,
        backoff: 1000
      },
      waiting: {
        adaptive: true,
        minInterval: 500,
        maxInterval: 5000
      },
      output: {
        format: 'simple'
      },
      slotLogging: {
        enabled: true,
        logFile: null,
        format: 'json',
        includeMetrics: true
      }
    };

    // Mock fetch for testing
    global.testUtils.mockFetchImplementation([
      global.testUtils.createMockResponse({ 
        assignment: { 
          tags: [
            { name: 'Nonce', value: '1000' },
            { name: 'Name', value: 'TestToken' }
          ]
        }
      }),
      global.testUtils.createMockResponse('OK'),
      global.testUtils.createMockResponse('OK'),
      global.testUtils.createMockResponse('500'),
      global.testUtils.createMockResponse('1000')
    ]);

    jest.clearAllMocks();
  });

  describe('Constructor with Slot Logging', () => {
    test('should initialize slot logger when enabled in config', () => {
      hydrator = new TokenHydrator(mockConfig, mockLogger, mockErrorHandler);
      
      expect(hydrator.slotLogger).toBeDefined();
      expect(hydrator.slotLogger).toBeInstanceOf(SlotLogger);
      expect(hydrator.slotLogger.enabled).toBe(true);
    });

    test('should not initialize slot logger when disabled in config', () => {
      mockConfig.slotLogging.enabled = false;
      hydrator = new TokenHydrator(mockConfig, mockLogger, mockErrorHandler);
      
      expect(hydrator.slotLogger).toBeNull();
    });

    test('should not initialize slot logger when slotLogging config is missing', () => {
      delete mockConfig.slotLogging;
      hydrator = new TokenHydrator(mockConfig, mockLogger, mockErrorHandler);
      
      expect(hydrator.slotLogger).toBeNull();
    });
  });

  describe('Hydrate Token with Slot Logging', () => {
    beforeEach(() => {
      hydrator = new TokenHydrator(mockConfig, mockLogger, mockErrorHandler);
    });

    test('should log slot start event at beginning of hydration', async () => {
      await hydrator.hydrateToken('test-process-id', mockProgressTracker);
      
      expect(mockLogger.slotStart).toHaveBeenCalledWith(
        'test-process-id',
        0,
        0,
        expect.objectContaining({
          operation: 'hydration_start',
          timestamp: expect.any(String)
        })
      );
    });

    test('should log slot progress updates during hydration', async () => {
      // Mock getCurrentSlot to return different values
      let callCount = 0;
      global.testUtils.mockFetchImplementation([
        global.testUtils.createMockResponse({ 
          assignment: { 
            tags: [
              { name: 'Nonce', value: '1000' },
              { name: 'Name', value: 'TestToken' }
            ]
          }
        }),
        global.testUtils.createMockResponse('OK'),
        global.testUtils.createMockResponse('OK'),
        global.testUtils.createMockResponse('500'),
        global.testUtils.createMockResponse('500'), // First call - slot 500
        global.testUtils.createMockResponse('1000')  // Second call - slot 1000 (target reached)
      ]);

      await hydrator.hydrateToken('test-process-id', mockProgressTracker);
      
      // Should log progress when slot changes
      expect(mockLogger.slotProgress).toHaveBeenCalledWith(
        'test-process-id',
        500,
        1000,
        expect.objectContaining({
          iteration: expect.any(Number),
          interval: expect.any(Number)
        })
      );
    });

    test('should log slot completion when target is reached', async () => {
      await hydrator.hydrateToken('test-process-id', mockProgressTracker);
      
      expect(mockLogger.slotComplete).toHaveBeenCalledWith(
        'test-process-id',
        1000,
        expect.objectContaining({
          totalIterations: expect.any(Number),
          operation: 'target_reached'
        })
      );
    });

    test('should log slot errors during network failures', async () => {
      // Mock network error for slot check
      global.testUtils.mockFetchImplementation([
        global.testUtils.createMockResponse({ 
          assignment: { 
            tags: [
              { name: 'Nonce', value: '1000' },
              { name: 'Name', value: 'TestToken' }
            ]
          }
        }),
        global.testUtils.createMockResponse('OK'),
        global.testUtils.createMockResponse('OK'),
        global.testUtils.createMockResponse(null, 500), // Network error
        global.testUtils.createMockResponse('1000')  // Recovery
      ]);

      await hydrator.hydrateToken('test-process-id', mockProgressTracker);
      
      expect(mockLogger.slotError).toHaveBeenCalledWith(
        'test-process-id',
        expect.any(Number),
        expect.any(NetworkError),
        expect.objectContaining({
          iteration: expect.any(Number),
          operation: 'slot_check'
        })
      );
    });

    test('should log hydration failure in slot logger', async () => {
      // Mock a failure in fetchTokenInfo
      global.testUtils.mockFetchImplementation([
        global.testUtils.createMockResponse(null, 404) // Token not found
      ]);

      const result = await hydrator.hydrateToken('test-process-id', mockProgressTracker);
      
      expect(result.success).toBe(false);
      expect(mockLogger.slotError).toHaveBeenCalledWith(
        'test-process-id',
        0,
        expect.any(Error),
        expect.objectContaining({
          duration: expect.any(Number),
          operation: 'hydration_failed'
        })
      );
    });
  });

  describe('Retry Integration with Slot Logging', () => {
    beforeEach(() => {
      hydrator = new TokenHydrator(mockConfig, mockLogger, mockErrorHandler);
    });

    test('should log retry attempts in slot logger', async () => {
      // Mock retry scenario for token info fetch
      global.testUtils.mockFetchImplementation([
        global.testUtils.createMockResponse(null, 500), // First attempt fails
        global.testUtils.createMockResponse({ 
          assignment: { 
            tags: [
              { name: 'Nonce', value: '1000' },
              { name: 'Name', value: 'TestToken' }
            ]
          }
        }),
        global.testUtils.createMockResponse('OK'),
        global.testUtils.createMockResponse('OK'),
        global.testUtils.createMockResponse('1000')
      ]);

      await hydrator.hydrateToken('test-process-id', mockProgressTracker);
      
      // Should log retry attempt
      expect(mockLogger.warn).toHaveBeenCalledWith(
        expect.stringContaining('Retrying token info fetch'),
        expect.objectContaining({
          token: 'test-process-id',
          attempt: expect.any(Number),
          delay: expect.any(Number)
        })
      );
    });
  });

  describe('Cleanup', () => {
    test('should cleanup slot logger resources', () => {
      hydrator = new TokenHydrator(mockConfig, mockLogger, mockErrorHandler);
      
      const slotLoggerCloseSpy = jest.spyOn(hydrator.slotLogger, 'close');
      
      hydrator.cleanup();
      
      expect(slotLoggerCloseSpy).toHaveBeenCalled();
      expect(mockLogger.debug).toHaveBeenCalledWith('Slot logger closed');
    });

    test('should handle cleanup when slot logger is null', () => {
      mockConfig.slotLogging.enabled = false;
      hydrator = new TokenHydrator(mockConfig, mockLogger, mockErrorHandler);
      
      expect(() => {
        hydrator.cleanup();
      }).not.toThrow();
    });
  });

  describe('Backward Compatibility', () => {
    test('should maintain existing console logging behavior', async () => {
      hydrator = new TokenHydrator(mockConfig, mockLogger, mockErrorHandler);
      
      await hydrator.hydrateToken('test-process-id', mockProgressTracker);
      
      // Should still use existing logging methods
      expect(mockLogger.info).toHaveBeenCalledWith(
        expect.stringContaining('Starting hydration for process')
      );
      expect(mockLogger.info).toHaveBeenCalledWith(
        expect.stringContaining('Target: 1000')
      );
      expect(mockLogger.success).toHaveBeenCalledWith(
        expect.stringContaining('Hydration completed')
      );
    });

    test('should not affect performance when slot logging is disabled', async () => {
      mockConfig.slotLogging.enabled = false;
      hydrator = new TokenHydrator(mockConfig, mockLogger, mockErrorHandler);
      
      const startTime = Date.now();
      await hydrator.hydrateToken('test-process-id', mockProgressTracker);
      const duration = Date.now() - startTime;
      
      // Should complete quickly without slot logging overhead
      expect(duration).toBeLessThan(1000); // Adjust based on test environment
      expect(hydrator.slotLogger).toBeNull();
    });
  });

  describe('Multiple Process Hydration', () => {
    test('should track slots for multiple processes independently', async () => {
      hydrator = new TokenHydrator(mockConfig, mockLogger, mockErrorHandler);
      
      // Mock responses for multiple processes
      global.testUtils.mockFetchImplementation([
        // Process 1
        global.testUtils.createMockResponse({ 
          assignment: { 
            tags: [
              { name: 'Nonce', value: '500' },
              { name: 'Name', value: 'Token1' }
            ]
          }
        }),
        global.testUtils.createMockResponse('OK'),
        global.testUtils.createMockResponse('OK'),
        global.testUtils.createMockResponse('500'), // Target reached
        
        // Process 2
        global.testUtils.createMockResponse({ 
          assignment: { 
            tags: [
              { name: 'Nonce', value: '800' },
              { name: 'Name', value: 'Token2' }
            ]
          }
        }),
        global.testUtils.createMockResponse('OK'),
        global.testUtils.createMockResponse('OK'),
        global.testUtils.createMockResponse('800') // Target reached
      ]);

      const results = await hydrator.hydrateTokens(
        ['process-1', 'process-2'], 
        mockProgressTracker
      );
      
      expect(results).toHaveLength(2);
      expect(results[0].success).toBe(true);
      expect(results[1].success).toBe(true);
      
      // Should log slot events for both processes
      expect(mockLogger.slotStart).toHaveBeenCalledTimes(2);
      expect(mockLogger.slotComplete).toHaveBeenCalledTimes(2);
    });
  });
});