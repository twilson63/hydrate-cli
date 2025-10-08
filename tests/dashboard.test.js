/**
 * Unit tests for Dashboard business logic
 * Note: UI components are mocked due to terminal dependencies
 */

const { Dashboard } = require('../src/cli/dashboard');
const { Logger } = require('../src/utils/logger');

// Mock blessed library completely
jest.mock('blessed', () => ({
  screen: jest.fn(() => ({
    render: jest.fn(),
    destroy: jest.fn(),
    key: jest.fn(),
    append: jest.fn()
  })),
  box: jest.fn(() => ({}))
}));

jest.mock('blessed-contrib', () => ({
  grid: jest.fn(() => ({
    set: jest.fn(() => ({
      setText: jest.fn(),
      setPercent: jest.fn(),
      setData: jest.fn(),
      setContent: jest.fn(),
      clearItems: jest.fn(),
      log: jest.fn(),
      focus: jest.fn()
    }))
  })),
  bigText: jest.fn(),
  gauge: jest.fn(),
  line: jest.fn(),
  table: jest.fn(),
  log: jest.fn(),
  sparkline: jest.fn(),
  stackedBar: jest.fn(),
  box: jest.fn(() => ({
    setContent: jest.fn()
  }))
}));

// Mock LiveTail
jest.mock('../src/cli/liveTail', () => ({
  LiveTail: jest.fn(() => ({
    start: jest.fn().mockResolvedValue(undefined),
    stop: jest.fn(),
    on: jest.fn()
  }))
}));

describe('Dashboard Business Logic', () => {
  let dashboard;
  let mockLogger;
  
  beforeEach(() => {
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
    if (dashboard && dashboard.stop) {
      try {
        dashboard.stop(false); // Don't exit process in tests
      } catch (error) {
        // Ignore cleanup errors in test environment
      }
    }
  });
  
  describe('Constructor and Initialization', () => {
    test('should initialize with default options', () => {
      dashboard = new Dashboard({ logger: mockLogger });
      
      expect(dashboard.options.refreshInterval).toBe(1000);
      expect(dashboard.options.logDir).toBe('./logs');
      expect(dashboard.options.showProgress).toBe(true);
      expect(dashboard.options.showErrors).toBe(true);
      expect(dashboard.options.showPerformance).toBe(true);
    });
    
    test('should accept custom options', () => {
      const customOptions = {
        refreshInterval: 500,
        logDir: '/custom/logs',
        showProgress: false,
        showErrors: false,
        showPerformance: false
      };
      
      dashboard = new Dashboard({ ...customOptions, logger: mockLogger });
      
      expect(dashboard.options.refreshInterval).toBe(500);
      expect(dashboard.options.logDir).toBe('/custom/logs');
      expect(dashboard.options.showProgress).toBe(false);
      expect(dashboard.options.showErrors).toBe(false);
      expect(dashboard.options.showPerformance).toBe(false);
    });
    
    test('should initialize metrics', () => {
      dashboard = new Dashboard({ logger: mockLogger });
      
      expect(dashboard.metrics.slots.total).toBe(0);
      expect(dashboard.metrics.slots.completed).toBe(0);
      expect(dashboard.metrics.slots.failed).toBe(0);
      expect(dashboard.metrics.processes.size).toBe(0);
      expect(dashboard.metrics.errors).toEqual([]);
    });
    
    test('should initialize state', () => {
      dashboard = new Dashboard({ logger: mockLogger });
      
      expect(dashboard.isRunning).toBe(false);
      expect(dashboard.currentView).toBe('overview');
      expect(dashboard.updateTimer).toBeNull();
    });
  });
  
  describe('Log Entry Processing', () => {
    beforeEach(() => {
      dashboard = new Dashboard({ logger: mockLogger });
    });
    
    test('should process slot_start entries correctly', () => {
      const entry = {
        event: 'slot_start',
        processId: 'test-process',
        slot: 123,
        timestamp: new Date().toISOString()
      };
      
      dashboard.processLogEntry(entry);
      
      expect(dashboard.metrics.slots.total).toBe(1);
      expect(dashboard.metrics.slots.inProgress).toBe(1);
      expect(dashboard.metrics.processes.size).toBe(1);
      expect(dashboard.metrics.processes.get('test-process')).toBeTruthy();
      expect(dashboard.metrics.processes.get('test-process').totalSlots).toBe(1);
    });
    
    test('should process slot_complete entries correctly', () => {
      // First add a start entry
      const startEntry = {
        event: 'slot_start',
        processId: 'test-process',
        slot: 123,
        timestamp: new Date().toISOString()
      };
      dashboard.processLogEntry(startEntry);
      
      // Then add complete entry
      const completeEntry = {
        event: 'slot_complete',
        processId: 'test-process',
        slot: 123,
        duration: 100,
        timestamp: new Date().toISOString()
      };
      dashboard.processLogEntry(completeEntry);
      
      expect(dashboard.metrics.slots.completed).toBe(1);
      expect(dashboard.metrics.slots.inProgress).toBe(0);
      expect(dashboard.metrics.processes.get('test-process').completedSlots).toBe(1);
      expect(dashboard.metrics.processes.get('test-process').averageDuration).toBe(100);
    });
    
    test('should process slot_error entries correctly', () => {
      const errorEntry = {
        event: 'slot_error',
        processId: 'test-process',
        slot: 123,
        error: 'Test error',
        timestamp: new Date().toISOString()
      };
      
      dashboard.processLogEntry(errorEntry);
      
      expect(dashboard.metrics.slots.failed).toBe(1);
      expect(dashboard.metrics.errors.length).toBe(1);
      expect(dashboard.metrics.errors[0].error).toBe('Test error');
    });
    
    test('should update performance metrics correctly', () => {
      const entry = {
        event: 'slot_complete',
        processId: 'test-process',
        slot: 123,
        duration: 150,
        timestamp: new Date().toISOString()
      };
      
      dashboard.processLogEntry(entry);
      
      expect(dashboard.metrics.performance.responseTimes).toBeTruthy();
      expect(dashboard.metrics.performance.responseTimes.length).toBe(1);
      expect(dashboard.metrics.performance.responseTimes[0]).toBe(150);
    });
    
    test('should update timeline correctly', () => {
      const entry = {
        event: 'slot_start',
        processId: 'test-process',
        slot: 123,
        timestamp: new Date().toISOString()
      };
      
      dashboard.processLogEntry(entry);
      
      expect(dashboard.metrics.timeline.length).toBe(1);
      expect(dashboard.metrics.timeline[0].inProgress).toBe(1);
    });
  });
  
  describe('View Management', () => {
    beforeEach(() => {
      dashboard = new Dashboard({ logger: mockLogger });
      // Mock the statusBar widget
      dashboard.widgets.statusBar = {
        setContent: jest.fn()
      };
    });
    
    test('should switch views correctly', () => {
      dashboard.switchView('processes');
      expect(dashboard.currentView).toBe('processes');
      
      dashboard.switchView('errors');
      expect(dashboard.currentView).toBe('errors');
      
      dashboard.switchView('performance');
      expect(dashboard.currentView).toBe('performance');
      
      dashboard.switchView('overview');
      expect(dashboard.currentView).toBe('overview');
    });
    
    test('should refresh dashboard', () => {
      expect(() => dashboard.refreshDashboard()).not.toThrow();
      expect(mockLogger.debug).toHaveBeenCalledWith('Manual dashboard refresh');
    });
  });
  
  describe('Error Handling', () => {
    test('should handle initialization errors gracefully', () => {
      // Dashboard initialization might fail in test environment due to terminal requirements
      expect(() => {
        dashboard = new Dashboard({ logger: mockLogger });
      }).not.toThrow();
    });
    
    test('should handle invalid log entry processing', () => {
      dashboard = new Dashboard({ logger: mockLogger });
      
      const invalidEntry = {
        // Missing required fields
        timestamp: new Date().toISOString()
      };
      
      expect(() => dashboard.processLogEntry(invalidEntry)).not.toThrow();
    });
  });
  
  describe('Performance Metrics', () => {
    beforeEach(() => {
      dashboard = new Dashboard({ logger: mockLogger });
    });
    
    test('should calculate error rate correctly', () => {
      dashboard.metrics.slots.total = 100;
      dashboard.metrics.slots.failed = 5;
      
      dashboard.updatePerformanceMetrics(100);
      
      expect(dashboard.metrics.performance.errorRate).toBe(5);
    });
    
    test('should maintain response time history', () => {
      // Add multiple response times
      for (let i = 0; i < 150; i++) {
        dashboard.updatePerformanceMetrics(100 + i);
      }
      
      expect(dashboard.metrics.performance.responseTimes.length).toBe(100); // Should be limited to 100
      expect(dashboard.metrics.performance.responseTimes[0]).toBe(150); // Should contain recent values
    });
  });
  
  describe('Integration with LiveTail', () => {
    test('should setup live tail integration', () => {
      dashboard = new Dashboard({ logger: mockLogger });
      
      expect(dashboard.liveTail).toBeTruthy();
      expect(dashboard.liveTail.on).toHaveBeenCalledWith('log', expect.any(Function));
    });
    
    test('should handle live tail events', () => {
      dashboard = new Dashboard({ logger: mockLogger });
      
      // Get the event handler that was registered
      const logHandler = dashboard.liveTail.on.mock.calls.find(
        call => call[0] === 'log'
      )[1];
      
      const testEntry = {
        event: 'slot_start',
        processId: 'test-process',
        slot: 123,
        timestamp: new Date().toISOString()
      };
      
      // Simulate a log event
      logHandler(testEntry);
      
      expect(dashboard.metrics.slots.total).toBe(1);
      expect(dashboard.metrics.processes.size).toBe(1);
    });
  });
});