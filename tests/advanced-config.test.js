/**
 * Unit tests for Advanced Configuration
 */

const { AdvancedConfig } = require('../../src/config/advanced');
const fs = require('fs');
const path = require('path');

describe('AdvancedConfig', () => {
  let config;
  const testConfigDir = './test-config';
  const testConfigFile = 'test-advanced.json';
  
  beforeEach(() => {
    // Clean up test directory
    if (fs.existsSync(testConfigDir)) {
      fs.rmSync(testConfigDir, { recursive: true, force: true });
    }
    
    config = new AdvancedConfig({
      configDir: testConfigDir,
      configFile: testConfigFile,
      autoSave: true,
      validationEnabled: true
    });
  });
  
  afterEach(() => {
    if (config) {
      config.close();
    }
    
    // Clean up test directory
    if (fs.existsSync(testConfigDir)) {
      fs.rmSync(testConfigDir, { recursive: true, force: true });
    }
  });
  
  describe('Initialization', () => {
    test('should initialize with default configuration', () => {
      expect(config).toBeDefined();
      expect(config.configDir).toBe(testConfigDir);
      expect(config.configFile).toBe(testConfigFile);
      expect(config.autoSave).toBe(true);
      expect(config.validationEnabled).toBe(true);
    });
    
    test('should create default configuration sections', () => {
      const fullConfig = config.getConfig();
      
      expect(fullConfig.analytics).toBeDefined();
      expect(fullConfig.exports).toBeDefined();
      expect(fullConfig.performance).toBeDefined();
      expect(fullConfig.monitoring).toBeDefined();
      expect(fullConfig.retention).toBeDefined();
      expect(fullConfig.integration).toBeDefined();
    });
    
    test('should create configuration directory if it does not exist', () => {
      expect(fs.existsSync(testConfigDir)).toBe(true);
    });
    
    test('should save configuration file on initialization', () => {
      const configPath = path.join(testConfigDir, testConfigFile);
      expect(fs.existsSync(configPath)).toBe(true);
      
      const savedConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      expect(savedConfig.analytics.enabled).toBe(true);
      expect(savedConfig.exports.enabled).toBe(true);
    });
  });
  
  describe('Analytics Configuration', () => {
    test('should get analytics configuration', () => {
      const analyticsConfig = config.getAnalyticsConfig();
      
      expect(analyticsConfig.enabled).toBe(true);
      expect(analyticsConfig.dataDir).toBe('./analytics-data');
      expect(analyticsConfig.historicalDataLimit).toBe(10000);
      expect(analyticsConfig.confidenceLevel).toBe(0.95);
    });
    
    test('should set analytics configuration', () => {
      const newConfig = {
        enabled: false,
        historicalDataLimit: 5000,
        confidenceLevel: 0.9
      };
      
      config.setAnalyticsConfig(newConfig);
      
      const updatedConfig = config.getAnalyticsConfig();
      expect(updatedConfig.enabled).toBe(false);
      expect(updatedConfig.historicalDataLimit).toBe(5000);
      expect(updatedConfig.confidenceLevel).toBe(0.9);
    });
    
    test('should validate analytics configuration', () => {
      expect(() => {
        config.setAnalyticsConfig({ historicalDataLimit: 50 }); // Too low
      }).toThrow('historicalDataLimit must be between 100 and 100000');
      
      expect(() => {
        config.setAnalyticsConfig({ confidenceLevel: 0.7 }); // Too low
      }).toThrow('confidenceLevel must be between 0.8 and 0.99');
      
      expect(() => {
        config.setAnalyticsConfig({ trendAnalysisWindow: 5 }); // Too low
      }).toThrow('trendAnalysisWindow must be between 10 and 1000');
      
      expect(() => {
        config.setAnalyticsConfig({ predictionAccuracyThreshold: 0.4 }); // Too low
      }).toThrow('predictionAccuracyThreshold must be between 0.5 and 0.95');
      
      expect(() => {
        config.setAnalyticsConfig({ analysisInterval: 30000 }); // Too low
      }).toThrow('analysisInterval must be at least 60000ms');
      
      expect(() => {
        config.setAnalyticsConfig({ retentionDays: 0 }); // Too low
      }).toThrow('retentionDays must be between 1 and 365');
    });
    
    test('should disable validation when requested', () => {
      config.validationEnabled = false;
      
      // This should not throw
      expect(() => {
        config.setAnalyticsConfig({ historicalDataLimit: 50 });
      }).not.toThrow();
    });
  });
  
  describe('Exports Configuration', () => {
    test('should get exports configuration', () => {
      const exportsConfig = config.getExportsConfig();
      
      expect(exportsConfig.enabled).toBe(true);
      expect(exportsConfig.exportDir).toBe('./exports');
      expect(exportsConfig.defaultFormats).toEqual(['json', 'csv']);
      expect(exportsConfig.webhookEndpoints).toEqual([]);
    });
    
    test('should set exports configuration', () => {
      const newConfig = {
        enabled: false,
        exportDir: './custom-exports',
        defaultFormats: ['json', 'csv', 'prometheus'],
        webhookEndpoints: ['http://localhost:8080/webhook']
      };
      
      config.setExportsConfig(newConfig);
      
      const updatedConfig = config.getExportsConfig();
      expect(updatedConfig.enabled).toBe(false);
      expect(updatedConfig.exportDir).toBe('./custom-exports');
      expect(updatedConfig.defaultFormats).toEqual(['json', 'csv', 'prometheus']);
      expect(updatedConfig.webhookEndpoints).toHaveLength(1);
    });
    
    test('should validate exports configuration', () => {
      expect(() => {
        config.setExportsConfig({ webhookRetryAttempts: 0 }); // Too low
      }).toThrow('webhookRetryAttempts must be between 1 and 10');
      
      expect(() => {
        config.setExportsConfig({ webhookRetryDelay: 500 }); // Too low
      }).toThrow('webhookRetryDelay must be between 1000ms and 60000ms');
      
      expect(() => {
        config.setExportsConfig({ exportRetentionDays: 0 }); // Too low
      }).toThrow('exportRetentionDays must be between 1 and 365');
      
      expect(() => {
        config.setExportsConfig({ maxExportSize: 512 * 1024 }); // Too low
      }).toThrow('maxExportSize must be between 1MB and 1GB');
      
      expect(() => {
        config.setExportsConfig({ defaultFormats: 'not-an-array' }); // Not array
      }).toThrow('defaultFormats must be an array');
    });
  });
  
  describe('Performance Configuration', () => {
    test('should get performance configuration', () => {
      const performanceConfig = config.getPerformanceConfig();
      
      expect(performanceConfig.enabled).toBe(true);
      expect(performanceConfig.logDir).toBe('./logs');
      expect(performanceConfig.compressionThreshold).toBe(10 * 1024 * 1024);
      expect(performanceConfig.retentionDays).toBe(30);
    });
    
    test('should set performance configuration', () => {
      const newConfig = {
        enabled: false,
        compressionThreshold: 5 * 1024 * 1024,
        maxMemoryUsage: 256 * 1024 * 1024,
        bufferSize: 32 * 1024
      };
      
      config.setPerformanceConfig(newConfig);
      
      const updatedConfig = config.getPerformanceConfig();
      expect(updatedConfig.enabled).toBe(false);
      expect(updatedConfig.compressionThreshold).toBe(5 * 1024 * 1024);
      expect(updatedConfig.maxMemoryUsage).toBe(256 * 1024 * 1024);
      expect(updatedConfig.bufferSize).toBe(32 * 1024);
    });
    
    test('should validate performance configuration', () => {
      expect(() => {
        config.setPerformanceConfig({ compressionThreshold: 512 * 1024 }); // Too low
      }).toThrow('compressionThreshold must be between 1MB and 100MB');
      
      expect(() => {
        config.setPerformanceConfig({ retentionDays: 0 }); // Too low
      }).toThrow('retentionDays must be between 1 and 365');
      
      expect(() => {
        config.setPerformanceConfig({ maxMemoryUsage: 50 * 1024 * 1024 }); // Too low
      }).toThrow('maxMemoryUsage must be between 100MB and 2GB');
      
      expect(() => {
        config.setPerformanceConfig({ bufferSize: 2048 }); // Too low
      }).toThrow('bufferSize must be between 4KB and 1MB');
      
      expect(() => {
        config.setPerformanceConfig({ cleanupInterval: 30000 }); // Too low
      }).toThrow('cleanupInterval must be between 1 minute and 24 hours');
      
      expect(() => {
        config.setPerformanceConfig({ memoryCheckInterval: 5000 }); // Too low
      }).toThrow('memoryCheckInterval must be between 10 seconds and 5 minutes');
      
      expect(() => {
        config.setPerformanceConfig({ maxConcurrency: 0 }); // Too low
      }).toThrow('maxConcurrency must be between 1 and 16');
      
      expect(() => {
        config.setPerformanceConfig({ chunkSize: 50 }); // Too low
      }).toThrow('chunkSize must be between 100 and 10000');
    });
  });
  
  describe('Monitoring Configuration', () => {
    test('should get monitoring configuration', () => {
      const monitoringConfig = config.getMonitoringConfig();
      
      expect(monitoringConfig.enabled).toBe(true);
      expect(monitoringConfig.prometheus.enabled).toBe(false);
      expect(monitoringConfig.prometheus.port).toBe(9090);
      expect(monitoringConfig.datadog.enabled).toBe(false);
      expect(monitoringConfig.grafana.enabled).toBe(false);
    });
    
    test('should set monitoring configuration', () => {
      const newConfig = {
        enabled: false,
        prometheus: {
          enabled: true,
          port: 8080
        },
        webhooks: {
          enabled: true,
          endpoints: ['http://localhost:8080/webhook']
        }
      };
      
      config.setMonitoringConfig(newConfig);
      
      const updatedConfig = config.getMonitoringConfig();
      expect(updatedConfig.enabled).toBe(false);
      expect(updatedConfig.prometheus.enabled).toBe(true);
      expect(updatedConfig.prometheus.port).toBe(8080);
      expect(updatedConfig.webhooks.enabled).toBe(true);
    });
    
    test('should validate monitoring configuration', () => {
      expect(() => {
        config.setMonitoringConfig({ prometheus: { port: 100 } }); // Too low
      }).toThrow('prometheus.port must be between 1024 and 65535');
      
      expect(() => {
        config.setMonitoringConfig({ webhooks: { retryAttempts: 0 } }); // Too low
      }).toThrow('webhooks.retryAttempts must be between 1 and 10');
      
      expect(() => {
        config.setMonitoringConfig({ webhooks: { retryDelay: 500 } }); // Too low
      }).toThrow('webhooks.retryDelay must be between 1000ms and 60000ms');
    });
  });
  
  describe('Retention Configuration', () => {
    test('should get retention configuration', () => {
      const retentionConfig = config.getRetentionConfig();
      
      expect(retentionConfig.logRetentionDays).toBe(30);
      expect(retentionConfig.analyticsRetentionDays).toBe(90);
      expect(retentionConfig.exportRetentionDays).toBe(30);
      expect(retentionConfig.compressionEnabled).toBe(true);
    });
    
    test('should set retention configuration', () => {
      const newConfig = {
        logRetentionDays: 15,
        analyticsRetentionDays: 45,
        compressionEnabled: false
      };
      
      config.setRetentionConfig(newConfig);
      
      const updatedConfig = config.getRetentionConfig();
      expect(updatedConfig.logRetentionDays).toBe(15);
      expect(updatedConfig.analyticsRetentionDays).toBe(45);
      expect(updatedConfig.compressionEnabled).toBe(false);
    });
    
    test('should validate retention configuration', () => {
      expect(() => {
        config.setRetentionConfig({ logRetentionDays: 0 }); // Too low
      }).toThrow('logRetentionDays must be between 1 and 365');
      
      expect(() => {
        config.setRetentionConfig({ analyticsRetentionDays: 0 }); // Too low
      }).toThrow('analyticsRetentionDays must be between 1 and 730');
      
      expect(() => {
        config.setRetentionConfig({ exportRetentionDays: 0 }); // Too low
      }).toThrow('exportRetentionDays must be between 1 and 365');
    });
  });
  
  describe('Integration Configuration', () => {
    test('should get integration configuration', () => {
      const integrationConfig = config.getIntegrationConfig();
      
      expect(integrationConfig.externalMonitoring.enabled).toBe(false);
      expect(integrationConfig.notifications.enabled).toBe(true);
    });
    
    test('should set integration configuration', () => {
      const newConfig = {
        externalMonitoring: {
          enabled: true,
          exportInterval: 120000
        },
        notifications: {
          enabled: false,
          rateLimit: 2000
        }
      };
      
      config.setIntegrationConfig(newConfig);
      
      const updatedConfig = config.getIntegrationConfig();
      expect(updatedConfig.externalMonitoring.enabled).toBe(true);
      expect(updatedConfig.externalMonitoring.exportInterval).toBe(120000);
      expect(updatedConfig.notifications.enabled).toBe(false);
      expect(updatedConfig.notifications.rateLimit).toBe(2000);
    });
    
    test('should validate integration configuration', () => {
      expect(() => {
        config.setIntegrationConfig({ externalMonitoring: { exportInterval: 5000 } }); // Too low
      }).toThrow('externalMonitoring.exportInterval must be between 10 seconds and 1 hour');
      
      expect(() => {
        config.setIntegrationConfig({ notifications: { rateLimit: 50 } }); // Too low
      }).toThrow('notifications.rateLimit must be between 100ms and 10000ms');
    });
  });
  
  describe('Full Configuration Management', () => {
    test('should get full configuration', () => {
      const fullConfig = config.getConfig();
      
      expect(fullConfig.analytics).toBeDefined();
      expect(fullConfig.exports).toBeDefined();
      expect(fullConfig.performance).toBeDefined();
      expect(fullConfig.monitoring).toBeDefined();
      expect(fullConfig.retention).toBeDefined();
      expect(fullConfig.integration).toBeDefined();
    });
    
    test('should set full configuration', () => {
      const newConfig = {
        analytics: { enabled: false },
        exports: { enabled: false },
        performance: { enabled: false }
      };
      
      config.setConfig(newConfig);
      
      const updatedConfig = config.getConfig();
      expect(updatedConfig.analytics.enabled).toBe(false);
      expect(updatedConfig.exports.enabled).toBe(false);
      expect(updatedConfig.performance.enabled).toBe(false);
    });
    
    test('should validate full configuration', () => {
      const invalidConfig = {
        analytics: { historicalDataLimit: 50 }, // Invalid
        exports: { webhookRetryAttempts: 0 }, // Invalid
        performance: { compressionThreshold: 512 * 1024 } // Invalid
      };
      
      expect(() => {
        config.setConfig(invalidConfig);
      }).toThrow();
    });
    
    test('should merge configuration correctly', () => {
      const partialConfig = {
        analytics: { enabled: false },
        performance: { maxMemoryUsage: 1024 * 1024 * 1024 }
      };
      
      config.setConfig(partialConfig);
      
      const updatedConfig = config.getConfig();
      expect(updatedConfig.analytics.enabled).toBe(false);
      expect(updatedConfig.performance.maxMemoryUsage).toBe(1024 * 1024 * 1024);
      // Other sections should remain unchanged
      expect(updatedConfig.exports.enabled).toBe(true);
    });
  });
  
  describe('Configuration Reset', () => {
    test('should reset configuration to defaults', () => {
      // Modify some settings
      config.setAnalyticsConfig({ enabled: false });
      config.setExportsConfig({ enabled: false });
      config.setPerformanceConfig({ enabled: false });
      
      config.resetConfig({
        resetAnalytics: true,
        resetExports: true,
        resetPerformance: false,
        resetMonitoring: false,
        resetRetention: false,
        resetIntegration: false
      });
      
      expect(config.getAnalyticsConfig().enabled).toBe(true); // Reset to default
      expect(config.getExportsConfig().enabled).toBe(true); // Reset to default
      expect(config.getPerformanceConfig().enabled).toBe(false); // Not reset
    });
    
    test('should reset all configuration sections', () => {
      // Modify all settings
      config.setAnalyticsConfig({ enabled: false });
      config.setExportsConfig({ enabled: false });
      config.setPerformanceConfig({ enabled: false });
      config.setMonitoringConfig({ enabled: false });
      config.setRetentionConfig({ logRetentionDays: 10 });
      config.setIntegrationConfig({ externalMonitoring: { enabled: true } });
      
      config.resetConfig();
      
      expect(config.getAnalyticsConfig().enabled).toBe(true);
      expect(config.getExportsConfig().enabled).toBe(true);
      expect(config.getPerformanceConfig().enabled).toBe(true);
      expect(config.getMonitoringConfig().enabled).toBe(true);
      expect(config.getRetentionConfig().logRetentionDays).toBe(30);
      expect(config.getIntegrationConfig().externalMonitoring.enabled).toBe(false);
    });
  });
  
  describe('Configuration Import/Export', () => {
    test('should export configuration as JSON', () => {
      const exported = config.exportConfig('json');
      
      expect(typeof exported).toBe('string');
      
      const parsed = JSON.parse(exported);
      expect(parsed.analytics).toBeDefined();
      expect(parsed.exports).toBeDefined();
      expect(parsed.performance).toBeDefined();
    });
    
    test('should export configuration as YAML', () => {
      const exported = config.exportConfig('yaml');
      
      expect(typeof exported).toBe('string');
      expect(exported).toContain('analytics:');
      expect(exported).toContain('enabled: true');
      expect(exported).toContain('exports:');
    });
    
    test('should import configuration from JSON', () => {
      const newConfig = {
        analytics: { enabled: false, dataDir: './custom-analytics' },
        exports: { enabled: false, exportDir: './custom-exports' }
      };
      
      config.importConfig(JSON.stringify(newConfig), 'json');
      
      expect(config.getAnalyticsConfig().enabled).toBe(false);
      expect(config.getAnalyticsConfig().dataDir).toBe('./custom-analytics');
      expect(config.getExportsConfig().enabled).toBe(false);
      expect(config.getExportsConfig().exportDir).toBe('./custom-exports');
    });
    
    test('should throw error for unsupported export format', () => {
      expect(() => {
        config.exportConfig('xml');
      }).toThrow('Unsupported export format: xml');
    });
    
    test('should throw error for unsupported import format', () => {
      expect(() => {
        config.importConfig('invalid data', 'xml');
      }).toThrow('Unsupported import format: xml');
    });
    
    test('should throw error for YAML import without parser', () => {
      expect(() => {
        config.importConfig('analytics:\n  enabled: false', 'yaml');
      }).toThrow('YAML import requires a YAML parsing library');
    });
  });
  
  describe('Configuration Summary', () => {
    test('should return configuration summary', () => {
      const summary = config.getConfigSummary();
      
      expect(summary.timestamp).toBeDefined();
      expect(summary.analytics).toBeDefined();
      expect(summary.exports).toBeDefined();
      expect(summary.performance).toBeDefined();
      expect(summary.monitoring).toBeDefined();
      expect(summary.retention).toBeDefined();
      
      expect(summary.analytics.enabled).toBe(true);
      expect(summary.exports.formats).toEqual(['json', 'csv']);
      expect(summary.performance.compression).toBe(true);
      expect(summary.monitoring.prometheus).toBe(false);
    });
    
    test('should format bytes correctly in summary', () => {
      config.setPerformanceConfig({ maxMemoryUsage: 1024 * 1024 * 512 }); // 512MB
      
      const summary = config.getConfigSummary();
      expect(summary.performance.maxMemory).toBe('512 MB');
    });
  });
  
  describe('Status and Information', () => {
    test('should return configuration status', () => {
      const status = config.getStatus();
      
      expect(status.timestamp).toBeDefined();
      expect(status.configFile).toBe(testConfigFile);
      expect(status.configDir).toBe(testConfigDir);
      expect(status.autoSave).toBe(true);
      expect(status.validationEnabled).toBe(true);
      expect(status.sections).toBeDefined();
      expect(status.sections.analytics).toBe(true);
      expect(status.sections.exports).toBe(true);
      expect(status.sections.performance).toBe(true);
    });
  });
  
  describe('Auto-save Functionality', () => {
    test('should not save when auto-save is disabled', () => {
      const configNoAutoSave = new AdvancedConfig({
        configDir: testConfigDir,
        configFile: 'no-autosave.json',
        autoSave: false
      });
      
      const configPath = path.join(testConfigDir, 'no-autosave.json');
      const initialModTime = fs.existsSync(configPath) ? fs.statSync(configPath).mtime : null;
      
      configNoAutoSave.setAnalyticsConfig({ enabled: false });
      
      const finalModTime = fs.existsSync(configPath) ? fs.statSync(configPath).mtime : null;
      expect(initialModTime).toBe(finalModTime); // File should not have been modified
      
      configNoAutoSave.close();
    });
    
    test('should save when auto-save is enabled', () => {
      const configPath = path.join(testConfigDir, testConfigFile);
      const initialModTime = fs.statSync(configPath).mtime;
      
      // Wait a bit to ensure different timestamp
      setTimeout(() => {
        config.setAnalyticsConfig({ enabled: false });
        
        const finalModTime = fs.statSync(configPath).mtime;
        expect(finalModTime.getTime()).toBeGreaterThan(initialModTime.getTime());
      }, 100);
    });
  });
  
  describe('Error Handling', () => {
    test('should handle configuration file loading errors', () => {
      // Create invalid JSON file
      const configPath = path.join(testConfigDir, 'invalid.json');
      fs.writeFileSync(configPath, '{ invalid json }');
      
      expect(() => {
        new AdvancedConfig({
          configDir: testConfigDir,
          configFile: 'invalid.json'
        });
      }).toThrow();
    });
    
    test('should handle configuration saving errors', () => {
      // Make directory read-only
      fs.chmodSync(testConfigDir, 0o444);
      
      const configReadOnly = new AdvancedConfig({
        configDir: testConfigDir,
        configFile: 'readonly.json',
        autoSave: false
      });
      
      expect(() => {
        configReadOnly.setAnalyticsConfig({ enabled: false });
      }).toThrow();
      
      // Restore permissions
      fs.chmodSync(testConfigDir, 0o755);
      
      configReadOnly.close();
    });
    
    test('should handle invalid configuration updates', () => {
      expect(() => {
        config.setConfig('not-an-object');
      }).toThrow();
      
      expect(() => {
        config.setConfig(null);
      }).toThrow();
    });
  });
  
  describe('Configuration Loading', () => {
    test('should load existing configuration file', () => {
      // Create a custom config file
      const customConfig = {
        analytics: { enabled: false, dataDir: './custom-analytics' },
        exports: { enabled: false, exportDir: './custom-exports' }
      };
      
      const configPath = path.join(testConfigDir, 'custom.json');
      fs.mkdirSync(testConfigDir, { recursive: true });
      fs.writeFileSync(configPath, JSON.stringify(customConfig, null, 2));
      
      const loadedConfig = new AdvancedConfig({
        configDir: testConfigDir,
        configFile: 'custom.json'
      });
      
      expect(loadedConfig.getAnalyticsConfig().enabled).toBe(false);
      expect(loadedConfig.getAnalyticsConfig().dataDir).toBe('./custom-analytics');
      expect(loadedConfig.getExportsConfig().enabled).toBe(false);
      expect(loadedConfig.getExportsConfig().exportDir).toBe('./custom-exports');
      
      loadedConfig.close();
    });
    
    test('should merge with defaults when loading partial config', () => {
      const partialConfig = {
        analytics: { enabled: false }
      };
      
      const configPath = path.join(testConfigDir, 'partial.json');
      fs.mkdirSync(testConfigDir, { recursive: true });
      fs.writeFileSync(configPath, JSON.stringify(partialConfig, null, 2));
      
      const loadedConfig = new AdvancedConfig({
        configDir: testConfigDir,
        configFile: 'partial.json'
      });
      
      // Analytics should be loaded from file
      expect(loadedConfig.getAnalyticsConfig().enabled).toBe(false);
      
      // Other sections should use defaults
      expect(loadedConfig.getExportsConfig().enabled).toBe(true);
      expect(loadedConfig.getPerformanceConfig().enabled).toBe(true);
      
      loadedConfig.close();
    });
  });
  
  describe('Close and Cleanup', () => {
    test('should save configuration and close properly', () => {
      const configPath = path.join(testConfigDir, testConfigFile);
      const initialModTime = fs.statSync(configPath).mtime;
      
      // Make a change
      config.setAnalyticsConfig({ enabled: false });
      
      config.close();
      
      const finalModTime = fs.statSync(configPath).mtime;
      expect(finalModTime.getTime()).toBeGreaterThanOrEqual(initialModTime.getTime());
    });
  });
});