/**
 * Advanced Configuration for hydrate-tokens CLI Phase 4
 * Provides analytics configuration, export and integration settings,
 * performance tuning parameters, and retention/compression policies
 */

const fs = require('fs');
const path = require('path');
const { Logger } = require('../utils/logger');
const { HydrateTokensError, ConfigurationError } = require('../utils/errors');

/**
 * Advanced Configuration Manager
 * Manages Phase 4 advanced features configuration
 */
class AdvancedConfig {
  constructor(options = {}) {
    this.logger = options.logger || new Logger({ level: 'info' });
    this.configDir = options.configDir || './config';
    this.configFile = options.configFile || 'advanced.json';
    this.autoSave = options.autoSave !== false;
    this.validationEnabled = options.validationEnabled !== false;
    
    // Default configuration
    this.config = {
      analytics: {
        enabled: true,
        dataDir: './analytics-data',
        historicalDataLimit: 10000,
        confidenceLevel: 0.95,
        trendAnalysisWindow: 100,
        predictionAccuracyThreshold: 0.8,
        autoAnalyze: true,
        analysisInterval: 300000, // 5 minutes
        exportAnalytics: true,
        exportInterval: 3600000, // 1 hour
        retentionDays: 30
      },
      exports: {
        enabled: true,
        exportDir: './exports',
        defaultFormats: ['json', 'csv'],
        webhookEndpoints: [],
        webhookRetryAttempts: 3,
        webhookRetryDelay: 5000,
        exportRetentionDays: 30,
        compressExports: true,
        maxExportSize: 100 * 1024 * 1024, // 100MB
        includeMetadata: true
      },
      performance: {
        enabled: true,
        logDir: './logs',
        compressionThreshold: 10 * 1024 * 1024, // 10MB
        retentionDays: 30,
        maxMemoryUsage: 512 * 1024 * 1024, // 512MB
        bufferSize: 64 * 1024, // 64KB
        cleanupInterval: 3600000, // 1 hour
        memoryCheckInterval: 30000, // 30 seconds
        enableCompression: true,
        enableBuffering: true,
        maxConcurrency: 4,
        chunkSize: 1000
      },
      monitoring: {
        enabled: true,
        prometheus: {
          enabled: false,
          port: 9090,
          metricsPath: '/metrics'
        },
        datadog: {
          enabled: false,
          apiKey: '',
          appKey: '',
          site: 'datadoghq.com'
        },
        grafana: {
          enabled: false,
          endpoint: '',
          apiKey: ''
        },
        webhooks: {
          enabled: false,
          endpoints: [],
          events: ['critical', 'performance', 'error'],
          retryAttempts: 3,
          retryDelay: 5000
        }
      },
      retention: {
        logRetentionDays: 30,
        analyticsRetentionDays: 90,
        exportRetentionDays: 30,
        compressionEnabled: true,
        archiveEnabled: true,
        cleanupSchedule: '0 2 * * *', // Daily at 2 AM
        immediateCleanup: false
      },
      integration: {
        externalMonitoring: {
          enabled: false,
          systems: ['prometheus', 'grafana'],
          exportInterval: 60000, // 1 minute
          metricsFormat: 'prometheus'
        },
        notifications: {
          enabled: true,
          channels: ['webhook'],
          severityLevels: ['critical', 'high'],
          rateLimit: 1000 // 1 notification per second max
        }
      }
    };
    
    this.loadConfiguration();
  }
  
  /**
   * Load configuration from file
   * @private
   */
  loadConfiguration() {
    try {
      const configPath = path.join(this.configDir, this.configFile);
      
      if (fs.existsSync(configPath)) {
        const fileConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        this.config = this.mergeConfiguration(this.config, fileConfig);
        
        this.logger.debug('Advanced configuration loaded', { 
          configPath,
          analyticsEnabled: this.config.analytics.enabled,
          exportsEnabled: this.config.exports.enabled,
          performanceEnabled: this.config.performance.enabled
        });
      } else {
        this.logger.info('Advanced configuration file not found, using defaults', { configPath });
        this.saveConfiguration();
      }
      
    } catch (error) {
      this.logger.error('Failed to load advanced configuration', { error: error.message });
      throw new ConfigurationError('Failed to load advanced configuration', { error: error.message });
    }
  }
  
  /**
   * Save configuration to file
   * @private
   */
  saveConfiguration() {
    if (!this.autoSave) return;
    
    try {
      const configPath = path.join(this.configDir, this.configFile);
      
      if (!fs.existsSync(this.configDir)) {
        fs.mkdirSync(this.configDir, { recursive: true });
      }
      
      fs.writeFileSync(configPath, JSON.stringify(this.config, null, 2));
      
      this.logger.debug('Advanced configuration saved', { configPath });
      
    } catch (error) {
      this.logger.error('Failed to save advanced configuration', { error: error.message });
      throw new ConfigurationError('Failed to save advanced configuration', { error: error.message });
    }
  }
  
  /**
   * Merge configuration objects
   * @private
   * @param {Object} target - Target configuration
   * @param {Object} source - Source configuration
   * @returns {Object} Merged configuration
   */
  mergeConfiguration(target, source) {
    const merged = { ...target };
    
    for (const key in source) {
      if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
        merged[key] = this.mergeConfiguration(target[key] || {}, source[key]);
      } else {
        merged[key] = source[key];
      }
    }
    
    return merged;
  }
  
  /**
   * Get analytics configuration
   * @returns {Object} Analytics configuration
   */
  getAnalyticsConfig() {
    return { ...this.config.analytics };
  }
  
  /**
   * Set analytics configuration
   * @param {Object} config - Analytics configuration
   */
  setAnalyticsConfig(config) {
    this.config.analytics = { ...this.config.analytics, ...config };
    
    if (this.validationEnabled) {
      this.validateAnalyticsConfig(this.config.analytics);
    }
    
    this.saveConfiguration();
    
    this.logger.debug('Analytics configuration updated', { config });
  }
  
  /**
   * Validate analytics configuration
   * @private
   * @param {Object} config - Configuration to validate
   */
  validateAnalyticsConfig(config) {
    const errors = [];
    
    if (config.historicalDataLimit && (config.historicalDataLimit < 100 || config.historicalDataLimit > 100000)) {
      errors.push('historicalDataLimit must be between 100 and 100000');
    }
    
    if (config.confidenceLevel && (config.confidenceLevel < 0.8 || config.confidenceLevel > 0.99)) {
      errors.push('confidenceLevel must be between 0.8 and 0.99');
    }
    
    if (config.trendAnalysisWindow && (config.trendAnalysisWindow < 10 || config.trendAnalysisWindow > 1000)) {
      errors.push('trendAnalysisWindow must be between 10 and 1000');
    }
    
    if (config.predictionAccuracyThreshold && (config.predictionAccuracyThreshold < 0.5 || config.predictionAccuracyThreshold > 0.95)) {
      errors.push('predictionAccuracyThreshold must be between 0.5 and 0.95');
    }
    
    if (config.analysisInterval && config.analysisInterval < 60000) {
      errors.push('analysisInterval must be at least 60000ms (1 minute)');
    }
    
    if (config.exportInterval && config.exportInterval < 300000) {
      errors.push('exportInterval must be at least 300000ms (5 minutes)');
    }
    
    if (config.retentionDays && (config.retentionDays < 1 || config.retentionDays > 365)) {
      errors.push('retentionDays must be between 1 and 365');
    }
    
    if (errors.length > 0) {
      throw new ConfigurationError('Analytics configuration validation failed', { errors });
    }
  }
  
  /**
   * Get exports configuration
   * @returns {Object} Exports configuration
   */
  getExportsConfig() {
    return { ...this.config.exports };
  }
  
  /**
   * Set exports configuration
   * @param {Object} config - Exports configuration
   */
  setExportsConfig(config) {
    this.config.exports = { ...this.config.exports, ...config };
    
    if (this.validationEnabled) {
      this.validateExportsConfig(this.config.exports);
    }
    
    this.saveConfiguration();
    
    this.logger.debug('Exports configuration updated', { config });
  }
  
  /**
   * Validate exports configuration
   * @private
   * @param {Object} config - Configuration to validate
   */
  validateExportsConfig(config) {
    const errors = [];
    
    if (config.webhookRetryAttempts && (config.webhookRetryAttempts < 1 || config.webhookRetryAttempts > 10)) {
      errors.push('webhookRetryAttempts must be between 1 and 10');
    }
    
    if (config.webhookRetryDelay && (config.webhookRetryDelay < 1000 || config.webhookRetryDelay > 60000)) {
      errors.push('webhookRetryDelay must be between 1000ms and 60000ms');
    }
    
    if (config.exportRetentionDays && (config.exportRetentionDays < 1 || config.exportRetentionDays > 365)) {
      errors.push('exportRetentionDays must be between 1 and 365');
    }
    
    if (config.maxExportSize && (config.maxExportSize < 1024 * 1024 || config.maxExportSize > 1024 * 1024 * 1024)) {
      errors.push('maxExportSize must be between 1MB and 1GB');
    }
    
    if (config.defaultFormats && !Array.isArray(config.defaultFormats)) {
      errors.push('defaultFormats must be an array');
    }
    
    if (errors.length > 0) {
      throw new ConfigurationError('Exports configuration validation failed', { errors });
    }
  }
  
  /**
   * Get performance configuration
   * @returns {Object} Performance configuration
   */
  getPerformanceConfig() {
    return { ...this.config.performance };
  }
  
  /**
   * Set performance configuration
   * @param {Object} config - Performance configuration
   */
  setPerformanceConfig(config) {
    this.config.performance = { ...this.config.performance, ...config };
    
    if (this.validationEnabled) {
      this.validatePerformanceConfig(this.config.performance);
    }
    
    this.saveConfiguration();
    
    this.logger.debug('Performance configuration updated', { config });
  }
  
  /**
   * Validate performance configuration
   * @private
   * @param {Object} config - Configuration to validate
   */
  validatePerformanceConfig(config) {
    const errors = [];
    
    if (config.compressionThreshold && (config.compressionThreshold < 1024 * 1024 || config.compressionThreshold > 100 * 1024 * 1024)) {
      errors.push('compressionThreshold must be between 1MB and 100MB');
    }
    
    if (config.retentionDays && (config.retentionDays < 1 || config.retentionDays > 365)) {
      errors.push('retentionDays must be between 1 and 365');
    }
    
    if (config.maxMemoryUsage && (config.maxMemoryUsage < 100 * 1024 * 1024 || config.maxMemoryUsage > 2 * 1024 * 1024 * 1024)) {
      errors.push('maxMemoryUsage must be between 100MB and 2GB');
    }
    
    if (config.bufferSize && (config.bufferSize < 4096 || config.bufferSize > 1024 * 1024)) {
      errors.push('bufferSize must be between 4KB and 1MB');
    }
    
    if (config.cleanupInterval && (config.cleanupInterval < 60000 || config.cleanupInterval > 24 * 60 * 60 * 1000)) {
      errors.push('cleanupInterval must be between 1 minute and 24 hours');
    }
    
    if (config.memoryCheckInterval && (config.memoryCheckInterval < 10000 || config.memoryCheckInterval > 300000)) {
      errors.push('memoryCheckInterval must be between 10 seconds and 5 minutes');
    }
    
    if (config.maxConcurrency && (config.maxConcurrency < 1 || config.maxConcurrency > 16)) {
      errors.push('maxConcurrency must be between 1 and 16');
    }
    
    if (config.chunkSize && (config.chunkSize < 100 || config.chunkSize > 10000)) {
      errors.push('chunkSize must be between 100 and 10000');
    }
    
    if (errors.length > 0) {
      throw new ConfigurationError('Performance configuration validation failed', { errors });
    }
  }
  
  /**
   * Get monitoring configuration
   * @returns {Object} Monitoring configuration
   */
  getMonitoringConfig() {
    return { ...this.config.monitoring };
  }
  
  /**
   * Set monitoring configuration
   * @param {Object} config - Monitoring configuration
   */
  setMonitoringConfig(config) {
    this.config.monitoring = { ...this.config.monitoring, ...config };
    
    if (this.validationEnabled) {
      this.validateMonitoringConfig(this.config.monitoring);
    }
    
    this.saveConfiguration();
    
    this.logger.debug('Monitoring configuration updated', { config });
  }
  
  /**
   * Validate monitoring configuration
   * @private
   * @param {Object} config - Configuration to validate
   */
  validateMonitoringConfig(config) {
    const errors = [];
    
    if (config.prometheus?.port && (config.prometheus.port < 1024 || config.prometheus.port > 65535)) {
      errors.push('prometheus.port must be between 1024 and 65535');
    }
    
    if (config.webhooks?.retryAttempts && (config.webhooks.retryAttempts < 1 || config.webhooks.retryAttempts > 10)) {
      errors.push('webhooks.retryAttempts must be between 1 and 10');
    }
    
    if (config.webhooks?.retryDelay && (config.webhooks.retryDelay < 1000 || config.webhooks.retryDelay > 60000)) {
      errors.push('webhooks.retryDelay must be between 1000ms and 60000ms');
    }
    
    if (errors.length > 0) {
      throw new ConfigurationError('Monitoring configuration validation failed', { errors });
    }
  }
  
  /**
   * Get retention configuration
   * @returns {Object} Retention configuration
   */
  getRetentionConfig() {
    return { ...this.config.retention };
  }
  
  /**
   * Set retention configuration
   * @param {Object} config - Retention configuration
   */
  setRetentionConfig(config) {
    this.config.retention = { ...this.config.retention, ...config };
    
    if (this.validationEnabled) {
      this.validateRetentionConfig(this.config.retention);
    }
    
    this.saveConfiguration();
    
    this.logger.debug('Retention configuration updated', { config });
  }
  
  /**
   * Validate retention configuration
   * @private
   * @param {Object} config - Configuration to validate
   */
  validateRetentionConfig(config) {
    const errors = [];
    
    if (config.logRetentionDays && (config.logRetentionDays < 1 || config.logRetentionDays > 365)) {
      errors.push('logRetentionDays must be between 1 and 365');
    }
    
    if (config.analyticsRetentionDays && (config.analyticsRetentionDays < 1 || config.analyticsRetentionDays > 730)) {
      errors.push('analyticsRetentionDays must be between 1 and 730');
    }
    
    if (config.exportRetentionDays && (config.exportRetentionDays < 1 || config.exportRetentionDays > 365)) {
      errors.push('exportRetentionDays must be between 1 and 365');
    }
    
    if (errors.length > 0) {
      throw new ConfigurationError('Retention configuration validation failed', { errors });
    }
  }
  
  /**
   * Get integration configuration
   * @returns {Object} Integration configuration
   */
  getIntegrationConfig() {
    return { ...this.config.integration };
  }
  
  /**
   * Set integration configuration
   * @param {Object} config - Integration configuration
   */
  setIntegrationConfig(config) {
    this.config.integration = { ...this.config.integration, ...config };
    
    if (this.validationEnabled) {
      this.validateIntegrationConfig(this.config.integration);
    }
    
    this.saveConfiguration();
    
    this.logger.debug('Integration configuration updated', { config });
  }
  
  /**
   * Validate integration configuration
   * @private
   * @param {Object} config - Configuration to validate
   */
  validateIntegrationConfig(config) {
    const errors = [];
    
    if (config.externalMonitoring?.exportInterval && (config.externalMonitoring.exportInterval < 10000 || config.externalMonitoring.exportInterval > 3600000)) {
      errors.push('externalMonitoring.exportInterval must be between 10 seconds and 1 hour');
    }
    
    if (config.notifications?.rateLimit && (config.notifications.rateLimit < 100 || config.notifications.rateLimit > 10000)) {
      errors.push('notifications.rateLimit must be between 100ms and 10000ms');
    }
    
    if (errors.length > 0) {
      throw new ConfigurationError('Integration configuration validation failed', { errors });
    }
  }
  
  /**
   * Get full configuration
   * @returns {Object} Complete configuration
   */
  getConfig() {
    return { ...this.config };
  }
  
  /**
   * Set full configuration
   * @param {Object} config - Complete configuration
   */
  setConfig(config) {
    this.config = this.mergeConfiguration(this.config, config);
    
    if (this.validationEnabled) {
      this.validateFullConfig(this.config);
    }
    
    this.saveConfiguration();
    
    this.logger.debug('Full configuration updated');
  }
  
  /**
   * Validate full configuration
   * @private
   * @param {Object} config - Configuration to validate
   */
  validateFullConfig(config) {
    this.validateAnalyticsConfig(config.analytics);
    this.validateExportsConfig(config.exports);
    this.validatePerformanceConfig(config.performance);
    this.validateMonitoringConfig(config.monitoring);
    this.validateRetentionConfig(config.retention);
    this.validateIntegrationConfig(config.integration);
  }
  
  /**
   * Reset configuration to defaults
   * @param {Object} options - Reset options
   */
  resetConfig(options = {}) {
    const { 
      resetAnalytics = true,
      resetExports = true,
      resetPerformance = true,
      resetMonitoring = true,
      resetRetention = true,
      resetIntegration = true
    } = options;
    
    const defaultConfig = this.getDefaultConfig();
    
    if (resetAnalytics) this.config.analytics = { ...defaultConfig.analytics };
    if (resetExports) this.config.exports = { ...defaultConfig.exports };
    if (resetPerformance) this.config.performance = { ...defaultConfig.performance };
    if (resetMonitoring) this.config.monitoring = { ...defaultConfig.monitoring };
    if (resetRetention) this.config.retention = { ...defaultConfig.retention };
    if (resetIntegration) this.config.integration = { ...defaultConfig.integration };
    
    this.saveConfiguration();
    
    this.logger.info('Configuration reset to defaults', { options });
  }
  
  /**
   * Get default configuration
   * @private
   * @returns {Object} Default configuration
   */
  getDefaultConfig() {
    return {
      analytics: {
        enabled: true,
        dataDir: './analytics-data',
        historicalDataLimit: 10000,
        confidenceLevel: 0.95,
        trendAnalysisWindow: 100,
        predictionAccuracyThreshold: 0.8,
        autoAnalyze: true,
        analysisInterval: 300000,
        exportAnalytics: true,
        exportInterval: 3600000,
        retentionDays: 30
      },
      exports: {
        enabled: true,
        exportDir: './exports',
        defaultFormats: ['json', 'csv'],
        webhookEndpoints: [],
        webhookRetryAttempts: 3,
        webhookRetryDelay: 5000,
        exportRetentionDays: 30,
        compressExports: true,
        maxExportSize: 100 * 1024 * 1024,
        includeMetadata: true
      },
      performance: {
        enabled: true,
        logDir: './logs',
        compressionThreshold: 10 * 1024 * 1024,
        retentionDays: 30,
        maxMemoryUsage: 512 * 1024 * 1024,
        bufferSize: 64 * 1024,
        cleanupInterval: 3600000,
        memoryCheckInterval: 30000,
        enableCompression: true,
        enableBuffering: true,
        maxConcurrency: 4,
        chunkSize: 1000
      },
      monitoring: {
        enabled: true,
        prometheus: {
          enabled: false,
          port: 9090,
          metricsPath: '/metrics'
        },
        datadog: {
          enabled: false,
          apiKey: '',
          appKey: '',
          site: 'datadoghq.com'
        },
        grafana: {
          enabled: false,
          endpoint: '',
          apiKey: ''
        },
        webhooks: {
          enabled: false,
          endpoints: [],
          events: ['critical', 'performance', 'error'],
          retryAttempts: 3,
          retryDelay: 5000
        }
      },
      retention: {
        logRetentionDays: 30,
        analyticsRetentionDays: 90,
        exportRetentionDays: 30,
        compressionEnabled: true,
        archiveEnabled: true,
        cleanupSchedule: '0 2 * * *',
        immediateCleanup: false
      },
      integration: {
        externalMonitoring: {
          enabled: false,
          systems: ['prometheus', 'grafana'],
          exportInterval: 60000,
          metricsFormat: 'prometheus'
        },
        notifications: {
          enabled: true,
          channels: ['webhook'],
          severityLevels: ['critical', 'high'],
          rateLimit: 1000
        }
      }
    };
  }
  
  /**
   * Get configuration summary
   * @returns {Object} Configuration summary
   */
  getConfigSummary() {
    return {
      timestamp: new Date().toISOString(),
      analytics: {
        enabled: this.config.analytics.enabled,
        dataPoints: this.config.analytics.historicalDataLimit,
        retention: this.config.analytics.retentionDays
      },
      exports: {
        enabled: this.config.exports.enabled,
        formats: this.config.exports.defaultFormats,
        webhookEndpoints: this.config.exports.webhookEndpoints.length
      },
      performance: {
        enabled: this.config.performance.enabled,
        compression: this.config.performance.enableCompression,
        buffering: this.config.performance.enableBuffering,
        maxMemory: this.formatBytes(this.config.performance.maxMemoryUsage)
      },
      monitoring: {
        enabled: this.config.monitoring.enabled,
        prometheus: this.config.monitoring.prometheus.enabled,
        datadog: this.config.monitoring.datadog.enabled,
        grafana: this.config.monitoring.grafana.enabled
      },
      retention: {
        logs: this.config.retention.logRetentionDays,
        analytics: this.config.retention.analyticsRetentionDays,
        exports: this.config.retention.exportRetentionDays
      }
    };
  }
  
  /**
   * Format bytes to human readable format
   * @private
   * @param {number} bytes - Bytes to format
   * @returns {string} Formatted string
   */
  formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
  
  /**
   * Export configuration
   * @param {string} format - Export format (json, yaml)
   * @returns {string} Configuration string
   */
  exportConfig(format = 'json') {
    if (format === 'json') {
      return JSON.stringify(this.config, null, 2);
    } else if (format === 'yaml') {
      // Simple YAML conversion (for more complex YAML, use a YAML library)
      const yaml = this.convertToYAML(this.config);
      return yaml;
    } else {
      throw new Error(`Unsupported export format: ${format}`);
    }
  }
  
  /**
   * Convert configuration to YAML format
   * @private
   * @param {Object} config - Configuration object
   * @param {number} indent - Indentation level
   * @returns {string} YAML string
   */
  convertToYAML(config, indent = 0) {
    const spaces = '  '.repeat(indent);
    let yaml = '';
    
    for (const [key, value] of Object.entries(config)) {
      if (value === null || value === undefined) {
        yaml += `${spaces}${key}: null\n`;
      } else if (typeof value === 'object' && !Array.isArray(value)) {
        yaml += `${spaces}${key}:\n`;
        yaml += this.convertToYAML(value, indent + 1);
      } else if (Array.isArray(value)) {
        yaml += `${spaces}${key}:\n`;
        for (const item of value) {
          yaml += `${spaces}  - ${item}\n`;
        }
      } else {
        yaml += `${spaces}${key}: ${value}\n`;
      }
    }
    
    return yaml;
  }
  
  /**
   * Import configuration
   * @param {string} configString - Configuration string
   * @param {string} format - Import format (json, yaml)
   */
  importConfig(configString, format = 'json') {
    let config;
    
    if (format === 'json') {
      config = JSON.parse(configString);
    } else if (format === 'yaml') {
      throw new Error('YAML import requires a YAML parsing library');
    } else {
      throw new Error(`Unsupported import format: ${format}`);
    }
    
    if (this.validationEnabled) {
      this.validateFullConfig(config);
    }
    
    this.config = this.mergeConfiguration(this.config, config);
    this.saveConfiguration();
    
    this.logger.info('Configuration imported successfully', { format });
  }
  
  /**
   * Get advanced configuration status
   * @returns {Object} Configuration status
   */
  getStatus() {
    return {
      timestamp: new Date().toISOString(),
      configFile: this.configFile,
      configDir: this.configDir,
      autoSave: this.autoSave,
      validationEnabled: this.validationEnabled,
      sections: {
        analytics: this.config.analytics.enabled,
        exports: this.config.exports.enabled,
        performance: this.config.performance.enabled,
        monitoring: this.config.monitoring.enabled,
        retention: this.config.retention.compressionEnabled || this.config.retention.archiveEnabled,
        integration: this.config.integration.externalMonitoring.enabled || this.config.integration.notifications.enabled
      }
    };
  }
  
  /**
   * Close configuration manager
   */
  close() {
    this.saveConfiguration();
    this.logger.debug('Advanced configuration manager closed');
  }
}

module.exports = { AdvancedConfig };