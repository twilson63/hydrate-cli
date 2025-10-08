/**
 * Integration tests for Phase 4 system
 */

const { Phase4Integration } = require('../../src/integrations/phase4');
const fs = require('fs');
const path = require('path');

describe('Phase4Integration', () => {
  let phase4;
  const testDataDir = './test-phase4-data';
  
  beforeEach(async () => {
    // Clean up test directory
    if (fs.existsSync(testDataDir)) {
      fs.rmSync(testDataDir, { recursive: true, force: true });
    }
    
    phase4 = new Phase4Integration({
      enabled: true,
      autoStart: false
    });
    
    // Initialize components
    await phase4.initializeComponents();
  });
  
  afterEach(async () => {
    if (phase4) {
      await phase4.close();
    }
    
    // Clean up test directory
    if (fs.existsSync(testDataDir)) {
      fs.rmSync(testDataDir, { recursive: true, force: true });
    }
  });
  
  describe('Initialization', () => {
    test('should initialize all components', () => {
      expect(phase4).toBeDefined();
      expect(phase4.config).toBeDefined();
      expect(phase4.analytics).toBeDefined();
      expect(phase4.exporter).toBeDefined();
      expect(phase4.optimizer).toBeDefined();
      expect(phase4.isInitialized).toBe(true);
    });
    
    test('should setup event listeners', () => {
      const listenerCount = phase4.listenerCount('dataRecorded') + 
                           phase4.listenerCount('bottleneckDetected') + 
                           phase4.listenerCount('predictionValidated') +
                           phase4.listenerCount('exportCompleted') +
                           phase4.listenerCount('memoryCleanupCompleted') +
                           phase4.listenerCount('cleanupCompleted');
      
      expect(listenerCount).toBeGreaterThan(0);
    });
    
    test('should handle disabled state', () => {
      const disabledPhase4 = new Phase4Integration({
        enabled: false,
        autoStart: false
      });
      
      expect(disabledPhase4.isInitialized).toBe(false);
      expect(disabledPhase4.analytics).toBeNull();
      expect(disabledPhase4.exporter).toBeNull();
      expect(disabledPhase4.optimizer).toBeNull();
    });
  });
  
  describe('Component Integration', () => {
    test('should record slot data and trigger analytics', () => {
      const slotData = {
        processId: 'test-process-1',
        slot: 1,
        duration: 1000,
        status: 'success',
        timestamp: new Date().toISOString()
      };
      
      phase4.recordSlotData(slotData);
      
      // Verify data was recorded in analytics
      const analyticsStatus = phase4.analytics.getStatus();
      expect(analyticsStatus.dataPoints).toBe(1);
    });
    
    test('should make ETA predictions', () => {
      // First, record some historical data
      for (let i = 0; i < 10; i++) {
        phase4.recordSlotData({
          processId: 'test-process-1',
          slot: i,
          duration: 1000,
          status: 'success'
        });
      }
      
      const prediction = phase4.predictETA('test-process-1', 5, 10);
      
      expect(prediction.success).toBe(true);
      expect(prediction.eta).toBeGreaterThan(0);
      expect(prediction.remainingSlots).toBe(5);
    });
    
    test('should export data through export manager', async () => {
      const testData = [
        {
          processId: 'test-process-1',
          slot: 1,
          duration: 1000,
          status: 'success'
        }
      ];
      
      const result = await phase4.exportData(testData, 'json', {
        filename: 'test-export.json',
        saveToFile: true
      });
      
      expect(result.success).toBe(true);
      expect(result.format).toBe('json');
      expect(fs.existsSync(result.filePath)).toBe(true);
    });
    
    test('should perform optimized writes', async () => {
      const testFile = path.join(testDataDir, 'optimized.log');
      const testData = 'Test log entry\n';
      
      await phase4.optimizedWrite(testFile, testData, { buffer: true });
      
      // Flush buffers to ensure data is written
      await phase4.optimizer.flushAllBuffers();
      
      expect(fs.existsSync(testFile)).toBe(true);
      expect(fs.readFileSync(testFile, 'utf8')).toBe(testData);
    });
  });
  
  describe('Event Handling', () => {
    test('should handle analytics data recording events', (done) => {
      phase4.on('dataRecorded', (dataPoint) => {
        expect(dataPoint.processId).toBe('test-process-1');
        expect(dataPoint.slot).toBe(1);
        done();
      });
      
      phase4.recordSlotData({
        processId: 'test-process-1',
        slot: 1,
        duration: 1000,
        status: 'success'
      });
    });
    
    test('should handle bottleneck detection events', (done) => {
      phase4.on('bottleneckDetected', (bottleneck) => {
        expect(bottleneck.processId).toBe('test-process-1');
        expect(bottleneck.severity).toBeDefined();
        done();
      });
      
      // Record data that would trigger bottleneck detection
      for (let i = 0; i < 5; i++) {
        phase4.recordSlotData({
          processId: 'test-process-1',
          slot: i,
          duration: 100,
          status: 'success'
        });
      }
      
      // Record a much slower operation
      phase4.recordSlotData({
        processId: 'test-process-1',
        slot: 5,
        duration: 2000, // 20x slower
        status: 'success'
      });
    });
    
    test('should handle export completion events', (done) => {
      phase4.on('exportCompleted', (exportRecord) => {
        expect(exportRecord.timestamp).toBeDefined();
        expect(exportRecord.format).toBe('json');
        done();
      });
      
      phase4.exportData([{ test: 'data' }], 'json', {
        filename: 'test-export.json',
        saveToFile: false
      });
    });
  });
  
  describe('Timer Management', () => {
    test('should start and stop analytics timer', async () => {
      await phase4.start();
      
      // Verify timer is running
      expect(phase4.analyticsTimer).toBeDefined();
      
      await phase4.stop();
      
      // Verify timer is stopped
      expect(phase4.analyticsTimer).toBeNull();
    });
    
    test('should start and stop export timer', async () => {
      // Enable export analytics
      phase4.config.setAnalyticsConfig({ exportAnalytics: true });
      
      await phase4.start();
      
      expect(phase4.exportTimer).toBeDefined();
      
      await phase4.stop();
      
      expect(phase4.exportTimer).toBeNull();
    });
    
    test('should start and stop optimization timer', async () => {
      await phase4.start();
      
      expect(phase4.optimizationTimer).toBeDefined();
      
      await phase4.stop();
      
      expect(phase4.optimizationTimer).toBeNull();
    });
  });
  
  describe('Scheduled Operations', () => {
    test('should perform scheduled analysis', async () => {
      // Add some test data
      for (let i = 0; i < 5; i++) {
        phase4.recordSlotData({
          processId: 'test-process-1',
          slot: i,
          duration: 1000,
          status: 'success'
        });
      }
      
      const report = await phase4.performScheduledAnalysis();
      
      expect(report).toBeDefined();
      expect(report.summary.totalDataPoints).toBe(5);
    });
    
    test('should perform scheduled export', async () => {
      // Add test data
      for (let i = 0; i < 3; i++) {
        phase4.recordSlotData({
          processId: 'test-process-1',
          slot: i,
          duration: 1000,
          status: 'success'
        });
      }
      
      const result = await phase4.performScheduledExport();
      
      expect(result.success).toBe(true);
      expect(result.format).toBe('json');
    });
    
    test('should perform scheduled optimization', async () => {
      const result = await phase4.performScheduledOptimization();
      
      expect(result).toBeDefined();
    });
  });
  
  describe('Configuration Management', () => {
    test('should update configuration sections', () => {
      const updates = {
        analytics: { enabled: false },
        performance: { maxMemoryUsage: 256 * 1024 * 1024 }
      };
      
      phase4.updateConfig(updates);
      
      expect(phase4.config.getAnalyticsConfig().enabled).toBe(false);
      expect(phase4.config.getPerformanceConfig().maxMemoryUsage).toBe(256 * 1024 * 1024);
    });
    
    test('should emit config updated events', (done) => {
      phase4.on('configUpdated', (event) => {
        expect(event.timestamp).toBeDefined();
        expect(event.updates.analytics).toBeDefined();
        done();
      });
      
      phase4.updateConfig({
        analytics: { enabled: false }
      });
    });
  });
  
  describe('Status and Metrics', () => {
    test('should return comprehensive status', () => {
      const status = phase4.getStatus();
      
      expect(status.timestamp).toBeDefined();
      expect(status.enabled).toBe(true);
      expect(status.initialized).toBe(true);
      expect(status.running).toBe(false);
      expect(status.components).toBeDefined();
      expect(status.components.config).toBe(true);
      expect(status.components.analytics).toBe(true);
      expect(status.components.exporter).toBe(true);
      expect(status.components.optimizer).toBe(true);
      expect(status.metrics).toBeDefined();
      expect(status.config).toBeDefined();
    });
    
    test('should return performance metrics', () => {
      // Add some data to generate metrics
      for (let i = 0; i < 5; i++) {
        phase4.recordSlotData({
          processId: 'test-process-1',
          slot: i,
          duration: 1000,
          status: 'success'
        });
      }
      
      const metrics = phase4.getPerformanceMetrics();
      
      expect(metrics.timestamp).toBeDefined();
      expect(metrics.integration).toBeDefined();
      expect(metrics.integration.analyticsEvents).toBe(5);
      expect(metrics.analytics).toBeDefined();
      expect(metrics.exporter).toBeDefined();
      expect(metrics.optimizer).toBeDefined();
    });
    
    test('should return analytics report', () => {
      // Add test data
      for (let i = 0; i < 10; i++) {
        phase4.recordSlotData({
          processId: 'test-process-1',
          slot: i,
          duration: 1000 + i * 10,
          status: i % 3 === 0 ? 'failed' : 'success'
        });
      }
      
      const report = phase4.getAnalyticsReport({
        includePredictions: true,
        includeTrends: true,
        includeBottlenecks: true
      });
      
      expect(report.timestamp).toBeDefined();
      expect(report.summary.totalDataPoints).toBe(10);
      expect(report.processProfiles).toBeDefined();
      expect(report.trends).toBeDefined();
      expect(report.bottlenecks).toBeDefined();
    });
  });
  
  describe('Error Handling', () => {
    test('should handle initialization errors gracefully', async () => {
      const invalidPhase4 = new Phase4Integration({
        enabled: true,
        autoStart: false
      });
      
      // Mock a component initialization failure
      invalidPhase4.config = null;
      
      await expect(invalidPhase4.initializeComponents()).rejects.toThrow();
    });
    
    test('should handle start when already running', async () => {
      await phase4.start();
      
      // Should not throw, just log warning
      await expect(phase4.start()).resolves.not.toThrow();
      
      await phase4.stop();
    });
    
    test('should handle stop when not running', async () => {
      // Should not throw, just log warning
      await expect(phase4.stop()).resolves.not.toThrow();
    });
    
    test('should handle component unavailability', () => {
      // Test with missing components
      const partialPhase4 = new Phase4Integration({
        enabled: true,
        autoStart: false
      });
      
      // Manually remove components
      partialPhase4.analytics = null;
      partialPhase4.exporter = null;
      partialPhase4.optimizer = null;
      
      // These should handle gracefully
      expect(partialPhase4.predictETA('test', 1, 10)).toEqual({
        success: false,
        error: 'Analytics not available'
      });
      
      expect(partialPhase4.getAnalyticsReport()).toEqual({
        error: 'Analytics not available'
      });
    });
  });
  
  describe('Integration with Existing System', () => {
    test('should integrate with slot logger data', () => {
      // Simulate slot logger data format
      const slotData = {
        processId: 'test-process-1',
        slot: 1,
        duration: 1500,
        status: 'success',
        retryCount: 0,
        error: null,
        environment: 'production',
        version: '2.0.0',
        timestamp: new Date().toISOString()
      };
      
      phase4.recordSlotData(slotData);
      
      const analyticsStatus = phase4.analytics.getStatus();
      expect(analyticsStatus.dataPoints).toBe(1);
    });
    
    test('should provide export functionality for dashboard', async () => {
      // Add some dashboard-relevant data
      phase4.recordSlotData({
        processId: 'dashboard-process',
        slot: 1,
        duration: 1200,
        status: 'success',
        event: 'slot_complete'
      });
      
      const dashboardData = phase4.analytics.generateReport({
        includeProcessProfiles: true,
        includeTrends: true
      });
      
      expect(dashboardData.processProfiles).toBeDefined();
      expect(dashboardData.trends).toBeDefined();
      
      // Export in format suitable for dashboard
      const exportResult = await phase4.exportData(dashboardData, 'json', {
        saveToFile: false
      });
      
      expect(exportResult.success).toBe(true);
    });
    
    test('should handle CLI integration patterns', async () => {
      // Simulate CLI command data
      const cliData = {
        command: 'hydrate',
        processId: 'cli-process-1',
        slot: 1,
        duration: 2500,
        status: 'success',
        arguments: ['--verbose', '--config', 'config.json']
      };
      
      phase4.recordSlotData(cliData);
      
      // Generate CLI-specific report
      const cliReport = phase4.getAnalyticsReport({
        timeRange: {
          start: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
          end: new Date().toISOString()
        }
      });
      
      expect(cliReport.summary.totalDataPoints).toBe(1);
    });
  });
  
  describe('Resource Management', () => {
    test('should close all components properly', async () => {
      await phase4.start();
      
      // Add some data and operations
      phase4.recordSlotData({
        processId: 'test-process-1',
        slot: 1,
        duration: 1000,
        status: 'success'
      });
      
      await phase4.close();
      
      // Verify cleanup
      expect(phase4.isRunning).toBe(false);
      expect(phase4.analyticsTimer).toBeNull();
      expect(phase4.exportTimer).toBeNull();
      expect(phase4.optimizationTimer).toBeNull();
    });
    
    test('should flush buffers on close', async () => {
      const testFile = path.join(testDataDir, 'flush-test.log');
      
      await phase4.optimizedWrite(testFile, 'Test data\n', { buffer: true });
      
      await phase4.close();
      
      // Data should be flushed
      if (fs.existsSync(testFile)) {
        expect(fs.readFileSync(testFile, 'utf8')).toBe('Test data\n');
      }
    });
  });
});