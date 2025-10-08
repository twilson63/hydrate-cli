/**
 * Unit tests for Analytics Engine
 */

const { AnalyticsEngine } = require('../../src/utils/analytics');
const fs = require('fs');
const path = require('path');

describe('AnalyticsEngine', () => {
  let analytics;
  const testDataDir = './test-analytics-data';
  
  beforeEach(() => {
    // Clean up test directory
    if (fs.existsSync(testDataDir)) {
      fs.rmSync(testDataDir, { recursive: true, force: true });
    }
    
    analytics = new AnalyticsEngine({
      dataDir: testDataDir,
      historicalDataLimit: 1000,
      confidenceLevel: 0.95
    });
  });
  
  afterEach(() => {
    if (analytics) {
      analytics.close();
    }
    
    // Clean up test directory
    if (fs.existsSync(testDataDir)) {
      fs.rmSync(testDataDir, { recursive: true, force: true });
    }
  });
  
  describe('Initialization', () => {
    test('should initialize with default options', () => {
      expect(analytics).toBeDefined();
      expect(analytics.dataDir).toBe(testDataDir);
      expect(analytics.historicalDataLimit).toBe(1000);
      expect(analytics.confidenceLevel).toBe(0.95);
    });
    
    test('should create data directory if it does not exist', () => {
      expect(fs.existsSync(testDataDir)).toBe(true);
    });
    
    test('should load existing historical data', () => {
      // Create some test data
      const testData = [
        {
          timestamp: new Date().toISOString(),
          processId: 'test-process-1',
          slot: 1,
          duration: 1000,
          status: 'success'
        }
      ];
      
      fs.writeFileSync(
        path.join(testDataDir, 'historical-data.json'),
        JSON.stringify(testData, null, 2)
      );
      
      // Create new instance to test loading
      const newAnalytics = new AnalyticsEngine({
        dataDir: testDataDir
      });
      
      expect(newAnalytics.historicalData.length).toBe(1);
      expect(newAnalytics.historicalData[0].processId).toBe('test-process-1');
      
      newAnalytics.close();
    });
  });
  
  describe('Data Recording', () => {
    test('should record data point successfully', () => {
      const dataPoint = {
        processId: 'test-process-1',
        slot: 1,
        duration: 1000,
        status: 'success',
        metadata: { test: true }
      };
      
      analytics.recordDataPoint(dataPoint);
      
      expect(analytics.historicalData.length).toBe(1);
      expect(analytics.historicalData[0].processId).toBe('test-process-1');
      expect(analytics.historicalData[0].slot).toBe(1);
      expect(analytics.historicalData[0].duration).toBe(1000);
      expect(analytics.historicalData[0].status).toBe('success');
    });
    
    test('should update process profile on data recording', () => {
      const dataPoint = {
        processId: 'test-process-1',
        slot: 1,
        duration: 1000,
        status: 'success'
      };
      
      analytics.recordDataPoint(dataPoint);
      
      const profile = analytics.processProfiles.get('test-process-1');
      expect(profile).toBeDefined();
      expect(profile.totalSlots).toBe(1);
      expect(profile.completedSlots).toBe(1);
      expect(profile.averageDuration).toBe(1000);
      expect(profile.successRate).toBe(100);
    });
    
    test('should handle failed slots correctly', () => {
      const dataPoint = {
        processId: 'test-process-1',
        slot: 1,
        duration: 1000,
        status: 'failed'
      };
      
      analytics.recordDataPoint(dataPoint);
      
      const profile = analytics.processProfiles.get('test-process-1');
      expect(profile.totalSlots).toBe(1);
      expect(profile.completedSlots).toBe(0);
      expect(profile.failedSlots).toBe(1);
      expect(profile.successRate).toBe(0);
    });
    
    test('should detect bottlenecks for slow operations', () => {
      // First, establish a baseline with fast operations
      for (let i = 0; i < 5; i++) {
        analytics.recordDataPoint({
          processId: 'test-process-1',
          slot: i,
          duration: 100,
          status: 'success'
        });
      }
      
      // Then record a slow operation
      analytics.recordDataPoint({
        processId: 'test-process-1',
        slot: 5,
        duration: 2000, // 20x slower than average
        status: 'success'
      });
      
      const bottlenecks = Array.from(analytics.bottlenecks.values());
      expect(bottlenecks.length).toBeGreaterThan(0);
      expect(bottlenecks[0].severity).toBe('high');
    });
    
    test('should emit dataRecorded event', (done) => {
      analytics.on('dataRecorded', (dataPoint) => {
        expect(dataPoint.processId).toBe('test-process-1');
        done();
      });
      
      analytics.recordDataPoint({
        processId: 'test-process-1',
        slot: 1,
        duration: 1000,
        status: 'success'
      });
    });
  });
  
  describe('Performance Trend Analysis', () => {
    test('should analyze performance trends', () => {
      // Record multiple data points with increasing duration
      for (let i = 0; i < 10; i++) {
        analytics.recordDataPoint({
          processId: 'test-process-1',
          slot: i,
          duration: 100 + i * 50, // Increasing duration
          status: 'success'
        });
      }
      
      const trend = analytics.performanceTrends.get('test-process-1');
      expect(trend).toBeDefined();
      expect(trend.trend).toBe('degrading');
      expect(trend.slope).toBeGreaterThan(0);
      expect(trend.correlation).toBeGreaterThan(0.5);
    });
    
    test('should identify improving trends', () => {
      // Record multiple data points with decreasing duration
      for (let i = 0; i < 10; i++) {
        analytics.recordDataPoint({
          processId: 'test-process-1',
          slot: i,
          duration: 1000 - i * 50, // Decreasing duration
          status: 'success'
        });
      }
      
      const trend = analytics.performanceTrends.get('test-process-1');
      expect(trend.trend).toBe('improving');
      expect(trend.slope).toBeLessThan(0);
    });
    
    test('should identify stable trends', () => {
      // Record multiple data points with consistent duration
      for (let i = 0; i < 10; i++) {
        analytics.recordDataPoint({
          processId: 'test-process-1',
          slot: i,
          duration: 100 + (i % 2) * 10, // Slight variation
          status: 'success'
        });
      }
      
      const trend = analytics.performanceTrends.get('test-process-1');
      expect(trend.trend).toBe('stable');
    });
  });
  
  describe('ETA Prediction', () => {
    test('should predict ETA with sufficient data', () => {
      // Build up historical data
      for (let i = 0; i < 20; i++) {
        analytics.recordDataPoint({
          processId: 'test-process-1',
          slot: i,
          duration: 1000,
          status: 'success'
        });
      }
      
      const prediction = analytics.predictETA('test-process-1', 5, 10);
      
      expect(prediction.success).toBe(true);
      expect(prediction.eta).toBeGreaterThan(0);
      expect(prediction.remainingSlots).toBe(5);
      expect(prediction.averageDurationPerSlot).toBe(1000);
      expect(prediction.confidence).toBeGreaterThan(0);
    });
    
    test('should handle insufficient data gracefully', () => {
      const prediction = analytics.predictETA('test-process-1', 5, 10);
      
      expect(prediction.success).toBe(false);
      expect(prediction.error).toContain('Insufficient data');
      expect(prediction.confidence).toBe(0);
    });
    
    test('should handle target already reached', () => {
      // Add some data
      analytics.recordDataPoint({
        processId: 'test-process-1',
        slot: 10,
        duration: 1000,
        status: 'success'
      });
      
      const prediction = analytics.predictETA('test-process-1', 15, 10);
      
      expect(prediction.success).toBe(true);
      expect(prediction.eta).toBe(0);
      expect(prediction.confidence).toBe(1);
      expect(prediction.message).toContain('already reached');
    });
    
    test('should validate prediction accuracy', () => {
      // Build up historical data
      for (let i = 0; i < 10; i++) {
        analytics.recordDataPoint({
          processId: 'test-process-1',
          slot: i,
          duration: 1000,
          status: 'success'
        });
      }
      
      // Make prediction
      const prediction = analytics.predictETA('test-process-1', 5, 10);
      const predictionKey = `test-process-1-5-10`;
      
      // Simulate actual completion
      analytics.validatePrediction('test-process-1', 5, 950); // Close to predicted
      
      const validatedPrediction = analytics.predictions.get(predictionKey);
      expect(validatedPrediction.accuracy).toBeGreaterThan(0.9);
    });
  });
  
  describe('Report Generation', () => {
    test('should generate comprehensive report', () => {
      // Add test data
      for (let i = 0; i < 10; i++) {
        analytics.recordDataPoint({
          processId: 'test-process-1',
          slot: i,
          duration: 1000 + i * 10,
          status: i % 3 === 0 ? 'failed' : 'success',
          environment: 'test'
        });
      }
      
      const report = analytics.generateReport({
        includePredictions: true,
        includeTrends: true,
        includeBottlenecks: true,
        includeProcessProfiles: true
      });
      
      expect(report.timestamp).toBeDefined();
      expect(report.summary.totalDataPoints).toBe(10);
      expect(report.summary.totalProcesses).toBe(1);
      expect(report.processProfiles).toBeDefined();
      expect(report.trends).toBeDefined();
      expect(report.bottlenecks).toBeDefined();
      expect(report.predictions).toBeDefined();
      expect(report.statistics).toBeDefined();
    });
    
    test('should generate statistical report', () => {
      // Add test data with various durations
      const durations = [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000];
      for (let i = 0; i < durations.length; i++) {
        analytics.recordDataPoint({
          processId: 'test-process-1',
          slot: i,
          duration: durations[i],
          status: 'success'
        });
      }
      
      const report = analytics.generateReport({
        includeProcessProfiles: false,
        includeTrends: false,
        includeBottlenecks: false,
        includePredictions: false
      });
      
      const stats = report.statistics;
      expect(stats.sampleSize).toBe(10);
      expect(stats.mean).toBeCloseTo(550, 0);
      expect(stats.median).toBe(550);
      expect(stats.standardDeviation).toBeGreaterThan(0);
      expect(stats.min).toBe(100);
      expect(stats.max).toBe(1000);
      expect(stats.confidenceInterval).toBeDefined();
      expect(stats.percentiles).toBeDefined();
    });
    
    test('should handle empty data for statistics', () => {
      const report = analytics.generateReport();
      
      expect(report.statistics.message).toContain('No data available');
    });
  });
  
  describe('Performance Comparison', () => {
    test('should compare processes', () => {
      // Add data for multiple processes
      for (let i = 0; i < 10; i++) {
        analytics.recordDataPoint({
          processId: 'fast-process',
          slot: i,
          duration: 500,
          status: 'success'
        });
        
        analytics.recordDataPoint({
          processId: 'slow-process',
          slot: i,
          duration: 1500,
          status: 'success'
        });
      }
      
      const comparison = analytics.comparePerformance({
        processIds: ['fast-process', 'slow-process'],
        metrics: ['duration', 'successRate']
      });
      
      expect(comparison.comparisonType).toBe('process');
      expect(comparison.results.fast-process).toBeDefined();
      expect(comparison.results['slow-process']).toBeDefined();
      expect(comparison.results.insights).toBeDefined();
      expect(comparison.results.insights.length).toBeGreaterThan(0);
    });
    
    test('should compare time ranges', () => {
      const now = new Date();
      const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);
      const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
      
      // Add data with different timestamps
      for (let i = 0; i < 5; i++) {
        analytics.recordDataPoint({
          timestamp: twoHoursAgo.toISOString(),
          processId: 'test-process',
          slot: i,
          duration: 1000,
          status: 'success'
        });
        
        analytics.recordDataPoint({
          timestamp: hourAgo.toISOString(),
          processId: 'test-process',
          slot: i + 5,
          duration: 1200,
          status: 'success'
        });
      }
      
      const comparison = analytics.comparePerformance({
        timeRanges: [
          { start: twoHoursAgo.toISOString(), end: hourAgo.toISOString() },
          { start: hourAgo.toISOString(), end: now.toISOString() }
        ],
        metrics: ['duration', 'successRate']
      });
      
      expect(comparison.comparisonType).toBe('time');
      expect(comparison.results.range_1).toBeDefined();
      expect(comparison.results.range_2).toBeDefined();
    });
  });
  
  describe('Data Export', () => {
    test('should export data as JSON', () => {
      // Add test data
      analytics.recordDataPoint({
        processId: 'test-process-1',
        slot: 1,
        duration: 1000,
        status: 'success'
      });
      
      const exported = analytics.exportData('json');
      const parsed = JSON.parse(exported);
      
      expect(parsed.timestamp).toBeDefined();
      expect(parsed.version).toBe('1.0.0');
      expect(parsed.historicalData).toBeDefined();
      expect(parsed.historicalData.length).toBe(1);
    });
    
    test('should export data as CSV', () => {
      // Add test data
      analytics.recordDataPoint({
        processId: 'test-process-1',
        slot: 1,
        duration: 1000,
        status: 'success',
        environment: 'test'
      });
      
      const exported = analytics.exportData('csv');
      
      expect(exported).toContain('timestamp,processId,slot,duration,status,environment');
      expect(exported).toContain('test-process-1');
      expect(exported).toContain('success');
    });
    
    test('should handle unsupported export format', () => {
      expect(() => {
        analytics.exportData('xml');
      }).toThrow('Unsupported export format: xml');
    });
  });
  
  describe('Data Management', () => {
    test('should trim historical data to limit', () => {
      analytics.historicalDataLimit = 5;
      
      // Add more data than the limit
      for (let i = 0; i < 10; i++) {
        analytics.recordDataPoint({
          processId: 'test-process-1',
          slot: i,
          duration: 1000,
          status: 'success'
        });
      }
      
      expect(analytics.historicalData.length).toBe(5);
      expect(analytics.historicalData[0].slot).toBe(5); // Should keep latest data
    });
    
    test('should reset data correctly', () => {
      // Add test data
      analytics.recordDataPoint({
        processId: 'test-process-1',
        slot: 1,
        duration: 1000,
        status: 'success'
      });
      
      analytics.reset({ keepHistorical: false, keepProfiles: false, keepPredictions: false });
      
      expect(analytics.historicalData.length).toBe(0);
      expect(analytics.processProfiles.size).toBe(0);
      expect(analytics.predictions.size).toBe(0);
      expect(analytics.bottlenecks.size).toBe(0);
      expect(analytics.performanceTrends.size).toBe(0);
    });
    
    test('should save historical data periodically', () => {
      // Add data to trigger save
      for (let i = 0; i < 105; i++) { // Trigger save at 100 records
        analytics.recordDataPoint({
          processId: 'test-process-1',
          slot: i,
          duration: 1000,
          status: 'success'
        });
      }
      
      const dataFile = path.join(testDataDir, 'historical-data.json');
      expect(fs.existsSync(dataFile)).toBe(true);
      
      const savedData = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
      expect(savedData.length).toBeGreaterThan(0);
    });
  });
  
  describe('Status and Metrics', () => {
    test('should return status information', () => {
      // Add some data
      analytics.recordDataPoint({
        processId: 'test-process-1',
        slot: 1,
        duration: 1000,
        status: 'success'
      });
      
      const status = analytics.getStatus();
      
      expect(status.timestamp).toBeDefined();
      expect(status.dataPoints).toBe(1);
      expect(status.processes).toBe(1);
      expect(status.predictions).toBe(0);
      expect(status.bottlenecks).toBe(0);
      expect(status.isReady).toBe(true);
    });
    
    test('should track analysis metrics', () => {
      // Make some predictions
      for (let i = 0; i < 10; i++) {
        analytics.recordDataPoint({
          processId: 'test-process-1',
          slot: i,
          duration: 1000,
          status: 'success'
        });
      }
      
      analytics.predictETA('test-process-1', 5, 10);
      analytics.predictETA('test-process-1', 6, 10);
      
      expect(analytics.analysisMetrics.totalAnalyses).toBe(2);
    });
  });
  
  describe('Error Handling', () => {
    test('should handle invalid data gracefully', () => {
      expect(() => {
        analytics.recordDataPoint(null);
      }).not.toThrow();
      
      expect(() => {
        analytics.recordDataPoint({
          processId: null,
          slot: 'invalid',
          duration: 'not-a-number',
          status: null
        });
      }).not.toThrow();
    });
    
    test('should handle prediction with invalid parameters', () => {
      const prediction = analytics.predictETA(null, 'invalid', 'invalid');
      
      expect(prediction.success).toBe(false);
      expect(prediction.error).toBeDefined();
    });
    
    test('should handle report generation with no data', () => {
      const report = analytics.generateReport();
      
      expect(report.timestamp).toBeDefined();
      expect(report.summary.totalDataPoints).toBe(0);
      expect(report.statistics.message).toContain('No data available');
    });
  });
});