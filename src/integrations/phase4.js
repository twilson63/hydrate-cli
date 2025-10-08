/**
 * Phase 4 Integration Module for hydrate-tokens CLI
 * Integrates analytics, export, optimization, and advanced configuration features
 * with the existing system components
 */

const { AnalyticsEngine } = require('../utils/analytics');
const { ExportManager } = require('../utils/exporters');
const { PerformanceOptimizer } = require('../utils/optimizer');
const { AdvancedConfig } = require('../config/advanced');
const { Logger } = require('../utils/logger');
const { EventEmitter } = require('events');

/**
 * Phase 4 Integration Manager
 * Coordinates all Phase 4 advanced features
 * @extends EventEmitter
 */
class Phase4Integration extends EventEmitter {
  constructor(options = {}) {
    super();
    
    this.logger = options.logger || new Logger({ level: 'info' });
    this.enabled = options.enabled !== false;
    this.autoStart = options.autoStart !== false;
    
    // Component instances
    this.config = null;
    this.analytics = null;
    this.exporter = null;
    this.optimizer = null;
    
    // Integration state
    this.isInitialized = false;
    this.isRunning = false;
    this.integrationMetrics = {
      analyticsEvents: 0,
      exportOperations: 0,
      optimizationRuns: 0,
      errors: 0,
      lastActivity: null
    };
    
    // Auto-start timers
    this.analyticsTimer = null;
    this.exportTimer = null;
    this.optimizationTimer = null;
    
    this.initializeComponents();
  }
  
  /**
   * Initialize Phase 4 components
   * @private
   */
  async initializeComponents() {
    if (!this.enabled) {
      this.logger.info('Phase 4 integration disabled');
      return;
    }
    
    try {
      this.logger.info('Initializing Phase 4 integration...');
      
      // Initialize configuration manager
      this.config = new AdvancedConfig({
        logger: this.logger.child({ component: 'config' })
      });
      
      // Initialize analytics engine
      const analyticsConfig = this.config.getAnalyticsConfig();
      if (analyticsConfig.enabled) {
        this.analytics = new AnalyticsEngine({
          logger: this.logger.child({ component: 'analytics' }),
          dataDir: analyticsConfig.dataDir,
          historicalDataLimit: analyticsConfig.historicalDataLimit,
          confidenceLevel: analyticsConfig.confidenceLevel,
          trendAnalysisWindow: analyticsConfig.trendAnalysisWindow,
          predictionAccuracyThreshold: analyticsConfig.predictionAccuracyThreshold
        });
      }
      
      // Initialize export manager
      const exportsConfig = this.config.getExportsConfig();
      if (exportsConfig.enabled) {
        this.exporter = new ExportManager({
          logger: this.logger.child({ component: 'exporter' }),
          exportDir: exportsConfig.exportDir,
          webhookEndpoints: exportsConfig.webhookEndpoints,
          webhookRetryAttempts: exportsConfig.webhookRetryAttempts,
          webhookRetryDelay: exportsConfig.webhookRetryDelay,
          exportRetentionDays: exportsConfig.exportRetentionDays
        });
      }
      
      // Initialize performance optimizer
      const performanceConfig = this.config.getPerformanceConfig();
      if (performanceConfig.enabled) {
        this.optimizer = new PerformanceOptimizer({
          logger: this.logger.child({ component: 'optimizer' }),
          logDir: performanceConfig.logDir,
          compressionThreshold: performanceConfig.compressionThreshold,
          retentionDays: performanceConfig.retentionDays,
          maxMemoryUsage: performanceConfig.maxMemoryUsage,
          bufferSize: performanceConfig.bufferSize,
          cleanupInterval: performanceConfig.cleanupInterval
        });
      }
      
      this.isInitialized = true;
      
      this.logger.info('Phase 4 components initialized successfully', {
        analytics: !!this.analytics,
        exporter: !!this.exporter,
        optimizer: !!this.optimizer
      });
      
      // Setup event listeners
      this.setupEventListeners();
      
      // Auto-start if enabled
      if (this.autoStart) {
        await this.start();
      }
      
    } catch (error) {
      this.logger.error('Phase 4 initialization failed', { error: error.message });
      this.integrationMetrics.errors++;
      throw error;
    }
  }
  
  /**
   * Setup event listeners for component integration
   * @private
   */
  setupEventListeners() {
    // Analytics events
    if (this.analytics) {
      this.analytics.on('dataRecorded', (dataPoint) => {
        this.integrationMetrics.analyticsEvents++;
        this.integrationMetrics.lastActivity = new Date().toISOString();
        
        // Auto-export analytics data if enabled
        const analyticsConfig = this.config.getAnalyticsConfig();
        if (analyticsConfig.exportAnalytics && this.exporter) {
          this.handleAnalyticsExport(dataPoint);
        }
      });
      
      this.analytics.on('bottleneckDetected', (bottleneck) => {
        this.handleBottleneckDetection(bottleneck);
      });
      
      this.analytics.on('predictionValidated', (prediction) => {
        this.handlePredictionValidation(prediction);
      });
    }
    
    // Export events
    if (this.exporter) {
      this.exporter.on('exportCompleted', (exportRecord) => {
        this.integrationMetrics.exportOperations++;
        this.integrationMetrics.lastActivity = new Date().toISOString();
      });
    }
    
    // Optimizer events
    if (this.optimizer) {
      this.optimizer.on('memoryCleanupCompleted', (stats) => {
        this.integrationMetrics.optimizationRuns++;
        this.logger.debug('Memory cleanup completed', stats);
      });
      
      this.optimizer.on('cleanupCompleted', (stats) => {
        this.logger.debug('Scheduled cleanup completed', stats);
      });
    }
  }
  
  /**
   * Start Phase 4 integration
   */
  async start() {
    if (!this.isInitialized) {
      throw new Error('Phase 4 integration not initialized');
    }
    
    if (this.isRunning) {
      this.logger.warn('Phase 4 integration already running');
      return;
    }
    
    try {
      this.logger.info('Starting Phase 4 integration...');
      
      // Start analytics auto-analysis if enabled
      const analyticsConfig = this.config.getAnalyticsConfig();
      if (this.analytics && analyticsConfig.autoAnalyze) {
        this.startAnalyticsTimer(analyticsConfig.analysisInterval);
      }
      
      // Start export timer if enabled
      const exportsConfig = this.config.getExportsConfig();
      if (this.exporter && analyticsConfig.exportAnalytics) {
        this.startExportTimer(analyticsConfig.exportInterval);
      }
      
      // Start optimization timer if enabled
      const performanceConfig = this.config.getPerformanceConfig();
      if (this.optimizer && performanceConfig.enableCompression) {
        this.startOptimizationTimer(performanceConfig.cleanupInterval);
      }
      
      this.isRunning = true;
      
      this.logger.info('Phase 4 integration started successfully');
      
      this.emit('started', {
        timestamp: new Date().toISOString(),
        components: {
          analytics: !!this.analytics,
          exporter: !!this.exporter,
          optimizer: !!this.optimizer
        }
      });
      
    } catch (error) {
      this.logger.error('Failed to start Phase 4 integration', { error: error.message });
      this.integrationMetrics.errors++;
      throw error;
    }
  }
  
  /**
   * Stop Phase 4 integration
   */
  async stop() {
    if (!this.isRunning) {
      this.logger.warn('Phase 4 integration not running');
      return;
    }
    
    try {
      this.logger.info('Stopping Phase 4 integration...');
      
      // Stop timers
      this.stopAnalyticsTimer();
      this.stopExportTimer();
      this.stopOptimizationTimer();
      
      // Flush buffers and save state
      if (this.optimizer) {
        await this.optimizer.flushAllBuffers();
      }
      
      if (this.analytics) {
        this.analytics.saveHistoricalData();
      }
      
      this.isRunning = false;
      
      this.logger.info('Phase 4 integration stopped successfully');
      
      this.emit('stopped', {
        timestamp: new Date().toISOString(),
        metrics: { ...this.integrationMetrics }
      });
      
    } catch (error) {
      this.logger.error('Failed to stop Phase 4 integration', { error: error.message });
      this.integrationMetrics.errors++;
      throw error;
    }
  }
  
  /**
   * Start analytics timer
   * @private
   * @param {number} interval - Analysis interval in milliseconds
   */
  startAnalyticsTimer(interval) {
    this.analyticsTimer = setInterval(() => {
      this.performScheduledAnalysis();
    }, interval);
    
    this.logger.debug('Analytics timer started', { interval });
  }
  
  /**
   * Stop analytics timer
   * @private
   */
  stopAnalyticsTimer() {
    if (this.analyticsTimer) {
      clearInterval(this.analyticsTimer);
      this.analyticsTimer = null;
      this.logger.debug('Analytics timer stopped');
    }
  }
  
  /**
   * Start export timer
   * @private
   * @param {number} interval - Export interval in milliseconds
   */
  startExportTimer(interval) {
    this.exportTimer = setInterval(() => {
      this.performScheduledExport();
    }, interval);
    
    this.logger.debug('Export timer started', { interval });
  }
  
  /**
   * Stop export timer
   * @private
   */
  stopExportTimer() {
    if (this.exportTimer) {
      clearInterval(this.exportTimer);
      this.exportTimer = null;
      this.logger.debug('Export timer stopped');
    }
  }
  
  /**
   * Start optimization timer
   * @private
   * @param {number} interval - Optimization interval in milliseconds
   */
  startOptimizationTimer(interval) {
    this.optimizationTimer = setInterval(() => {
      this.performScheduledOptimization();
    }, interval);
    
    this.logger.debug('Optimization timer started', { interval });
  }
  
  /**
   * Stop optimization timer
   * @private
   */
  stopOptimizationTimer() {
    if (this.optimizationTimer) {
      clearInterval(this.optimizationTimer);
      this.optimizationTimer = null;
      this.logger.debug('Optimization timer stopped');
    }
  }
  
  /**
   * Perform scheduled analysis
   * @private
   */
  async performScheduledAnalysis() {
    try {
      if (!this.analytics) return;
      
      this.logger.debug('Performing scheduled analytics analysis');
      
      const report = this.analytics.generateReport({
        includePredictions: true,
        includeTrends: true,
        includeBottlenecks: true,
        includeProcessProfiles: true
      });
      
      this.emit('analysisCompleted', {
        timestamp: new Date().toISOString(),
        report: report.summary
      });
      
    } catch (error) {
      this.logger.error('Scheduled analysis failed', { error: error.message });
      this.integrationMetrics.errors++;
    }
  }
  
  /**
   * Perform scheduled export
   * @private
   */
  async performScheduledExport() {
    try {
      if (!this.analytics || !this.exporter) return;
      
      this.logger.debug('Performing scheduled analytics export');
      
      const analyticsData = this.analytics.exportData('json', {
        includeHistorical: true,
        includeProfiles: true,
        includePredictions: true,
        includeBottlenecks: true
      });
      
      const result = await this.exporter.export(
        JSON.parse(analyticsData),
        'json',
        {
          filename: `analytics-export-${new Date().toISOString().replace(/[:.]/g, '-')}.json`,
          compress: true
        }
      );
      
      this.emit('exportCompleted', {
        timestamp: new Date().toISOString(),
        format: 'json',
        filePath: result.filePath
      });
      
    } catch (error) {
      this.logger.error('Scheduled export failed', { error: error.message });
      this.integrationMetrics.errors++;
    }
  }
  
  /**
   * Perform scheduled optimization
   * @private
   */
  async performScheduledOptimization() {
    try {
      if (!this.optimizer) return;
      
      this.logger.debug('Performing scheduled optimization');
      
      await this.optimizer.performScheduledCleanup();
      
      this.emit('optimizationCompleted', {
        timestamp: new Date().toISOString(),
        metrics: this.optimizer.getPerformanceMetrics()
      });
      
    } catch (error) {
      this.logger.error('Scheduled optimization failed', { error: error.message });
      this.integrationMetrics.errors++;
    }
  }
  
  /**
   * Handle analytics export
   * @private
   * @param {Object} dataPoint - Analytics data point
   */
  async handleAnalyticsExport(dataPoint) {
    try {
      const monitoringConfig = this.config.getMonitoringConfig();
      
      // Send to Prometheus if enabled
      if (monitoringConfig.prometheus.enabled && this.exporter) {
        const prometheusData = await this.exporter.export([dataPoint], 'prometheus', {
          saveToFile: false
        });
        
        // Here you would typically push to Prometheus pushgateway
        this.logger.debug('Prometheus metrics prepared', { dataSize: prometheusData.length });
      }
      
      // Send webhook notifications for critical events
      if (dataPoint.status === 'failed' && monitoringConfig.webhooks.enabled) {
        await this.handleCriticalEvent(dataPoint);
      }
      
    } catch (error) {
      this.logger.error('Analytics export handling failed', { error: error.message });
    }
  }
  
  /**
   * Handle bottleneck detection
   * @private
   * @param {Object} bottleneck - Bottleneck data
   */
  async handleBottleneckDetection(bottleneck) {
    try {
      const monitoringConfig = this.config.getMonitoringConfig();
      
      if (monitoringConfig.webhooks.enabled && this.exporter) {
        await this.exporter.sendPerformanceAlert({
          title: 'Performance Bottleneck Detected',
          message: `Bottleneck detected in process ${bottleneck.processId}: ${bottleneck.type} (${bottleneck.severity} severity)`,
          severity: bottleneck.severity,
          context: bottleneck
        });
      }
      
      this.emit('bottleneckDetected', {
        timestamp: new Date().toISOString(),
        bottleneck
      });
      
    } catch (error) {
      this.logger.error('Bottleneck handling failed', { error: error.message });
    }
  }
  
  /**
   * Handle prediction validation
   * @private
   * @param {Object} prediction - Prediction data
   */
  async handlePredictionValidation(prediction) {
    try {
      const analyticsConfig = this.config.getAnalyticsConfig();
      
      if (prediction.accuracy < analyticsConfig.predictionAccuracyThreshold) {
        this.logger.warn('Low prediction accuracy detected', {
          accuracy: prediction.accuracy,
          threshold: analyticsConfig.predictionAccuracyThreshold
        });
      }
      
      this.emit('predictionValidated', {
        timestamp: new Date().toISOString(),
        prediction
      });
      
    } catch (error) {
      this.logger.error('Prediction validation handling failed', { error: error.message });
    }
  }
  
  /**
   * Handle critical events
   * @private
   * @param {Object} event - Critical event data
   */
  async handleCriticalEvent(event) {
    try {
      const monitoringConfig = this.config.getMonitoringConfig();
      
      if (this.exporter && monitoringConfig.webhooks.enabled) {
        await this.exporter.notifyCriticalEvent({
          title: 'Critical Hydrate Tokens Event',
          message: `Critical event in process ${event.processId}: slot ${event.slot} failed`,
          context: event
        });
      }
      
    } catch (error) {
      this.logger.error('Critical event handling failed', { error: error.message });
    }
  }
  
  /**
   * Record slot data for analytics
   * @param {Object} slotData - Slot data to record
   */
  recordSlotData(slotData) {
    if (!this.analytics) return;
    
    try {
      this.analytics.recordDataPoint(slotData);
    } catch (error) {
      this.logger.error('Failed to record slot data', { error: error.message });
      this.integrationMetrics.errors++;
    }
  }
  
  /**
   * Predict ETA for process
   * @param {string} processId - Process ID
   * @param {number} currentSlot - Current slot
   * @param {number} targetSlot - Target slot
   * @returns {Object} Prediction result
   */
  predictETA(processId, currentSlot, targetSlot) {
    if (!this.analytics) {
      return { success: false, error: 'Analytics not available' };
    }
    
    try {
      return this.analytics.predictETA(processId, currentSlot, targetSlot);
    } catch (error) {
      this.logger.error('ETA prediction failed', { error: error.message });
      this.integrationMetrics.errors++;
      return { success: false, error: error.message };
    }
  }
  
  /**
   * Export data
   * @param {Object} data - Data to export
   * @param {string} format - Export format
   * @param {Object} options - Export options
   * @returns {Promise<Object>} Export result
   */
  async exportData(data, format = 'json', options = {}) {
    if (!this.exporter) {
      throw new Error('Export manager not available');
    }
    
    try {
      return await this.exporter.export(data, format, options);
    } catch (error) {
      this.logger.error('Data export failed', { error: error.message });
      this.integrationMetrics.errors++;
      throw error;
    }
  }
  
  /**
   * Send webhook notification
   * @param {Object} event - Event data
   * @param {Object} options - Notification options
   * @returns {Promise<Object>} Notification result
   */
  async sendNotification(event, options = {}) {
    if (!this.exporter) {
      throw new Error('Export manager not available');
    }
    
    try {
      return await this.exporter.sendWebhook(event, options);
    } catch (error) {
      this.logger.error('Notification failed', { error: error.message });
      this.integrationMetrics.errors++;
      throw error;
    }
  }
  
  /**
   * Optimize log writing
   * @param {string} filePath - File path
   * @param {string} data - Data to write
   * @param {Object} options - Write options
   * @returns {Promise<void>}
   */
  async optimizedWrite(filePath, data, options = {}) {
    if (!this.optimizer) {
      // Fallback to regular write
      const fs = require('fs');
      return new Promise((resolve, reject) => {
        fs.writeFile(filePath, data, options, (error) => {
          if (error) reject(error);
          else resolve();
        });
      });
    }
    
    try {
      return await this.optimizer.optimizedWrite(filePath, data, options);
    } catch (error) {
      this.logger.error('Optimized write failed', { error: error.message });
      this.integrationMetrics.errors++;
      throw error;
    }
  }
  
  /**
   * Rotate log file
   * @param {string} logFile - Log file path
   * @param {Object} options - Rotation options
   * @returns {Promise<string>} New file path
   */
  async rotateLog(logFile, options = {}) {
    if (!this.optimizer) {
      return logFile;
    }
    
    try {
      return await this.optimizer.rotateLog(logFile, options);
    } catch (error) {
      this.logger.error('Log rotation failed', { error: error.message });
      this.integrationMetrics.errors++;
      return logFile;
    }
  }
  
  /**
   * Get comprehensive analytics report
   * @param {Object} options - Report options
   * @returns {Object} Analytics report
   */
  getAnalyticsReport(options = {}) {
    if (!this.analytics) {
      return { error: 'Analytics not available' };
    }
    
    try {
      return this.analytics.generateReport(options);
    } catch (error) {
      this.logger.error('Analytics report generation failed', { error: error.message });
      this.integrationMetrics.errors++;
      return { error: error.message };
    }
  }
  
  /**
   * Get system performance metrics
   * @returns {Object} Performance metrics
   */
  getPerformanceMetrics() {
    const metrics = {
      timestamp: new Date().toISOString(),
      integration: { ...this.integrationMetrics }
    };
    
    if (this.optimizer) {
      metrics.optimizer = this.optimizer.getPerformanceMetrics();
    }
    
    if (this.analytics) {
      metrics.analytics = this.analytics.getStatus();
    }
    
    if (this.exporter) {
      metrics.exporter = this.exporter.getStatus();
    }
    
    return metrics;
  }
  
  /**
   * Get integration status
   * @returns {Object} Integration status
   */
  getStatus() {
    return {
      timestamp: new Date().toISOString(),
      enabled: this.enabled,
      initialized: this.isInitialized,
      running: this.isRunning,
      components: {
        config: !!this.config,
        analytics: !!this.analytics,
        exporter: !!this.exporter,
        optimizer: !!this.optimizer
      },
      metrics: { ...this.integrationMetrics },
      config: this.config ? this.config.getConfigSummary() : null
    };
  }
  
  /**
   * Update configuration
   * @param {Object} configUpdates - Configuration updates
   */
  updateConfig(configUpdates) {
    if (!this.config) {
      throw new Error('Configuration manager not available');
    }
    
    try {
      // Handle section-specific updates
      if (configUpdates.analytics) {
        this.config.setAnalyticsConfig(configUpdates.analytics);
      }
      
      if (configUpdates.exports) {
        this.config.setExportsConfig(configUpdates.exports);
      }
      
      if (configUpdates.performance) {
        this.config.setPerformanceConfig(configUpdates.performance);
      }
      
      if (configUpdates.monitoring) {
        this.config.setMonitoringConfig(configUpdates.monitoring);
      }
      
      if (configUpdates.retention) {
        this.config.setRetentionConfig(configUpdates.retention);
      }
      
      if (configUpdates.integration) {
        this.config.setIntegrationConfig(configUpdates.integration);
      }
      
      this.emit('configUpdated', {
        timestamp: new Date().toISOString(),
        updates: configUpdates
      });
      
    } catch (error) {
      this.logger.error('Configuration update failed', { error: error.message });
      this.integrationMetrics.errors++;
      throw error;
    }
  }
  
  /**
   * Close Phase 4 integration
   */
  async close() {
    try {
      this.logger.info('Closing Phase 4 integration...');
      
      if (this.isRunning) {
        await this.stop();
      }
      
      // Close components
      if (this.analytics) {
        this.analytics.close();
      }
      
      if (this.exporter) {
        this.exporter.close();
      }
      
      if (this.optimizer) {
        await this.optimizer.close();
      }
      
      if (this.config) {
        this.config.close();
      }
      
      this.removeAllListeners();
      
      this.logger.info('Phase 4 integration closed successfully');
      
    } catch (error) {
      this.logger.error('Failed to close Phase 4 integration', { error: error.message });
      throw error;
    }
  }
}

module.exports = { Phase4Integration };