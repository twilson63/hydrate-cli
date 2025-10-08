/**
 * Unit tests for Export Manager
 */

const { ExportManager } = require('../../src/utils/exporters');
const fs = require('fs');
const path = require('path');

describe('ExportManager', () => {
  let exporter;
  const testExportDir = './test-exports';
  
  beforeEach(() => {
    // Clean up test directory
    if (fs.existsSync(testExportDir)) {
      fs.rmSync(testExportDir, { recursive: true, force: true });
    }
    
    exporter = new ExportManager({
      exportDir: testExportDir,
      webhookEndpoints: ['http://localhost:8080/webhook'],
      webhookRetryAttempts: 2,
      webhookRetryDelay: 1000
    });
  });
  
  afterEach(() => {
    if (exporter) {
      exporter.close();
    }
    
    // Clean up test directory
    if (fs.existsSync(testExportDir)) {
      fs.rmSync(testExportDir, { recursive: true, force: true });
    }
  });
  
  describe('Initialization', () => {
    test('should initialize with default options', () => {
      expect(exporter).toBeDefined();
      expect(exporter.exportDir).toBe(testExportDir);
      expect(exporter.webhookEndpoints).toHaveLength(1);
      expect(exporter.webhookRetryAttempts).toBe(2);
    });
    
    test('should create export directory if it does not exist', () => {
      expect(fs.existsSync(testExportDir)).toBe(true);
    });
    
    test('should setup Prometheus metrics correctly', () => {
      expect(exporter.prometheusMetrics.size).toBeGreaterThan(0);
      expect(exporter.prometheusMetrics.has('hydrate_slots_total')).toBe(true);
      expect(exporter.prometheusMetrics.has('hydrate_slot_duration_seconds')).toBe(true);
    });
  });
  
  describe('JSON Export', () => {
    test('should export data as JSON', async () => {
      const testData = [
        {
          timestamp: '2023-01-01T00:00:00Z',
          processId: 'test-process-1',
          slot: 1,
          duration: 1000,
          status: 'success'
        },
        {
          timestamp: '2023-01-01T00:01:00Z',
          processId: 'test-process-2',
          slot: 2,
          duration: 2000,
          status: 'failed'
        }
      ];
      
      const result = await exporter.export(testData, 'json', {
        filename: 'test-export.json',
        fields: ['timestamp', 'processId', 'slot', 'duration', 'status']
      });
      
      expect(result.success).toBe(true);
      expect(result.format).toBe('json');
      expect(result.filePath).toContain('test-export.json');
      expect(fs.existsSync(result.filePath)).toBe(true);
      
      const exportedContent = JSON.parse(fs.readFileSync(result.filePath, 'utf8'));
      expect(exportedContent.data).toHaveLength(2);
      expect(exportedContent.exportInfo.recordCount).toBe(2);
    });
    
    test('should apply field filtering for JSON export', async () => {
      const testData = [
        {
          timestamp: '2023-01-01T00:00:00Z',
          processId: 'test-process-1',
          slot: 1,
          duration: 1000,
          status: 'success',
          metadata: { extra: 'data' }
        }
      ];
      
      const result = await exporter.export(testData, 'json', {
        filename: 'filtered-export.json',
        fields: ['processId', 'duration']
      });
      
      const exportedContent = JSON.parse(fs.readFileSync(result.filePath, 'utf8'));
      expect(exportedContent.data[0]).toHaveProperty('processId');
      expect(exportedContent.data[0]).toHaveProperty('duration');
      expect(exportedContent.data[0]).not.toHaveProperty('timestamp');
      expect(exportedContent.data[0]).not.toHaveProperty('metadata');
    });
    
    test('should apply filters for JSON export', async () => {
      const testData = [
        {
          processId: 'test-process-1',
          duration: 1000,
          status: 'success'
        },
        {
          processId: 'test-process-2',
          duration: 2000,
          status: 'failed'
        }
      ];
      
      const result = await exporter.export(testData, 'json', {
        filename: 'filtered-export.json',
        filters: { status: 'success' }
      });
      
      const exportedContent = JSON.parse(fs.readFileSync(result.filePath, 'utf8'));
      expect(exportedContent.data).toHaveLength(1);
      expect(exportedContent.data[0].status).toBe('success');
    });
  });
  
  describe('CSV Export', () => {
    test('should export data as CSV', async () => {
      const testData = [
        {
          timestamp: '2023-01-01T00:00:00Z',
          processId: 'test-process-1',
          slot: 1,
          duration: 1000,
          status: 'success'
        }
      ];
      
      const result = await exporter.export(testData, 'csv', {
        filename: 'test-export.csv',
        fields: ['timestamp', 'processId', 'slot', 'duration', 'status']
      });
      
      expect(result.success).toBe(true);
      expect(result.format).toBe('csv');
      expect(fs.existsSync(result.filePath)).toBe(true);
      
      const exportedContent = fs.readFileSync(result.filePath, 'utf8');
      expect(exportedContent).toContain('timestamp,processId,slot,duration,status');
      expect(exportedContent).toContain('test-process-1');
      expect(exportedContent).toContain('success');
    });
    
    test('should handle CSV escaping correctly', async () => {
      const testData = [
        {
          processId: 'test-process-1',
          message: 'Test with "quotes" and commas, here',
          status: 'success'
        }
      ];
      
      const result = await exporter.export(testData, 'csv', {
        filename: 'escaped-export.csv',
        fields: ['processId', 'message', 'status']
      });
      
      const exportedContent = fs.readFileSync(result.filePath, 'utf8');
      expect(exportedContent).toContain('"Test with ""quotes"" and commas, here"');
    });
    
    test('should handle null and undefined values in CSV', async () => {
      const testData = [
        {
          processId: 'test-process-1',
          message: null,
          status: undefined,
          count: 0
        }
      ];
      
      const result = await exporter.export(testData, 'csv', {
        filename: 'null-export.csv',
        fields: ['processId', 'message', 'status', 'count']
      });
      
      const exportedContent = fs.readFileSync(result.filePath, 'utf8');
      expect(exportedContent).toContain('""'); // Empty string for null
      expect(exportedContent).toContain('"0"'); // Number as string
    });
  });
  
  describe('Prometheus Export', () => {
    test('should export data in Prometheus format', async () => {
      const testData = [
        {
          event: 'slot_complete',
          processId: 'test-process-1',
          slot: 1,
          duration: 1000,
          status: 'success',
          environment: 'production'
        },
        {
          event: 'slot_error',
          processId: 'test-process-2',
          slot: 2,
          errorType: 'NetworkError',
          environment: 'staging'
        }
      ];
      
      const result = await exporter.export(testData, 'prometheus', {
        filename: 'metrics.txt',
        saveToFile: false
      });
      
      expect(result.success).toBe(true);
      expect(result.format).toBe('prometheus');
      expect(result.data).toContain('# HELP hydrate_slots_total');
      expect(result.data).toContain('# TYPE hydrate_slots_total counter');
      expect(result.data).toContain('hydrate_slots_total');
    });
    
    test('should generate histogram for duration metrics', async () => {
      const testData = [
        {
          event: 'slot_complete',
          processId: 'test-process-1',
          slot: 1,
          duration: 500,
          status: 'success'
        },
        {
          event: 'slot_complete',
          processId: 'test-process-1',
          slot: 2,
          duration: 1500,
          status: 'success'
        },
        {
          event: 'slot_complete',
          processId: 'test-process-1',
          slot: 3,
          duration: 3000,
          status: 'success'
        }
      ];
      
      const result = await exporter.export(testData, 'prometheus', {
        saveToFile: false
      });
      
      expect(result.data).toContain('hydrate_slot_duration_seconds_bucket');
      expect(result.data).toContain('le="0.1"');
      expect(result.data).toContain('le="+Inf"');
      expect(result.data).toContain('hydrate_slot_duration_seconds_sum');
      expect(result.data).toContain('hydrate_slot_duration_seconds_count');
    });
  });
  
  describe('DataDog Export', () => {
    test('should export data in DataDog format', async () => {
      const testData = [
        {
          event: 'slot_complete',
          processId: 'test-process-1',
          slot: 1,
          duration: 1000,
          status: 'success'
        }
      ];
      
      const result = await exporter.export(testData, 'datadog', {
        saveToFile: false
      });
      
      expect(result.success).toBe(true);
      expect(result.format).toBe('datadog');
      
      const parsed = JSON.parse(result.data);
      expect(Array.isArray(parsed)).toBe(true);
      expect(parsed[0]).toHaveProperty('metric');
      expect(parsed[0]).toHaveProperty('points');
      expect(parsed[0]).toHaveProperty('tags');
    });
  });
  
  describe('Grafana Export', () => {
    test('should export data as Grafana dashboard', async () => {
      const testData = [
        {
          event: 'slot_complete',
          processId: 'test-process-1',
          slot: 1,
          duration: 1000,
          status: 'success'
        }
      ];
      
      const result = await exporter.export(testData, 'grafana', {
        saveToFile: false
      });
      
      expect(result.success).toBe(true);
      expect(result.format).toBe('grafana');
      
      const dashboard = JSON.parse(result.data);
      expect(dashboard.dashboard).toBeDefined();
      expect(dashboard.dashboard.title).toBe('Hydrate Tokens Analytics');
      expect(Array.isArray(dashboard.dashboard.panels)).toBe(true);
      expect(dashboard.dashboard.panels.length).toBeGreaterThan(0);
    });
  });
  
  describe('Compression', () => {
    test('should compress exported data when requested', async () => {
      const testData = [
        {
          processId: 'test-process-1',
          slot: 1,
          duration: 1000,
          status: 'success'
        }
      ];
      
      const result = await exporter.export(testData, 'json', {
        filename: 'compressed-export.json',
        compress: true
      });
      
      expect(result.success).toBe(true);
      expect(result.filePath).toContain('.gz');
      expect(fs.existsSync(result.filePath)).toBe(true);
      expect(result.compressionRatio).toBeLessThan(1);
    });
  });
  
  describe('Export History', () => {
    test('should track export history', async () => {
      const testData = [{ processId: 'test-1', slot: 1, duration: 1000, status: 'success' }];
      
      await exporter.export(testData, 'json', { filename: 'test1.json' });
      await exporter.export(testData, 'csv', { filename: 'test2.csv' });
      
      const history = exporter.getExportHistory();
      expect(history).toHaveLength(2);
      expect(history[0].format).toBe('json');
      expect(history[1].format).toBe('csv');
    });
    
    test('should filter export history by format', async () => {
      const testData = [{ processId: 'test-1', slot: 1, duration: 1000, status: 'success' }];
      
      await exporter.export(testData, 'json', { filename: 'test1.json' });
      await exporter.export(testData, 'csv', { filename: 'test2.csv' });
      
      const jsonHistory = exporter.getExportHistory({ format: 'json' });
      expect(jsonHistory).toHaveLength(1);
      expect(jsonHistory[0].format).toBe('json');
    });
    
    test('should limit export history', async () => {
      const testData = [{ processId: 'test-1', slot: 1, duration: 1000, status: 'success' }];
      
      for (let i = 0; i < 10; i++) {
        await exporter.export(testData, 'json', { filename: `test${i}.json` });
      }
      
      const limitedHistory = exporter.getExportHistory({ limit: 3 });
      expect(limitedHistory).toHaveLength(3);
    });
  });
  
  describe('Webhook Notifications', () => {
    test('should handle webhook with no endpoints configured', async () => {
      const exporterNoWebhooks = new ExportManager({
        exportDir: testExportDir,
        webhookEndpoints: []
      });
      
      const result = await exporterNoWebhooks.sendWebhook({
        type: 'test',
        message: 'Test event'
      });
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('No webhook endpoints configured');
      
      exporterNoWebhooks.close();
    });
    
    test('should track webhook statistics', async () => {
      // Mock successful webhook (would need actual HTTP mocking in real tests)
      const stats = exporter.getWebhookStats();
      
      expect(stats).toHaveProperty('totalSent');
      expect(stats).toHaveProperty('successful');
      expect(stats).toHaveProperty('failed');
      expect(stats).toHaveProperty('successRate');
    });
  });
  
  describe('Critical Event Notifications', () => {
    test('should prepare critical event notification', async () => {
      const event = {
        title: 'Critical Test Event',
        message: 'This is a critical test event',
        context: { test: true }
      };
      
      // This would normally send HTTP requests, but we're testing the preparation
      const result = await exporter.notifyCriticalEvent(event);
      
      expect(result.results).toBeDefined();
      expect(result.stats).toBeDefined();
    });
    
    test('should prepare performance alert', async () => {
      const alert = {
        title: 'Performance Alert',
        message: 'Performance threshold exceeded',
        severity: 'warning'
      };
      
      const result = await exporter.sendPerformanceAlert(alert);
      
      expect(result.results).toBeDefined();
      expect(result.stats).toBeDefined();
    });
  });
  
  describe('File Cleanup', () => {
    test('should cleanup old export files', async () => {
      // Create old file
      const oldFilePath = path.join(testExportDir, 'old-export.json');
      fs.writeFileSync(oldFilePath, '{"test": "data"}');
      
      // Set file modification time to old date
      const oldDate = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000); // 40 days ago
      fs.utimesSync(oldFilePath, oldDate, oldDate);
      
      // Trigger cleanup
      await exporter.cleanupOldExports();
      
      expect(fs.existsSync(oldFilePath)).toBe(false);
    });
    
    test('should not cleanup recent files', async () => {
      // Create recent file
      const recentFilePath = path.join(testExportDir, 'recent-export.json');
      fs.writeFileSync(recentFilePath, '{"test": "data"}');
      
      // Trigger cleanup
      await exporter.cleanupOldExports();
      
      expect(fs.existsSync(recentFilePath)).toBe(true);
    });
  });
  
  describe('Utility Functions', () => {
    test('should format CSV fields correctly', () => {
      expect(exporter.formatCSVField('simple text')).toBe('simple text');
      expect(exporter.formatCSVField('text with "quotes"')).toBe('text with ""quotes""');
      expect(exporter.formatCSVField(123)).toBe('123');
      expect(exporter.formatCSVField(null)).toBe('');
      expect(exporter.formatCSVField(undefined)).toBe('');
      expect(exporter.formatCSVField({ key: 'value' })).toBe('{"key":"value"}');
    });
    
    test('should format Prometheus labels correctly', () => {
      const labels = exporter.formatPrometheusLabels('process-1,success,production');
      expect(labels).toBe('{process_id="process-1",status="success",environment="production"}');
    });
    
    test('should format DataDog tags correctly', () => {
      const tags = exporter.formatDataDogTags('process-1,success,production');
      expect(tags).toEqual(['process_id:process-1', 'status:success', 'environment:production']);
    });
  });
  
  describe('Error Handling', () => {
    test('should handle unsupported export format', async () => {
      const testData = [{ test: 'data' }];
      
      await expect(
        exporter.export(testData, 'unsupported-format')
      ).rejects.toThrow('Unsupported export format: unsupported-format');
    });
    
    test('should handle file write errors gracefully', async () => {
      // Make directory read-only to simulate write error
      if (fs.existsSync(testExportDir)) {
        fs.chmodSync(testExportDir, 0o444);
      }
      
      const testData = [{ test: 'data' }];
      
      await expect(
        exporter.export(testData, 'json', { filename: 'test.json' })
      ).rejects.toThrow();
      
      // Restore permissions
      if (fs.existsSync(testExportDir)) {
        fs.chmodSync(testExportDir, 0o755);
      }
    });
  });
  
  describe('Status and Information', () => {
    test('should return status information', () => {
      const status = exporter.getStatus();
      
      expect(status.timestamp).toBeDefined();
      expect(status.exportDir).toBe(testExportDir);
      expect(status.webhookEndpoints).toBe(1);
      expect(status.exportHistory).toBe(0);
      expect(status.supportedFormats).toContain('json');
      expect(status.supportedFormats).toContain('csv');
      expect(status.supportedFormats).toContain('prometheus');
    });
    
    test('should return supported formats', () => {
      const formats = exporter.getSupportedFormats();
      
      expect(formats).toContain('json');
      expect(formats).toContain('csv');
      expect(formats).toContain('prometheus');
      expect(formats).toContain('datadog');
      expect(formats).toContain('grafana');
    });
  });
});