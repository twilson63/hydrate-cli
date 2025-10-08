/**
 * Tests for new CLI flags and subcommands
 */

const { HydrateTokensCLI } = require('../src/cli');
const { EnhancedCLI } = require('../src/cli/enhancedCLI');
const fs = require('fs');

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

describe('CLI Flags and Subcommands', () => {
  let mockConfig;
  let mockLogger;
  let mockErrorHandler;
  let mockHydrator;
  let mockProgressManager;
  let originalArgv;
  
  beforeEach(() => {
    jest.clearAllMocks();
    originalArgv = process.argv;
    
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
    process.argv = originalArgv;
    jest.restoreAllMocks();
  });
  
  describe('--live-log flag', () => {
    test('should enable slot logging with --live-log flag', async () => {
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
    });
    
    test('should pass --live-log flag to configuration system', () => {
      process.argv = ['node', 'cli.js', '--live-log'];
      
      const { loadConfiguration } = require('../src/config');
      
      // Trigger configuration loading
      require('../src/cli');
      
      expect(loadConfiguration).toHaveBeenCalled();
    });
  });
  
  describe('Subcommand routing', () => {
    test('should route "tail" command to enhanced CLI', async () => {
      process.argv = ['node', 'cli.js', 'tail', '--dir', './logs'];
      
      const mockEnhancedCli = {
        run: jest.fn().mockResolvedValue(undefined)
      };
      
      const { EnhancedCLI } = require('../src/cli/enhancedCLI');
      EnhancedCLI.mockImplementation(() => mockEnhancedCli);
      
      const { main } = require('../src/cli');
      await main();
      
      expect(EnhancedCLI).toHaveBeenCalled();
      expect(mockEnhancedCli.run).toHaveBeenCalled();
    });
    
    test('should route "analyze" command to enhanced CLI', async () => {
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
    });
    
    test('should route "dashboard" command to enhanced CLI', async () => {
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
    });
    
    test('should route "export" command to enhanced CLI', async () => {
      process.argv = ['node', 'cli.js', 'export', '--dir', './logs'];
      
      const mockEnhancedCli = {
        run: jest.fn().mockResolvedValue(undefined)
      };
      
      const { EnhancedCLI } = require('../src/cli/enhancedCLI');
      EnhancedCLI.mockImplementation(() => mockEnhancedCli);
      
      const { main } = require('../src/cli');
      await main();
      
      expect(EnhancedCLI).toHaveBeenCalled();
      expect(mockEnhancedCli.run).toHaveBeenCalled();
    });
    
    test('should route "help" command to enhanced CLI', async () => {
      process.argv = ['node', 'cli.js', 'help'];
      
      const mockEnhancedCli = {
        run: jest.fn().mockResolvedValue(undefined)
      };
      
      const { EnhancedCLI } = require('../src/cli/enhancedCLI');
      EnhancedCLI.mockImplementation(() => mockEnhancedCli);
      
      const { main } = require('../src/cli');
      await main();
      
      expect(EnhancedCLI).toHaveBeenCalled();
      expect(mockEnhancedCli.run).toHaveBeenCalled();
    });
  });
  
  describe('Help flag handling', () => {
    test('should display help with -h flag', async () => {
      process.argv = ['node', 'cli.js', '-h'];
      
      const cli = new HydrateTokensCLI();
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
      const mockExit = jest.spyOn(process, 'exit').mockImplementation(() => {});
      
      cli.displayHelp();
      
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('Hydrate Tokens CLI'));
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('--live-log'));
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('Commands:'));
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('tail'));
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('analyze'));
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('dashboard'));
      
      consoleSpy.mockRestore();
      mockExit.mockRestore();
    });
    
    test('should display help with --help flag', async () => {
      process.argv = ['node', 'cli.js', '--help'];
      
      const cli = new HydrateTokensCLI();
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
      const mockExit = jest.spyOn(process, 'exit').mockImplementation(() => {});
      
      cli.displayHelp();
      
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('Hydrate Tokens CLI'));
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('--live-log'));
      
      consoleSpy.mockRestore();
      mockExit.mockRestore();
    });
  });
  
  describe('Backward compatibility', () => {
    test('should maintain existing behavior without new flags', async () => {
      process.argv = ['node', 'cli.js', '--processes', 'process1,process2'];
      
      const mockExit = jest.spyOn(process, 'exit').mockImplementation(() => {});
      
      const { main } = require('../src/cli');
      await main();
      
      expect(mockHydrator.hydrateTokens).toHaveBeenCalledWith(
        ['process1', 'process2'],
        mockProgressManager
      );
      
      mockExit.mockRestore();
    });
    
    test('should work with existing configuration options', async () => {
      process.argv = [
        'node', 'cli.js',
        '--url', 'https://custom-url.com',
        '--processes', 'proc1,proc2',
        '--interval', '5000',
        '--format', 'json',
        '--log-level', 'debug'
      ];
      
      const { loadConfiguration } = require('../src/config');
      loadConfiguration.mockReturnValue({
        ...mockConfig,
        nodeUrl: 'https://custom-url.com',
        processes: ['proc1', 'proc2'],
        waiting: { ...mockConfig.waiting, interval: 5000 },
        output: { ...mockConfig.output, format: 'json', logLevel: 'debug' }
      });
      
      const cli = new HydrateTokensCLI();
      await cli.initialize();
      
      expect(cli.config.nodeUrl).toBe('https://custom-url.com');
      expect(cli.config.processes).toEqual(['proc1', 'proc2']);
      expect(cli.config.waiting.interval).toBe(5000);
      expect(cli.config.output.format).toBe('json');
      expect(cli.config.output.logLevel).toBe('debug');
    });
  });
  
  describe('Error handling for new functionality', () => {
    test('should handle missing processes when slot logging is disabled', async () => {
      const { loadConfiguration } = require('../src/config');
      loadConfiguration.mockReturnValue({
        ...mockConfig,
        processes: [],
        slotLogging: { enabled: false }
      });
      
      const cli = new HydrateTokensCLI();
      
      await expect(cli.initialize()).rejects.toThrow(
        'No processes specified for hydration'
      );
    });
    
    test('should allow empty processes when slot logging is enabled', async () => {
      const { loadConfiguration } = require('../src/config');
      loadConfiguration.mockReturnValue({
        ...mockConfig,
        processes: [],
        slotLogging: { enabled: true }
      });
      
      const cli = new HydrateTokensCLI();
      await cli.initialize();
      
      expect(cli.config.slotLogging.enabled).toBe(true);
      expect(cli.config.processes).toEqual([]);
    });
    
    test('should handle enhanced CLI initialization errors', async () => {
      process.argv = ['node', 'cli.js', 'tail', '--dir', './logs'];
      
      const { EnhancedCLI } = require('../src/cli/enhancedCLI');
      EnhancedCLI.mockImplementation(() => {
        throw new Error('Enhanced CLI error');
      });
      
      const { main } = require('../src/cli');
      
      await expect(main()).rejects.toThrow('Enhanced CLI error');
    });
  });
  
  describe('Environment variable support', () => {
    test('should support new environment variables for slot logging', () => {
      process.env.HB_SLOT_LOGGING = 'true';
      process.env.HB_SLOT_LOG_FILE = '/logs/slot-events.log';
      process.env.HB_SLOT_LOG_FORMAT = 'structured';
      
      const { loadConfiguration } = require('../src/config');
      loadConfiguration.mockReturnValue({
        ...mockConfig,
        slotLogging: {
          enabled: true,
          logFile: '/logs/slot-events.log',
          format: 'structured',
          includeMetrics: true
        }
      });
      
      const cli = new HydrateTokensCLI();
      
      // The configuration should be loaded with env vars
      expect(loadConfiguration).toHaveBeenCalled();
    });
  });
  
  describe('Help documentation updates', () => {
    test('should include new flags in help text', () => {
      const cli = new HydrateTokensCLI();
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
      
      cli.displayHelp();
      
      const helpText = consoleSpy.mock.calls.map(call => call[0]).join('\n');
      
      expect(helpText).toContain('--live-log');
      expect(helpText).toContain('HB_SLOT_LOGGING');
      expect(helpText).toContain('HB_SLOT_LOG_FILE');
      expect(helpText).toContain('HB_SLOT_LOG_FORMAT');
      expect(helpText).toContain('tail');
      expect(helpText).toContain('analyze');
      expect(helpText).toContain('dashboard');
      
      consoleSpy.mockRestore();
    });
    
    test('should include examples for new functionality', () => {
      const cli = new HydrateTokensCLI();
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
      
      cli.displayHelp();
      
      const helpText = consoleSpy.mock.calls.map(call => call[0]).join('\n');
      
      expect(helpText).toContain('--live-log');
      expect(helpText).toContain('hydrate-tokens tail');
      expect(helpText).toContain('hydrate-tokens analyze');
      expect(helpText).toContain('hydrate-tokens dashboard');
      
      consoleSpy.mockRestore();
    });
  });
});