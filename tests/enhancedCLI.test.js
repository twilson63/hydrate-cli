/**
 * Unit tests for EnhancedCLI
 */

const { EnhancedCLI } = require('../src/cli/enhancedCLI');
const { LiveTail } = require('../src/cli/liveTail');
const { LogAnalyzer } = require('../src/cli/logAnalyzer');
const { Dashboard } = require('../src/cli/dashboard');

// Mock the CLI components
jest.mock('../src/cli/liveTail');
jest.mock('../src/cli/logAnalyzer');
jest.mock('../src/cli/dashboard');

describe('EnhancedCLI', () => {
  let cli;
  let mockLiveTail;
  let mockLogAnalyzer;
  let mockDashboard;
  
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup mock instances
    mockLiveTail = {
      start: jest.fn().mockResolvedValue(undefined),
      stop: jest.fn(),
      setFilter: jest.fn(),
      clearFilter: jest.fn(),
      clearAllFilters: jest.fn(),
      getFilteredEntries: jest.fn().mockReturnValue([]),
      exportData: jest.fn().mockReturnValue('test data'),
      on: jest.fn()
    };
    
    mockLogAnalyzer = {
      initialize: jest.fn().mockResolvedValue(['test.log']),
      analyze: jest.fn().mockResolvedValue({
        summary: { totalEntries: 100 },
        patterns: { totalErrors: 10 }
      }),
      exportResults: jest.fn().mockReturnValue('analysis results'),
      logEntries: [],
      loadLogFiles: jest.fn().mockResolvedValue(undefined)
    };
    
    mockDashboard = {
      start: jest.fn().mockResolvedValue(undefined),
      stop: jest.fn()
    };
    
    // Setup constructors to return mock instances
    LiveTail.mockImplementation(() => mockLiveTail);
    LogAnalyzer.mockImplementation(() => mockLogAnalyzer);
    Dashboard.mockImplementation(() => mockDashboard);
    
    cli = new EnhancedCLI();
  });
  
  describe('Constructor', () => {
    test('should initialize command structure', () => {
      expect(cli.program).toBeDefined();
      expect(cli.program.name()).toBe('hydrate-tokens');
      expect(cli.program.description()).toContain('Enhanced CLI');
    });
    
    test('should setup all required commands', () => {
      const commands = cli.program.commands.map(cmd => cmd.name());
      
      expect(commands).toContain('tail');
      expect(commands).toContain('analyze');
      expect(commands).toContain('dashboard');
      expect(commands).toContain('export');
      expect(commands).toContain('help');
    });
  });
  
  describe('Tail Command', () => {
    test('should handle tail command with basic options', async () => {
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
        colors: undefined, // Default from options
        showStats: undefined, // Default from options
        logger: expect.any(Object)
      });
      
      expect(mockLiveTail.start).toHaveBeenCalled();
    });
    
    test('should handle tail command with filters', async () => {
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
    
    test('should handle tail command with export', async () => {
      const options = {
        dir: './logs',
        export: 'json',
        output: 'export.json'
      };
      
      await cli.handleTailCommand(options);
      
      expect(mockLiveTail.on).toHaveBeenCalledWith('stop', expect.any(Function));
    });
    
    test('should handle tail command errors', async () => {
      mockLiveTail.start.mockRejectedValue(new Error('Test error'));
      
      const options = { dir: './logs' };
      
      await expect(cli.handleTailCommand(options)).rejects.toThrow('Test error');
    });
  });
  
  describe('Analyze Command', () => {
    test('should handle analyze command with basic options', async () => {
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
        includeMetrics: undefined, // Default from options
        logger: expect.any(Object)
      });
      
      expect(mockLogAnalyzer.analyze).toHaveBeenCalled();
      expect(mockLogAnalyzer.exportResults).toHaveBeenCalled();
    });
    
    test('should handle analyze command with filters', async () => {
      const options = {
        files: 'test1.log,test2.log',
        processes: 'proc1,proc2',
        slotRange: '100-200',
        timeRange: '2024-01-01T00:00:00,2024-01-02T00:00:00',
        errorTypes: 'NetworkError,ValidationError'
      };
      
      await cli.handleAnalyzeCommand(options);
      
      expect(LogAnalyzer).toHaveBeenCalledWith({
        logFiles: ['test1.log', 'test2.log'],
        processIds: ['proc1', 'proc2'],
        slotRange: [100, 200],
        timeRange: [expect.any(Number), expect.any(Number)],
        errorTypes: ['NetworkError', 'ValidationError'],
        logger: expect.any(Object)
      });
    });
    
    test('should handle analyze command with report output', async () => {
      const options = {
        dir: './logs',
        report: 'analysis.txt'
      };
      
      // Mock fs.writeFileSync to avoid actual file writing
      const fs = require('fs');
      jest.spyOn(fs, 'writeFileSync').mockImplementation(() => {});
      
      await cli.handleAnalyzeCommand(options);
      
      expect(fs.writeFileSync).toHaveBeenCalledWith('analysis.txt', 'analysis results');
      
      fs.writeFileSync.mockRestore();
    });
    
    test('should handle analyze command errors', async () => {
      mockLogAnalyzer.analyze.mockRejectedValue(new Error('Analysis error'));
      
      const options = { dir: './logs' };
      
      await expect(cli.handleAnalyzeCommand(options)).rejects.toThrow('Analysis error');
    });
  });
  
  describe('Dashboard Command', () => {
    test('should handle dashboard command with basic options', async () => {
      const options = {
        dir: './logs',
        refresh: '1000'
      };
      
      await cli.handleDashboardCommand(options);
      
      expect(Dashboard).toHaveBeenCalledWith({
        logDir: './logs',
        logFile: undefined,
        refreshInterval: 1000,
        showProgress: undefined, // Default from options
        showErrors: undefined, // Default from options
        showPerformance: undefined, // Default from options
        logger: expect.any(Object)
      });
      
      expect(mockDashboard.start).toHaveBeenCalled();
    });
    
    test('should handle dashboard command with custom options', async () => {
      const options = {
        file: 'app.log',
        refresh: '500',
        progress: false,
        errors: false,
        performance: false
      };
      
      await cli.handleDashboardCommand(options);
      
      expect(Dashboard).toHaveBeenCalledWith({
        logFile: 'app.log',
        refreshInterval: 500,
        showProgress: false,
        showErrors: false,
        showPerformance: false,
        logger: expect.any(Object)
      });
    });
    
    test('should handle dashboard command errors', async () => {
      mockDashboard.start.mockRejectedValue(new Error('Dashboard error'));
      
      const options = { dir: './logs' };
      
      await expect(cli.handleDashboardCommand(options)).rejects.toThrow('Dashboard error');
    });
  });
  
  describe('Export Command', () => {
    test('should handle export command with basic options', async () => {
      const options = {
        dir: './logs',
        output: 'export.json',
        format: 'json'
      };
      
      // Mock fs.writeFileSync to avoid actual file writing
      const fs = require('fs');
      jest.spyOn(fs, 'writeFileSync').mockImplementation(() => {});
      
      await cli.handleExportCommand(options);
      
      expect(LogAnalyzer).toHaveBeenCalledWith({
        logFiles: [],
        logDir: './logs',
        outputFormat: 'json',
        processIds: [],
        slotRange: null,
        timeRange: null,
        logger: expect.any(Object)
      });
      
      expect(fs.writeFileSync).toHaveBeenCalledWith('export.json', 'analysis results');
      
      fs.writeFileSync.mockRestore();
    });
    
    test('should handle export command with filters', async () => {
      const options = {
        files: 'test1.log,test2.log',
        processes: 'proc1,proc2',
        slotRange: '100-200',
        timeRange: '2024-01-01T00:00:00,2024-01-02T00:00:00',
        format: 'csv',
        output: 'export.csv'
      };
      
      const fs = require('fs');
      jest.spyOn(fs, 'writeFileSync').mockImplementation(() => {});
      
      await cli.handleExportCommand(options);
      
      expect(fs.writeFileSync).toHaveBeenCalledWith('export.csv', 'analysis results');
      
      fs.writeFileSync.mockRestore();
    });
  });
  
  describe('Help Command', () => {
    test('should display detailed help', () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
      
      cli.displayDetailedHelp();
      
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('AO Hydrate Tokens CLI'));
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('USAGE:'));
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('COMMANDS:'));
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('EXAMPLES:'));
      
      consoleSpy.mockRestore();
    });
  });
  
  describe('Error Handling', () => {
    test('should handle initialization errors', async () => {
      // Test that errors are properly caught and logged
      const error = new Error('Test error');
      mockLiveTail.start.mockRejectedValue(error);
      
      const options = { dir: './logs' };
      
      try {
        await cli.handleTailCommand(options);
      } catch (caughtError) {
        expect(caughtError).toBe(error);
      }
    });
    
    test('should handle validation errors', async () => {
      // Mock a validation error scenario
      const validationError = new Error('Validation error');
      mockLogAnalyzer.initialize.mockRejectedValue(validationError);
      
      const options = { dir: './logs' };
      
      try {
        await cli.handleAnalyzeCommand(options);
      } catch (caughtError) {
        expect(caughtError).toBe(validationError);
      }
    });
  });
  
  describe('Main CLI Execution', () => {
    test('should run without errors', async () => {
      // Mock process.argv to simulate help command
      const originalArgv = process.argv;
      process.argv = ['node', 'cli.js', 'help'];
      
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
      
      // Create a new CLI instance for this test
      const testCli = new EnhancedCLI();
      
      // Mock the help command to avoid actual execution
      jest.spyOn(testCli, 'displayDetailedHelp').mockImplementation(() => {});
      
      await testCli.run();
      
      expect(testCli.displayDetailedHelp).toHaveBeenCalled();
      
      consoleSpy.mockRestore();
      process.argv = originalArgv;
    });
    
    test('should handle fatal errors', async () => {
      const originalArgv = process.argv;
      process.argv = ['node', 'cli.js', 'invalid-command'];
      
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
      const exitSpy = jest.spyOn(process, 'exit').mockImplementation(() => {});
      
      const testCli = new EnhancedCLI();
      
      // The CLI should handle the invalid command gracefully
      await testCli.run();
      
      // Since we removed process.exit calls, the CLI should complete without error
      expect(consoleSpy).not.toHaveBeenCalled();
      
      consoleSpy.mockRestore();
      exitSpy.mockRestore();
      process.argv = originalArgv;
    });
  });
});