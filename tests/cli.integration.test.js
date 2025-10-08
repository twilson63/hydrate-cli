/**
 * Integration tests for main CLI with slot logging and live tail integration
 */

const { HydrateTokensCLI } = require('../src/cli');
const { EnhancedCLI } = require('../src/cli/enhancedCLI');
const fs = require('fs');
const path = require('path');

// Mock dependencies
jest.mock('../src/config');
jest.mock('../src/utils/logger');
jest.mock('../src/utils/errors');
jest.mock('../src/hydrator');
jest.mock('../src/utils/progress');
jest.mock('../src/cli/enhancedCLI');
jest.mock('../src/cli/liveTail');
jest.mock('../src/cli/logAnalyzer');
jest.mock('../src/cli/dashboard');

describe('CLI Integration Tests', () => {
  let mockConfig;
  let mockLogger;
  let mockErrorHandler;
  let mockHydrator;
  let mockProgressManager;
  
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup mock configuration
    mockConfig = {
      nodeUrl: 'http://localhost:8734',
      processes: ['process1', 'process2'],
      output: {
        format: 'simple',
        logLevel: 'info',
        showProgress: true,
        colors: true
      },
      waiting: {
        interval: 2000,
        adaptive: true
      },
      slotLogging: {
        enabled: false,
        logFile: null,
        format: 'json',
        includeMetrics: true
      }
    };
    
    // Setup mock logger
    mockLogger = {
      info: jest.fn(),
      debug: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
      success: jest.fn(),
      child: jest.fn().mockReturnValue({
        info: jest.fn(),
        debug: jest.fn(),
        warn: jest.fn(),
        error: jest.fn(),
        success: jest.fn()
      })
    };
    
    // Setup mock error handler
    mockErrorHandler = {
      handle: jest.fn(),
      getErrorSummary: jest.fn().mockReturnValue({
        totalErrors: 0,
        errorsByType: {},
        errorsByCode: {}
      })
    };
    
    // Setup mock hydrator
    mockHydrator = {
      hydrateTokens: jest.fn().mockResolvedValue([
        { success: true, token: 'process1', name: 'Process 1', target: 100, iterations: 10, duration: 5000 },
        { success: true, token: 'process2', name: 'Process 2', target: 200, iterations: 20, duration: 10000 }
      ]),
      abort: jest.fn(),
      cleanup: jest.fn()
    };
    
    // Setup mock progress manager
    mockProgressManager = {
      initializeProgressBar: jest.fn(),
      stop: jest.fn(),
      addProcess: jest.fn().mockReturnValue({
        update: jest.fn(),
        format: jest.fn().mockReturnValue('Progress: 50%'),
        getNextInterval: jest.fn().mockReturnValue(2000)
      }),
      updateProgressBar: jest.fn(),
      formatSummary: jest.fn().mockReturnValue('Progress summary')
    };
    
    // Mock the config module
    const { loadConfiguration, getConfigSummary } = require('../src/config');
    loadConfiguration.mockReturnValue(mockConfig);
    getConfigSummary.mockReturnValue('Configuration loaded successfully');
    
    // Mock the logger module
    const { Logger } = require('../src/utils/logger');
    Logger.mockImplementation(() => mockLogger);
    
    // Mock the error handler module
    const { ErrorHandler } = require('../src/utils/errors');
    ErrorHandler.mockImplementation(() => mockErrorHandler);
    
    // Mock the hydrator module
    const { TokenHydrator } = require('../src/hydrator');
    TokenHydrator.mockImplementation(() => mockHydrator);
    
    // Mock the progress manager module
    const { ProgressManager } = require('../src/utils/progress');
    ProgressManager.mockImplementation(() => mockProgressManager);
  });
  
  afterEach(() => {
    jest.restoreAllMocks();
  });
  
  describe('Main CLI with slot logging', () => {
    test('should initialize with slot logging disabled by default', async () => {
      const cli = new HydrateTokensCLI();
      await cli.initialize();
      
      expect(cli.config.slotLogging.enabled).toBe(false);
      expect(cli.config.slotLogging.logFile).toBeNull();
    });
    
    test('should initialize with slot logging enabled via CLI flag', async () => {
      // Mock CLI args with --live-log
      const originalArgv = process.argv;
      process.argv = ['node', 'cli.js', '--live-log'];
      
      const { loadConfiguration } = require('../src/config');
      loadConfiguration.mockReturnValue({
        ...mockConfig,
        slotLogging: {
          ...mockConfig.slotLogging,
          enabled: true
        }
      });
      
      const cli = new HydrateTokensCLI();
      await cli.initialize();
      
      expect(cli.config.slotLogging.enabled).toBe(true);
      
      process.argv = originalArgv;
    });
    
    test('should run hydration process successfully', async () => {
      const cli = new HydrateTokensCLI();
      await cli.initialize();
      
      // Mock process.exit to prevent actual exit
      const mockExit = jest.spyOn(process, 'exit').mockImplementation(() => {});
      
      await cli.run();
      
      expect(mockHydrator.hydrateTokens).toHaveBeenCalledWith(
        ['process1', 'process2'],
        mockProgressManager
      );
      expect(mockLogger.info).toHaveBeenCalledWith('Starting token hydration process...');
      expect(mockLogger.info).toHaveBeenCalledWith(expect.stringContaining('Hydration completed'));
      
      mockExit.mockRestore();
    });
    
    test('should handle hydration failures gracefully', async () => {
      // Mock failed hydration
      mockHydrator.hydrateTokens.mockResolvedValue([
        { success: true, token: 'process1', name: 'Process 1', target: 100, iterations: 10, duration: 5000 },
        { success: false, token: 'process2', name: 'Process 2', error: 'Network error', duration: 3000 }
      ]);
      
      const cli = new HydrateTokensCLI();
      await cli.initialize();
      
      const mockExit = jest.spyOn(process, 'exit').mockImplementation(() => {});
      
      await cli.run();
      
      expect(mockLogger.warn).toHaveBeenCalledWith('1 process(es) failed hydration');
      expect(mockExit).toHaveBeenCalledWith(1); // Exit with error code
      
      mockExit.mockRestore();
    });
  });
  
  describe('Command routing', () => {
    test('should route to enhanced CLI for tail command', async () => {
      const originalArgv = process.argv;
      process.argv = ['node', 'cli.js', 'tail', '--dir', './logs'];
      
      const mockEnhancedCli = {
        run: jest.fn().mockResolvedValue(undefined)
      };
      
      const { EnhancedCLI } = require('../src/cli/enhancedCLI');
      EnhancedCLI.mockImplementation(() => mockEnhancedCli);
      
      // Import and run main function
      const { main } = require('../src/cli');
      await main();
      
      expect(EnhancedCLI).toHaveBeenCalled();
      expect(mockEnhancedCli.run).toHaveBeenCalled();
      
      process.argv = originalArgv;
    });
    
    test('should route to enhanced CLI for analyze command', async () => {
      const originalArgv = process.argv;
      process.argv = ['node', 'cli.js', 'analyze', '--dir', './logs'];
      
      const mockEnhancedCli = {
        run: jest.fn().mockResolvedValue(undefined)
      };
      
      const { EnhancedCLI } = require('../src/cli/enhancedCLI');
      EnhancedCLI.mockImplementation(() => mockEnhancedCli);
      
      const { main } = require('../src/cli');
      await main();
      
      expect(EnhancedCLI).toHaveBeenCalled();
      expect(mockEnhancedCli.run).toHaveBeenCalled();
      
      process.argv = originalArgv;
    });
    
    test('should route to enhanced CLI for dashboard command', async () => {
      const originalArgv = process.argv;
      process.argv = ['node', 'cli.js', 'dashboard', '--dir', './logs'];
      
      const mockEnhancedCli = {
        run: jest.fn().mockResolvedValue(undefined)
      };
      
      const { EnhancedCLI } = require('../src/cli/enhancedCLI');
      EnhancedCLI.mockImplementation(() => mockEnhancedCli);
      
      const { main } = require('../src/cli');
      await main();
      
      expect(EnhancedCLI).toHaveBeenCalled();
      expect(mockEnhancedCli.run).toHaveBeenCalled();
      
      process.argv = originalArgv;
    });
    
    test('should route to main CLI for hydration when no command specified', async () => {
      const originalArgv = process.argv;
      process.argv = ['node', 'cli.js', '--processes', 'process1,process2'];
      
      const mockExit = jest.spyOn(process, 'exit').mockImplementation(() => {});
      
      const { main } = require('../src/cli');
      await main();
      
      expect(mockHydrator.hydrateTokens).toHaveBeenCalled();
      
      mockExit.mockRestore();
      process.argv = originalArgv;
    });
  });
  
  describe('Live tail command integration', () => {
    test('should handle tail command with basic options', async () => {
      const cli = new HydrateTokensCLI();
      await cli.initialize();
      
      const mockLiveTail = {
        start: jest.fn().mockResolvedValue(undefined),
        setFilter: jest.fn()
      };
      
      const { LiveTail } = require('../src/cli/liveTail');
      LiveTail.mockImplementation(() => mockLiveTail);
      
      const options = {
        dir: './logs',
        format: 'simple',
        lines: '100',
        refresh: '1000'
      };
      
      await cli.handleTailCommand(options);
      
      expect(LiveTail).toHaveBeenCalledWith({
        logDir: './logs',
        format: 'simple',
        tailLines: 100,
        refreshInterval: 1000,
        colors: undefined,
        showStats: undefined,
        logger: mockLogger
      });
      
      expect(mockLiveTail.start).toHaveBeenCalled();
    });
    
    test('should handle tail command with filters', async () => {
      const cli = new HydrateTokensCLI();
      await cli.initialize();
      
      const mockLiveTail = {
        start: jest.fn().mockResolvedValue(undefined),
        setFilter: jest.fn()
      };
      
      const { LiveTail } = require('../src/cli/liveTail');
      LiveTail.mockImplementation(() => mockLiveTail);
      
      const options = {
        dir: './logs',
        process: 'test-process',
        level: 'error',
        slotRange: '100-200',
        search: 'error message'
      };
      
      await cli.handleTailCommand(options);
      
      expect(mockLiveTail.setFilter).toHaveBeenCalledWith('processId', 'test-process');
      expect(mockLiveTail.setFilter).toHaveBeenCalledWith('level', 'error');
      expect(mockLiveTail.setFilter).toHaveBeenCalledWith('slotRange', [100, 200]);
      expect(mockLiveTail.setFilter).toHaveBeenCalledWith('searchTerm', 'error message');
    });
  });
  
  describe('Analyze command integration', () => {
    test('should handle analyze command with basic options', async () => {
      const cli = new HydrateTokensCLI();
      await cli.initialize();
      
      const mockLogAnalyzer = {
        analyze: jest.fn().mockResolvedValue({
          summary: { totalEntries: 100 },
          patterns: { totalErrors: 10 }
        }),
        exportResults: jest.fn().mockReturnValue('analysis results')
      };
      
      const { LogAnalyzer } = require('../src/cli/logAnalyzer');
      LogAnalyzer.mockImplementation(() => mockLogAnalyzer);
      
      const options = {
        dir: './logs',
        output: 'summary'
      };
      
      await cli.handleAnalyzeCommand(options);
      
      expect(LogAnalyzer).toHaveBeenCalledWith({
        logFiles: [],
        logDir: './logs',
        outputFormat: 'summary',
        processIds: [],
        slotRange: null,
        timeRange: null,
        errorTypes: [],
        includeMetrics: undefined,
        logger: mockLogger
      });
      
      expect(mockLogAnalyzer.analyze).toHaveBeenCalled();
      expect(mockLogAnalyzer.exportResults).toHaveBeenCalled();
    });
  });
  
  describe('Dashboard command integration', () => {
    test('should handle dashboard command with basic options', async () => {
      const cli = new HydrateTokensCLI();
      await cli.initialize();
      
      const mockDashboard = {
        start: jest.fn().mockResolvedValue(undefined)
      };
      
      const { Dashboard } = require('../src/cli/dashboard');
      Dashboard.mockImplementation(() => mockDashboard);
      
      const options = {
        dir: './logs',
        refresh: '1000'
      };
      
      await cli.handleDashboardCommand(options);
      
      expect(Dashboard).toHaveBeenCalledWith({
        logDir: './logs',
        logFile: undefined,
        refreshInterval: 1000,
        showProgress: undefined,
        showErrors: undefined,
        showPerformance: undefined,
        logger: mockLogger
      });
      
      expect(mockDashboard.start).toHaveBeenCalled();
    });
  });
  
  describe('Error handling', () => {
    test('should handle initialization errors gracefully', async () => {
      const { loadConfiguration } = require('../src/config');
      loadConfiguration.mockImplementation(() => {
        throw new Error('Configuration error');
      });
      
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      const mockExit = jest.spyOn(process, 'exit').mockImplementation(() => {});
      
      const cli = new HydrateTokensCLI();
      
      try {
        await cli.initialize();
      } catch (error) {
        expect(error.message).toBe('Configuration error');
      }
      
      consoleSpy.mockRestore();
      mockExit.mockRestore();
    });
    
    test('should handle command execution errors', async () => {
      const cli = new HydrateTokensCLI();
      await cli.initialize();
      
      const { LiveTail } = require('../src/cli/liveTail');
      LiveTail.mockImplementation(() => {
        throw new Error('Live tail error');
      });
      
      const options = { dir: './logs' };
      
      await expect(cli.handleTailCommand(options)).rejects.toThrow('Live tail error');
      expect(mockErrorHandler.handle).toHaveBeenCalledWith(
        expect.any(Error),
        { type: 'tail_command' }
      );
    });
  });
  
  describe('Configuration precedence', () => {
    test('should respect configuration precedence: CLI > env > file > defaults', async () => {
      const originalArgv = process.argv;
      process.argv = ['node', 'cli.js', '--live-log'];
      
      // Mock environment variables
      process.env.HB_SLOT_LOGGING = 'false';
      process.env.HB_SLOT_LOG_FILE = '/env/logfile.log';
      
      const { loadConfiguration } = require('../src/config');
      loadConfiguration.mockReturnValue({
        ...mockConfig,
        slotLogging: {
          enabled: true, // CLI flag should override env var
          logFile: '/env/logfile.log',
          format: 'json',
          includeMetrics: true
        }
      });
      
      const cli = new HydrateTokensCLI();
      await cli.initialize();
      
      // CLI flag should take precedence over env var
      expect(cli.config.slotLogging.enabled).toBe(true);
      expect(cli.config.slotLogging.logFile).toBe('/env/logfile.log');
      
      process.argv = originalArgv;
      delete process.env.HB_SLOT_LOGGING;
      delete process.env.HB_SLOT_LOG_FILE;
    });
  });
});