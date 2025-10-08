/**
 * Integration tests for Phase 4 system with real-world scenarios
 */

const { Phase4Integration } = require('../../src/integrations/phase4');
const fs = require('fs');
const path = require('path');

describe('Phase4Integration - Real World Scenarios', () => {
  let phase4;
  const testDataDir = './test-phase4-realworld';
  
  beforeEach(async () => {
    // Clean up test directory
    if (fs.existsSync(testDataDir)) {
      fs.rmSync(testDataDir, { recursive: true, force: true });
    }
    
    phase4 = new Phase4Integration({
      enabled: true,
      autoStart: false
    });
    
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
  
  describe('Real-world Hydration Scenarios', () => {
    test('should handle multiple process hydration with performance tracking', async () => {
      await phase4.start();
      
      // Simulate hydration of multiple processes
      const processes = ['proc-ao-001', 'proc-ao-002', 'proc-ao-003'];
      const slotsPerProcess = 50;
      
      for (const processId of processes) {
        for (let slot = 0; slot < slotsPerProcess; slot++) {
          const duration = 1000 + Math.random() * 500; // 1000-1500ms
          const status = Math.random() > 0.1 ? 'success' : 'failed'; // 90% success rate
          
          phase4.recordSlotData({
            processId,
            slot,
            duration,
            status,
            timestamp: new Date().toISOString(),
            environment: 'production',
            version: '2.0.0'
          });
          
          // Small delay to simulate real timing
          await new Promise(resolve => setTimeout(resolve, 10));
        }
      }
      
      // Generate comprehensive report
      const report = phase4.getAnalyticsReport({
        includePredictions: true,
        includeTrends: true,
        includeBottlenecks: true,
        includeProcessProfiles: true
      });
      
      expect(report.summary.totalDataPoints).toBe(processes.length * slotsPerProcess);
      expect(report.summary.totalProcesses).toBe(processes.length);
      expect(Object.keys(report.processProfiles).length).toBe(processes.length);
      
      // Check that predictions are available
      const predictions = Object.keys(report.predictions || {});
      expect(predictions.length).toBeGreaterThan(0);
    });
    
    test('should detect performance degradation over time', async () => {
      await phase4.start();
      
      const processId = 'degrading-process';
      
      // Simulate degrading performance over 100 slots
      for (let slot = 0; slot < 100; slot++) {
        const baseDuration = 1000;
        const degradationFactor = 1 + (slot / 100) * 0.5; // 50% degradation over time
        const duration = baseDuration * degradationFactor;
        
        phase4.recordSlotData({
          processId,
          slot,
          duration,
          status: 'success',
          timestamp: new Date(Date.now() - (100 - slot) * 60000).toISOString() // Spread over time
        });
      }
      
      const report = phase4.getAnalyticsReport({ includeTrends: true });
      const trend = report.trends[processId];
      
      expect(trend).toBeDefined();
      expect(trend.trend).toBe('degrading');
      expect(trend.slope).toBeGreaterThan(0);
      expect(trend.correlation).toBeGreaterThan(0.7); // Strong correlation
    });
    
    test('should predict ETA for ongoing hydration', async () => {
      await phase4.start();
      
      const processId = 'ongoing-process';
      const totalSlots = 200;
      const completedSlots = 75;
      
      // Record historical data for prediction
      for (let slot = 0; slot < completedSlots; slot++) {
        phase4.recordSlotData({
          processId,
          slot,
          duration: 1200 + Math.random() * 200, // Consistent ~1200ms duration
          status: 'success'
        });
      }
      
      // Predict ETA for remaining slots
      const prediction = phase4.predictETA(processId, completedSlots, totalSlots);
      
      expect(prediction.success).toBe(true);
      expect(prediction.remainingSlots).toBe(totalSlots - completedSlots);
      expect(prediction.eta).toBeGreaterThan(0);
      expect(prediction.confidence).toBeGreaterThan(0.8); // High confidence with consistent data
      expect(prediction.averageDurationPerSlot).toBeCloseTo(1200, -2); // Within 100ms
    });
  });
  
  describe('Export and Integration Scenarios', () => {
    test('should export data in multiple formats for different systems', async () => {
      await phase4.start();
      
      // Add test data
      for (let i = 0; i < 20; i++) {
        phase4.recordSlotData({
          processId: `test-proc-${i % 3}`,
          slot: i,
          duration: 1000 + i * 50,
          status: i % 5 === 0 ? 'failed' : 'success',
          environment: i % 2 === 0 ? 'production' : 'staging'
        });
      }
      
      // Test different export formats
      const formats = ['json', 'csv', 'prometheus', 'datadog', 'grafana'];
      
      for (const format of formats) {
        const analyticsData = phase4.analytics.exportData('json', {
          includeHistorical: true,
          includeProfiles: true
        });
        
        const data = JSON.parse(analyticsData);
        const result = await phase4.exportData(data, format, {
          saveToFile: false
        });
        
        expect(result.success).toBe(true);
        expect(result.format).toBe(format);
        expect(result.data).toBeDefined();
        expect(result.data.length).toBeGreaterThan(0);
        
        // Verify format-specific content
        if (format === 'prometheus') {
          expect(result.data).toContain('# HELP');
          expect(result.data).toContain('# TYPE');
          expect(result.data).toContain('hydrate_');
        } else if (format === 'json') {
          const parsed = JSON.parse(result.data);
          expect(parsed.timestamp).toBeDefined();
          expect(parsed.data).toBeDefined();
        }
      }
    });
    
    test('should handle webhook notifications for critical events', async () => {
      await phase4.start();
      
      // Configure webhook endpoints for testing
      phase4.config.setExportsConfig({
        webhookEndpoints: ['http://localhost:8080/webhook', 'http://localhost:8081/webhook']
      });
      
      // Simulate critical events
      const criticalEvents = [
        {
          type: 'critical',
          severity: 'critical',
          title: 'Process Failure',
          message: 'Process proc-123 failed to hydrate',
          context: { processId: 'proc-123', slot: 100, error: 'Network timeout' }
        },
        {
          type: 'performance',
          severity: 'high',
          title: 'Performance Degradation',
          message: 'Process proc-456 showing 300% performance degradation',
          context: { processId: 'proc-456', currentDuration: 3000, averageDuration: 1000 }
        }
      ];
      
      for (const event of criticalEvents) {
        const result = await phase4.sendNotification(event);
        
        expect(result).toBeDefined();
        expect(result.results).toHaveLength(2); // Two webhook endpoints
        expect(result.stats.totalSent).toBe(2);
      }
    });
  });
  
  describe('Performance Optimization Scenarios', () => {
    test('should optimize memory usage for large datasets', async () => {
      await phase4.start();
      
      // Simulate large dataset processing
      const largeDataset = [];
      for (let i = 0; i < 1000; i++) {
        largeDataset.push({
          processId: `proc-${i % 10}`,
          slot: i,
          duration: 1000 + Math.random() * 500,
          status: Math.random() > 0.05 ? 'success' : 'failed',
          metadata: {
            memoryUsage: Math.random() * 1000000,
            cpuUsage: Math.random() * 100,
            networkLatency: Math.random() * 200
          }
        });
      }
      
      // Test dataset optimization
      const optimization = phase4.optimizer.optimizeLargeDataset(largeDataset, {
        memoryLimit: 10 * 1024 * 1024 // 10MB limit
      });
      
      expect(optimization.requiresOptimization).toBe(true);
      expect(optimization.chunkSize).toBeDefined();
      expect(optimization.totalChunks).toBeGreaterThan(1);
      
      // Process in chunks
      const processor = (item) => ({
        ...item,
        processed: true,
        normalizedDuration: item.duration / 1000
      });
      
      const results = await phase4.optimizer.processInChunks(largeDataset, processor, {
        chunkSize: 100,
        onProgress: (progress) => {
          expect(progress.chunk).toBeDefined();
          expect(progress.totalChunks).toBeDefined();
          expect(progress.percentage).toBeGreaterThanOrEqual(0);
          expect(progress.percentage).toBeLessThanOrEqual(100);
        }
      });
      
      expect(results).toHaveLength(largeDataset.length);
      expect(results[0].processed).toBe(true);
    });
    
    test('should perform log compression and cleanup', async () => {
      await phase4.start();
      
      // Create test log files
      const logDir = path.join(testDataDir, 'logs');
      const activeDir = path.join(logDir, 'active');
      fs.mkdirSync(activeDir, { recursive: true });
      
      // Create old log files that should be compressed
      const oldFiles = ['app-2023-01-01.log', 'app-2023-01-02.log', 'app-2023-01-03.log'];
      oldFiles.forEach(file => {
        const filePath = path.join(activeDir, file);
        const content = 'x'.repeat(5000); // 5KB content
        fs.writeFileSync(filePath, content);
        
        // Set old modification time
        const oldDate = new Date('2023-01-15');
        fs.utimesSync(filePath, oldDate, oldDate);
      });
      
      // Create recent file that should not be compressed
      const recentFile = path.join(activeDir, 'app-2024-01-01.log');
      fs.writeFileSync(recentFile, 'recent content');
      
      // Perform cleanup
      await phase4.optimizer.compressOldLogs();
      
      // Verify old files were compressed
      const compressedDir = path.join(logDir, 'compressed');
      oldFiles.forEach(file => {
        const compressedFile = path.join(compressedDir, `${file}.gz`);
        expect(fs.existsSync(compressedFile)).toBe(true);
        
        const originalFile = path.join(activeDir, file);
        expect(fs.existsSync(originalFile)).toBe(false);
      });
      
      // Verify recent file was not compressed
      expect(fs.existsSync(recentFile)).toBe(true);
      expect(fs.existsSync(`${recentFile}.gz`)).toBe(false);
    });
    
    test('should provide optimization recommendations', async () => {
      await phase4.start();
      
      // Simulate high memory usage
      for (let i = 0; i < 100; i++) {
        phase4.recordSlotData({
          processId: 'memory-heavy-process',
          slot: i,
          duration: 2000,
          status: 'success',
          metadata: {
            largeData: 'x'.repeat(10000) // Large metadata
          }
        });
      }
      
      // Get optimization recommendations
      const recommendations = phase4.optimizer.getOptimizationRecommendations();
      
      expect(Array.isArray(recommendations)).toBe(true);
      
      // Check for memory-related recommendations
      const memoryRecs = recommendations.filter(r => r.type === 'memory');
      if (memoryRecs.length > 0) {
        expect(memoryRecs[0].priority).toBeDefined();
        expect(memoryRecs[0].message).toContain('memory');
      }
    });
  });
  
  describe('Configuration Management Scenarios', () => {
    test('should manage complex configuration scenarios', async () => {
      await phase4.start();
      
      // Test analytics configuration
      phase4.config.setAnalyticsConfig({
        enabled: true,
        historicalDataLimit: 5000,
        confidenceLevel: 0.95,
        trendAnalysisWindow: 200,
        predictionAccuracyThreshold: 0.85
      });
      
      const analyticsConfig = phase4.config.getAnalyticsConfig();
      expect(analyticsConfig.historicalDataLimit).toBe(5000);
      expect(analyticsConfig.confidenceLevel).toBe(0.95);
      
      // Test export configuration
      phase4.config.setExportsConfig({
        enabled: true,
        webhookEndpoints: ['http://webhook1.com', 'http://webhook2.com'],
        exportRetentionDays: 60,
        compressExports: true
      });
      
      const exportsConfig = phase4.config.getExportsConfig();
      expect(exportsConfig.webhookEndpoints).toHaveLength(2);
      expect(exportsConfig.exportRetentionDays).toBe(60);
      
      // Test performance configuration
      phase4.config.setPerformanceConfig({
        enabled: true,
        maxMemoryUsage: 256 * 1024 * 1024, // 256MB
        bufferSize: 32 * 1024, // 32KB
        cleanupInterval: 1800000 // 30 minutes
      });
      
      const performanceConfig = phase4.config.getPerformanceConfig();
      expect(performanceConfig.maxMemoryUsage).toBe(256 * 1024 * 1024);
      expect(performanceConfig.bufferSize).toBe(32 * 1024);
    });
    
    test('should export and import configuration', async () => {
      await phase4.start();
      
      // Modify configuration
      phase4.config.setAnalyticsConfig({
        enabled: false,
        dataDir: './custom-analytics'
      });
      
      phase4.config.setExportsConfig({
        enabled: true,
        webhookEndpoints: ['http://custom-webhook.com']
      });
      
      // Export configuration
      const exportedConfig = phase4.config.exportConfig('json');
      expect(typeof exportedConfig).toBe('string');
      
      const parsedConfig = JSON.parse(exportedConfig);
      expect(parsedConfig.analytics.enabled).toBe(false);
      expect(parsedConfig.analytics.dataDir).toBe('./custom-analytics');
      expect(parsedConfig.exports.webhookEndpoints).toContain('http://custom-webhook.com');
      
      // Test YAML export
      const yamlConfig = phase4.config.exportConfig('yaml');
      expect(yamlConfig).toContain('analytics:');
      expect(yamlConfig).toContain('enabled: false');
    });
  });
  
  describe('Error Handling and Recovery Scenarios', () => {
    test('should handle invalid data gracefully', async () => {
      await phase4.start();
      
      // Test various invalid data scenarios
      const invalidDataPoints = [
        null,
        undefined,
        {},
        { processId: null },
        { processId: 'test', slot: 'invalid' },
        { processId: 'test', slot: 1, duration: 'invalid' },
        { processId: 'test', slot: 1, duration: 1000, status: null }
      ];
      
      invalidDataPoints.forEach(data => {
        expect(() => {
          phase4.recordSlotData(data);
        }).not.toThrow();
      });
      
      // System should still be functional
      const status = phase4.getStatus();
      expect(status.initialized).toBe(true);
    });
    
    test('should handle export failures gracefully', async () => {
      await phase4.start();
      
      // Add some data
      phase4.recordSlotData({
        processId: 'test-process',
        slot: 1,
        duration: 1000,
        status: 'success'
      });
      
      // Test invalid export format
      await expect(
        phase4.exportData({}, 'invalid-format')
      ).rejects.toThrow('Unsupported export format: invalid-format');
      
      // Test with valid format but no data
      const result = await phase4.exportData([], 'json', {
        saveToFile: false
      });
      
      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
    });
    
    test('should handle webhook failures gracefully', async () => {
      await phase4.start();
      
      // Configure invalid webhook endpoints
      phase4.config.setExportsConfig({
        webhookEndpoints: ['http://invalid-url-12345.com', 'http://another-invalid-url.com']
      });
      
      const result = await phase4.sendNotification({
        type: 'test',
        message: 'Test notification'
      });
      
      expect(result.success).toBe(false);
      expect(result.results).toBeDefined();
      expect(result.results.length).toBe(2);
      
      // All webhooks should have failed
      result.results.forEach(r => {
        expect(r.success).toBe(false);
      });
    });
  });
  
  describe('System Integration Scenarios', () => {
    test('should integrate with existing slot logger system', async () => {
      await phase4.start();
      
      // Simulate data from existing slot logger
      const slotLoggerData = [
        {
          event: 'slot_start',
          processId: 'existing-process-1',
          slot: 1,
          target: 100,
          timestamp: new Date().toISOString()
        },
        {
          event: 'slot_complete',
          processId: 'existing-process-1',
          slot: 1,
          duration: 1200,
          timestamp: new Date().toISOString()
        },
        {
          event: 'slot_error',
          processId: 'existing-process-2',
          slot: 2,
          error: 'Network timeout',
          retryCount: 1,
          timestamp: new Date().toISOString()
        }
      ];
      
      // Convert slot logger format to analytics format
      slotLoggerData.forEach(entry => {
        const analyticsData = {
          processId: entry.processId,
          slot: entry.slot,
          duration: entry.duration || 0,
          status: entry.event === 'slot_complete' ? 'success' : 
                  entry.event === 'slot_error' ? 'failed' : 'retry',
          timestamp: entry.timestamp,
          retryCount: entry.retryCount || 0,
          error: entry.error || null
        };
        
        phase4.recordSlotData(analyticsData);
      });
      
      const report = phase4.getAnalyticsReport();
      expect(report.summary.totalDataPoints).toBe(3);
      expect(Object.keys(report.processProfiles).length).toBe(2);
    });
    
    test('should provide dashboard-ready analytics data', async () => {
      await phase4.start();
      
      // Generate dashboard-friendly data
      for (let i = 0; i < 50; i++) {
        phase4.recordSlotData({
          processId: `dashboard-proc-${i % 5}`,
          slot: i,
          duration: 1000 + Math.sin(i / 10) * 200, // Sinusoidal pattern
          status: i % 10 === 0 ? 'failed' : 'success',
          timestamp: new Date(Date.now() - (50 - i) * 60000).toISOString()
        });
      }
      
      const dashboardData = phase4.getAnalyticsReport({
        includeProcessProfiles: true,
        includeTrends: true,
        includeBottlenecks: true
      });
      
      // Verify data is suitable for dashboard visualization
      expect(dashboardData.processProfiles).toBeDefined();
      expect(dashboardData.trends).toBeDefined();
      expect(dashboardData.bottlenecks).toBeDefined();
      
      // Check that data can be easily consumed by dashboard widgets
      Object.values(dashboardData.processProfiles).forEach(profile => {
        expect(profile.totalSlots).toBeDefined();
        expect(profile.successRate).toBeDefined();
        expect(profile.averageDuration).toBeDefined();
        expect(profile.performanceScore).toBeDefined();
      });
    });
  });
  
  describe('Performance and Scalability Scenarios', () => {
    test('should handle high-frequency data recording', async () => {
      await phase4.start();
      
      const startTime = Date.now();
      const recordCount = 1000;
      
      // Record data at high frequency
      for (let i = 0; i < recordCount; i++) {
        phase4.recordSlotData({
          processId: 'high-frequency-process',
          slot: i,
          duration: 1000,
          status: 'success'
        });
      }
      
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      // Should handle 1000 records reasonably quickly
      expect(duration).toBeLessThan(5000); // 5 seconds max
      
      const status = phase4.getStatus();
      expect(status.metrics.analyticsEvents).toBe(recordCount);
    });
    
    test('should handle concurrent operations efficiently', async () => {
      await phase4.start();
      
      // Simulate concurrent operations
      const operations = [
        // Data recording
        () => phase4.recordSlotData({
          processId: 'concurrent-1',
          slot: 1,
          duration: 1000,
          status: 'success'
        }),
        
        // Export operation
        () => phase4.exportData([{ test: 'data' }], 'json', { saveToFile: false }),
        
        // Analytics report
        () => phase4.getAnalyticsReport(),
        
        // Status check
        () => phase4.getStatus()
      ];
      
      // Run operations concurrently
      const promises = operations.map(op => Promise.resolve(op()));
      const results = await Promise.all(promises);
      
      // All operations should complete successfully
      expect(results).toHaveLength(operations.length);
      results.forEach(result => {
        expect(result).toBeDefined();
      });
    });
  });
});