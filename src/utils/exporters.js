/**
 * Export and Integration Features for hydrate-tokens CLI
 * Provides CSV/JSON export, Prometheus metrics, webhook notifications,
 * and external monitoring system integration
 */

const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');
const { Logger } = require('./logger');
const { HydrateTokensError, NetworkError } = require('./errors');

/**
 * Export and Integration Manager
 * @extends EventEmitter
 */
class ExportManager extends EventEmitter {
  constructor(options = {}) {
    super();
    
    this.logger = options.logger || new Logger({ level: 'info' });
    this.exportDir = options.exportDir || './exports';
    this.webhookEndpoints = options.webhookEndpoints || [];
    this.prometheusPort = options.prometheusPort || 9090;
    this.exportRetentionDays = options.exportRetentionDays || 30;
    
    // Export configuration
    this.exportFormats = new Set(['json', 'csv', 'prometheus', 'datadog', 'grafana']);
    this.defaultFields = [
      'timestamp', 'processId', 'slot', 'duration', 'status', 
      'retryCount', 'error', 'environment', 'version'
    ];
    
    // Webhook configuration
    this.webhookRetryAttempts = options.webhookRetryAttempts || 3;
    this.webhookRetryDelay = options.webhookRetryDelay || 5000;
    
    // Integration state
    this.exportHistory = [];
    this.webhookStats = {
      totalSent: 0,
      successful: 0,
      failed: 0,
      lastSent: null
    };
    
    // Prometheus metrics registry
    this.prometheusMetrics = new Map();
    
    this.initializeExportDirectory();
    this.setupPrometheusMetrics();
  }
  
  /**
   * Initialize export directory
   * @private
   */
  initializeExportDirectory() {
    try {
      if (!fs.existsSync(this.exportDir)) {
        fs.mkdirSync(this.exportDir, { recursive: true });
      }
      
      this.logger.debug('Export directory initialized', { exportDir: this.exportDir });
    } catch (error) {
      this.logger.error('Failed to initialize export directory', { error: error.message });
      throw new HydrateTokensError('Export initialization failed', 'EXPORT_INIT_ERROR', { error: error.message });
    }
  }
  
  /**
   * Setup Prometheus metrics
   * @private
   */
  setupPrometheusMetrics() {
    // Slot metrics
    this.prometheusMetrics.set('hydrate_slots_total', {
      type: 'counter',
      help: 'Total number of slots processed',
      labels: ['process_id', 'status', 'environment']
    });
    
    this.prometheusMetrics.set('hydrate_slot_duration_seconds', {
      type: 'histogram',
      help: 'Duration of slot processing in seconds',
      labels: ['process_id', 'status'],
      buckets: [0.1, 0.5, 1, 2, 5, 10, 30, 60]
    });
    
    this.prometheusMetrics.set('hydrate_slot_retries', {
      type: 'counter',
      help: 'Number of slot retry attempts',
      labels: ['process_id']
    });
    
    // Process metrics
    this.prometheusMetrics.set('hydrate_processes_active', {
      type: 'gauge',
      help: 'Number of active processes',
      labels: ['environment']
    });
    
    this.prometheusMetrics.set('hydrate_errors_total', {
      type: 'counter',
      help: 'Total number of errors',
      labels: ['process_id', 'error_type']
    });
    
    // Performance metrics
    this.prometheusMetrics.set('hydrate_performance_score', {
      type: 'gauge',
      help: 'Performance score (0-100)',
      labels: ['process_id']
    });
    
    this.logger.debug('Prometheus metrics initialized');
  }
  
  /**
   * Export data in specified format
   * @param {Object} data - Data to export
   * @param {string} format - Export format (json, csv, prometheus, etc.)
   * @param {Object} options - Export options
   * @returns {Object} Export result
   */
  async export(data, format = 'json', options = {}) {
    try {
      if (!this.exportFormats.has(format)) {
        throw new Error(`Unsupported export format: ${format}`);
      }
      
      const exportOptions = {
        filename: options.filename || this.generateFilename(format),
        fields: options.fields || this.defaultFields,
        filters: options.filters || {},
        includeMetadata: options.includeMetadata !== false,
        compress: options.compress || false,
        ...options
      };
      
      let exportedData;
      let exportPath = null;
      
      switch (format) {
        case 'json':
          exportedData = await this.exportJSON(data, exportOptions);
          break;
        case 'csv':
          exportedData = await this.exportCSV(data, exportOptions);
          break;
        case 'prometheus':
          exportedData = await this.exportPrometheus(data, exportOptions);
          break;
        case 'datadog':
          exportedData = await this.exportDataDog(data, exportOptions);
          break;
        case 'grafana':
          exportedData = await this.exportGrafana(data, exportOptions);
          break;
        default:
          throw new Error(`Export format not implemented: ${format}`);
      }
      
      // Save to file if requested
      if (exportOptions.saveToFile !== false) {
        exportPath = path.join(this.exportDir, exportOptions.filename);
        await this.saveExport(exportedData, exportPath, exportOptions);
      }
      
      // Record export history
      const exportRecord = {
        timestamp: new Date().toISOString(),
        format,
        filename: exportOptions.filename,
        filePath: exportPath,
        dataSize: JSON.stringify(data).length,
        exportSize: exportedData.length,
        compressionRatio: exportOptions.compress ? (exportedData.length / JSON.stringify(data).length) : 1
      };
      
      this.exportHistory.push(exportRecord);
      
      // Clean up old exports
      this.cleanupOldExports();
      
      this.emit('exportCompleted', exportRecord);
      
      return {
        success: true,
        format,
        data: exportedData,
        filePath: exportPath,
        ...exportRecord
      };
      
    } catch (error) {
      this.logger.error('Export failed', { format, error: error.message });
      throw new HydrateTokensError('Export failed', 'EXPORT_ERROR', { format, error: error.message });
    }
  }
  
  /**
   * Export data as JSON
   * @private
   * @param {Object} data - Data to export
   * @param {Object} options - Export options
   * @returns {string} JSON string
   */
  async exportJSON(data, options) {
    const exportData = {
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      exportInfo: {
        format: 'json',
        fields: options.fields,
        filters: options.filters,
        recordCount: Array.isArray(data) ? data.length : 1
      }
    };
    
    // Apply field filtering
    if (Array.isArray(data)) {
      exportData.data = data.map(item => this.filterFields(item, options.fields));
    } else {
      exportData.data = this.filterFields(data, options.fields);
    }
    
    // Apply data filtering
    if (Object.keys(options.filters).length > 0 && Array.isArray(exportData.data)) {
      exportData.data = this.applyFilters(exportData.data, options.filters);
    }
    
    return JSON.stringify(exportData, null, 2);
  }
  
  /**
   * Export data as CSV
   * @private
   * @param {Object} data - Data to export
   * @param {Object} options - Export options
   * @returns {string} CSV string
   */
  async exportCSV(data, options) {
    let records = Array.isArray(data) ? data : [data];
    
    // Apply filters
    if (Object.keys(options.filters).length > 0) {
      records = this.applyFilters(records, options.filters);
    }
    
    // Filter fields
    records = records.map(item => this.filterFields(item, options.fields));
    
    // Convert to CSV
    const headers = options.fields;
    const rows = records.map(record => 
      headers.map(field => this.formatCSVField(this.getNestedValue(record, field)))
    );
    
    // Add header row
    const csvContent = [headers, ...rows]
      .map(row => row.map(field => `"${String(field).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    
    return csvContent;
  }
  
  /**
   * Export data in Prometheus format
   * @private
   * @param {Object} data - Data to export
   * @param {Object} options - Export options
   * @returns {string} Prometheus metrics
   */
  async exportPrometheus(data, options) {
    const metrics = [];
    
    // Process slot data
    if (Array.isArray(data)) {
      const slotMetrics = this.aggregateSlotMetrics(data);
      
      // Generate Prometheus format metrics
      for (const [metricName, metricData] of this.prometheusMetrics) {
        if (slotMetrics[metricName]) {
          const metric = slotMetrics[metricName];
          
          if (metricData.type === 'counter') {
            for (const [labelValues, value] of Object.entries(metric)) {
              const labels = this.formatPrometheusLabels(labelValues);
              metrics.push(`# HELP ${metricName} ${metricData.help}`);
              metrics.push(`# TYPE ${metricName} ${metricData.type}`);
              metrics.push(`${metricName}${labels} ${value}`);
            }
          } else if (metricData.type === 'gauge') {
            for (const [labelValues, value] of Object.entries(metric)) {
              const labels = this.formatPrometheusLabels(labelValues);
              metrics.push(`# HELP ${metricName} ${metricData.help}`);
              metrics.push(`# TYPE ${metricName} ${metricData.type}`);
              metrics.push(`${metricName}${labels} ${value}`);
            }
          } else if (metricData.type === 'histogram') {
            // Generate histogram buckets
            const histogram = this.generateHistogram(metric, metricData.buckets);
            metrics.push(`# HELP ${metricName} ${metricData.help}`);
            metrics.push(`# TYPE ${metricName} ${metricData.type}`);
            metrics.push(...histogram);
          }
        }
      }
    }
    
    return metrics.join('\n') + '\n';
  }
  
  /**
   * Export data in DataDog format
   * @private
   * @param {Object} data - Data to export
   * @param {Object} options - Export options
   * @returns {string} DataDog metrics
   */
  async exportDataDog(data, options) {
    const dataDogMetrics = [];
    
    if (Array.isArray(data)) {
      const slotMetrics = this.aggregateSlotMetrics(data);
      
      for (const [metricName, metricData] of Object.entries(slotMetrics)) {
        for (const [labelValues, value] of Object.entries(metricData)) {
          const tags = this.formatDataDogTags(labelValues);
          
          dataDogMetrics.push({
            metric: `hydrate.${metricName}`,
            points: [[Date.now() / 1000, value]],
            tags: tags,
            type: 'gauge'
          });
        }
      }
    }
    
    return JSON.stringify(dataDogMetrics, null, 2);
  }
  
  /**
   * Export data in Grafana format
   * @private
   * @param {Object} data - Data to export
   * @param {Object} options - Export options
   * @returns {string} Grafana dashboard JSON
   */
  async exportGrafana(data, options) {
    const dashboard = {
      dashboard: {
        id: null,
        title: 'Hydrate Tokens Analytics',
        tags: ['hydrate-tokens', 'ao', 'analytics'],
        style: 'dark',
        timezone: 'browser',
        panels: [],
        time: {
          from: 'now-1h',
          to: 'now'
        },
        refresh: '5s'
      }
    };
    
    // Generate panels based on data
    if (Array.isArray(data)) {
      const slotMetrics = this.aggregateSlotMetrics(data);
      
      // Slot processing rate panel
      dashboard.dashboard.panels.push({
        id: 1,
        title: 'Slot Processing Rate',
        type: 'graph',
        targets: [{
          expr: 'rate(hydrate_slots_total[5m])',
          legendFormat: '{{process_id}} - {{status}}'
        }],
        gridPos: { h: 8, w: 12, x: 0, y: 0 }
      });
      
      // Duration histogram panel
      dashboard.dashboard.panels.push({
        id: 2,
        title: 'Slot Duration Distribution',
        type: 'heatmap',
        targets: [{
          expr: 'hydrate_slot_duration_seconds_bucket',
          legendFormat: '{{le}}'
        }],
        gridPos: { h: 8, w: 12, x: 12, y: 0 }
      });
      
      // Error rate panel
      dashboard.dashboard.panels.push({
        id: 3,
        title: 'Error Rate',
        type: 'singlestat',
        targets: [{
          expr: 'rate(hydrate_errors_total[5m])',
          legendFormat: 'Error Rate'
        }],
        gridPos: { h: 4, w: 6, x: 0, y: 8 }
      });
      
      // Performance score panel
      dashboard.dashboard.panels.push({
        id: 4,
        title: 'Performance Score',
        type: 'singlestat',
        targets: [{
          expr: 'hydrate_performance_score',
          legendFormat: 'Performance Score'
        }],
        gridPos: { h: 4, w: 6, x: 6, y: 8 }
      });
    }
    
    return JSON.stringify(dashboard, null, 2);
  }
  
  /**
   * Aggregate slot metrics from data
   * @private
   * @param {Array} data - Slot data
   * @returns {Object} Aggregated metrics
   */
  aggregateSlotMetrics(data) {
    const metrics = {};
    
    // Initialize metrics
    for (const metricName of this.prometheusMetrics.keys()) {
      metrics[metricName] = {};
    }
    
    // Aggregate data
    for (const item of data) {
      if (item.event === 'slot_complete' || item.event === 'slot_error') {
        const status = item.event === 'slot_complete' ? 'success' : 'failed';
        const key = `${item.processId},${status},${item.environment || 'unknown'}`;
        
        // Count slots
        const slotKey = `hydrate_slots_total:${key}`;
        metrics.hydrate_slots_total[slotKey] = (metrics.hydrate_slots_total[slotKey] || 0) + 1;
        
        // Track duration
        if (item.duration) {
          const durationKey = `hydrate_slot_duration_seconds:${item.processId},${status}`;
          metrics.hydrate_slot_duration_seconds[durationKey] = item.duration / 1000; // Convert to seconds
        }
        
        // Track retries
        if (item.retryCount > 0) {
          const retryKey = `hydrate_slot_retries:${item.processId}`;
          metrics.hydrate_slot_retries[retryKey] = (metrics.hydrate_slot_retries[retryKey] || 0) + item.retryCount;
        }
        
        // Track errors
        if (item.event === 'slot_error') {
          const errorKey = `hydrate_errors_total:${item.processId},${item.errorType || 'unknown'}`;
          metrics.hydrate_errors_total[errorKey] = (metrics.hydrate_errors_total[errorKey] || 0) + 1;
        }
      }
    }
    
    return metrics;
  }
  
  /**
   * Filter fields from data object
   * @private
   * @param {Object} data - Data object
   * @param {Array} fields - Fields to include
   * @returns {Object} Filtered data
   */
  filterFields(data, fields) {
    const filtered = {};
    
    for (const field of fields) {
      const value = this.getNestedValue(data, field);
      if (value !== undefined) {
        this.setNestedValue(filtered, field, value);
      }
    }
    
    return filtered;
  }
  
  /**
   * Get nested object value
   * @private
   * @param {Object} obj - Object to get value from
   * @param {string} path - Path to value (e.g., 'metadata.processId')
   * @returns {*} Value
   */
  getNestedValue(obj, path) {
    return path.split('.').reduce((current, key) => current && current[key], obj);
  }
  
  /**
   * Set nested object value
   * @private
   * @param {Object} obj - Object to set value on
   * @param {string} path - Path to value
   * @param {*} value - Value to set
   */
  setNestedValue(obj, path, value) {
    const keys = path.split('.');
    const lastKey = keys.pop();
    const target = keys.reduce((current, key) => {
      if (!current[key]) current[key] = {};
      return current[key];
    }, obj);
    target[lastKey] = value;
  }
  
  /**
   * Apply filters to data
   * @private
   * @param {Array} data - Data to filter
   * @param {Object} filters - Filter criteria
   * @returns {Array} Filtered data
   */
  applyFilters(data, filters) {
    return data.filter(item => {
      for (const [key, filterValue] of Object.entries(filters)) {
        const itemValue = this.getNestedValue(item, key);
        
        if (Array.isArray(filterValue)) {
          if (!filterValue.includes(itemValue)) return false;
        } else if (typeof filterValue === 'object' && filterValue !== null) {
          if (filterValue.min !== undefined && itemValue < filterValue.min) return false;
          if (filterValue.max !== undefined && itemValue > filterValue.max) return false;
          if (filterValue.equals !== undefined && itemValue !== filterValue.equals) return false;
        } else {
          if (itemValue !== filterValue) return false;
        }
      }
      return true;
    });
  }
  
  /**
   * Format CSV field
   * @private
   * @param {*} value - Value to format
   * @returns {string} Formatted value
   */
  formatCSVField(value) {
    if (value === null || value === undefined) return '';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  }
  
  /**
   * Format Prometheus labels
   * @private
   * @param {string} labelValues - Comma-separated label values
   * @returns {string} Formatted labels
   */
  formatPrometheusLabels(labelValues) {
    const labels = labelValues.split(',');
    if (labels.length === 0) return '';
    
    const labelNames = ['process_id', 'status', 'environment'];
    const pairs = labels.map((value, index) => `${labelNames[index] || `label_${index}`}="${value}"`);
    
    return `{${pairs.join(',')}}`;
  }
  
  /**
   * Format DataDog tags
   * @private
   * @param {string} labelValues - Comma-separated label values
   * @returns {Array} DataDog tags
   */
  formatDataDogTags(labelValues) {
    const labels = labelValues.split(',');
    const labelNames = ['process_id', 'status', 'environment'];
    
    return labels.map((value, index) => `${labelNames[index] || `label_${index}`}:${value}`);
  }
  
  /**
   * Generate histogram for Prometheus
   * @private
   * @param {Object} metric - Metric data
   * @param {Array} buckets - Histogram buckets
   * @returns {Array} Histogram lines
   */
  generateHistogram(metric, buckets) {
    const lines = [];
    const values = Object.values(metric);
    
    if (values.length === 0) return lines;
    
    // Count observations in each bucket
    const bucketCounts = {};
    let totalCount = 0;
    let totalSum = 0;
    
    for (const value of values) {
      totalCount++;
      totalSum += value;
      
      for (const bucket of buckets) {
        if (value <= bucket) {
          bucketCounts[bucket] = (bucketCounts[bucket] || 0) + 1;
        }
      }
    }
    
    // Generate bucket lines
    for (const bucket of buckets) {
      const count = bucketCounts[bucket] || 0;
      lines.push(`hydrate_slot_duration_seconds_bucket{le="${bucket}"} ${count}`);
    }
    
    // Add +Inf bucket and summary
    lines.push(`hydrate_slot_duration_seconds_bucket{le="+Inf"} ${totalCount}`);
    lines.push(`hydrate_slot_duration_seconds_sum ${totalSum}`);
    lines.push(`hydrate_slot_duration_seconds_count ${totalCount}`);
    
    return lines;
  }
  
  /**
   * Save export to file
   * @private
   * @param {string} data - Data to save
   * @param {string} filePath - File path
   * @param {Object} options - Save options
   */
  async saveExport(data, filePath, options) {
    try {
      let content = data;
      
      // Compress if requested
      if (options.compress) {
        const zlib = require('zlib');
        content = zlib.gzipSync(content);
        filePath += '.gz';
      }
      
      fs.writeFileSync(filePath, content);
      
      this.logger.debug('Export saved', { 
        filePath, 
        size: content.length, 
        compressed: options.compress 
      });
      
    } catch (error) {
      this.logger.error('Failed to save export', { filePath, error: error.message });
      throw error;
    }
  }
  
  /**
   * Generate filename for export
   * @private
   * @param {string} format - Export format
   * @returns {string} Generated filename
   */
  generateFilename(format) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    return `hydrate-export-${timestamp}.${format}`;
  }
  
  /**
   * Send webhook notification
   * @param {Object} event - Event data
   * @param {Object} options - Webhook options
   * @returns {Promise<Object>} Webhook result
   */
  async sendWebhook(event, options = {}) {
    if (this.webhookEndpoints.length === 0) {
      this.logger.warn('No webhook endpoints configured');
      return { success: false, error: 'No webhook endpoints configured' };
    }
    
    const webhookOptions = {
      eventType: event.type || 'general',
      severity: event.severity || 'info',
      retryAttempts: options.retryAttempts || this.webhookRetryAttempts,
      retryDelay: options.retryDelay || this.webhookRetryDelay,
      ...options
    };
    
    const results = [];
    
    for (const endpoint of this.webhookEndpoints) {
      try {
        const result = await this.sendWebhookToEndpoint(endpoint, event, webhookOptions);
        results.push({ endpoint, success: true, result });
        
        this.webhookStats.totalSent++;
        this.webhookStats.successful++;
        
      } catch (error) {
        results.push({ endpoint, success: false, error: error.message });
        
        this.webhookStats.totalSent++;
        this.webhookStats.failed++;
        
        this.logger.error('Webhook failed', { endpoint, error: error.message });
      }
    }
    
    this.webhookStats.lastSent = new Date().toISOString();
    
    return {
      success: results.some(r => r.success),
      results,
      stats: { ...this.webhookStats }
    };
  }
  
  /**
   * Send webhook to specific endpoint
   * @private
   * @param {string} endpoint - Webhook endpoint URL
   * @param {Object} event - Event data
   * @param {Object} options - Webhook options
   * @returns {Promise<Object>} Webhook result
   */
  async sendWebhookToEndpoint(endpoint, event, options) {
    const https = require('https');
    const http = require('http');
    const url = new URL(endpoint);
    
    const payload = {
      event: event,
      timestamp: new Date().toISOString(),
      source: 'hydrate-tokens-cli',
      severity: options.severity,
      metadata: {
        version: '2.0.0',
        environment: process.env.NODE_ENV || 'development'
      }
    };
    
    const data = JSON.stringify(payload);
    
    const requestOptions = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': data.length,
        'User-Agent': 'hydrate-tokens-cli/2.0.0'
      },
      timeout: 10000
    };
    
    return new Promise((resolve, reject) => {
      const protocol = url.protocol === 'https:' ? https : http;
      
      const req = protocol.request(requestOptions, (res) => {
        let responseData = '';
        
        res.on('data', (chunk) => {
          responseData += chunk;
        });
        
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve({
              statusCode: res.statusCode,
              response: responseData
            });
          } else {
            reject(new Error(`HTTP ${res.statusCode}: ${responseData}`));
          }
        });
      });
      
      req.on('error', (error) => {
        reject(error);
      });
      
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Request timeout'));
      });
      
      req.write(data);
      req.end();
    });
  }
  
  /**
   * Send critical event notification
   * @param {Object} event - Critical event data
   * @returns {Promise<Object>} Notification result
   */
  async notifyCriticalEvent(event) {
    const criticalEvent = {
      ...event,
      type: 'critical',
      severity: 'critical',
      title: event.title || 'Critical Hydrate Tokens Event',
      message: event.message || 'A critical event has occurred in the hydrate-tokens system',
      timestamp: new Date().toISOString()
    };
    
    return this.sendWebhook(criticalEvent, {
      retryAttempts: 5,
      retryDelay: 2000
    });
  }
  
  /**
   * Send performance alert
   * @param {Object} alert - Performance alert data
   * @returns {Promise<Object>} Alert result
   */
  async sendPerformanceAlert(alert) {
    const performanceAlert = {
      ...alert,
      type: 'performance',
      severity: alert.severity || 'warning',
      title: alert.title || 'Performance Alert',
      message: alert.message || 'Performance threshold exceeded',
      timestamp: new Date().toISOString()
    };
    
    return this.sendWebhook(performanceAlert);
  }
  
  /**
   * Cleanup old export files
   * @private
   */
  async cleanupOldExports() {
    try {
      const files = fs.readdirSync(this.exportDir);
      const now = Date.now();
      const retentionMs = this.exportRetentionDays * 24 * 60 * 60 * 1000;
      
      let cleanedCount = 0;
      
      for (const file of files) {
        const filePath = path.join(this.exportDir, file);
        const stats = fs.statSync(filePath);
        const fileAge = now - stats.mtime.getTime();
        
        if (fileAge > retentionMs) {
          fs.unlinkSync(filePath);
          cleanedCount++;
        }
      }
      
      if (cleanedCount > 0) {
        this.logger.debug('Cleaned up old exports', { cleanedCount, retentionDays: this.exportRetentionDays });
      }
      
    } catch (error) {
      this.logger.error('Failed to cleanup old exports', { error: error.message });
    }
  }
  
  /**
   * Get export history
   * @param {Object} options - History options
   * @returns {Array} Export history
   */
  getExportHistory(options = {}) {
    const { limit = 50, format = null } = options;
    
    let history = [...this.exportHistory];
    
    if (format) {
      history = history.filter(record => record.format === format);
    }
    
    return history.slice(-limit);
  }
  
  /**
   * Get webhook statistics
   * @returns {Object} Webhook statistics
   */
  getWebhookStats() {
    return {
      ...this.webhookStats,
      successRate: this.webhookStats.totalSent > 0 ? 
        (this.webhookStats.successful / this.webhookStats.totalSent * 100).toFixed(1) : 0
    };
  }
  
  /**
   * Get supported export formats
   * @returns {Array} Supported formats
   */
  getSupportedFormats() {
    return Array.from(this.exportFormats);
  }
  
  /**
   * Get export manager status
   * @returns {Object} Status information
   */
  getStatus() {
    return {
      timestamp: new Date().toISOString(),
      exportDir: this.exportDir,
      webhookEndpoints: this.webhookEndpoints.length,
      exportHistory: this.exportHistory.length,
      webhookStats: this.getWebhookStats(),
      supportedFormats: this.getSupportedFormats()
    };
  }
  
  /**
   * Close export manager and cleanup resources
   */
  close() {
    this.removeAllListeners();
    this.logger.debug('Export manager closed');
  }
}

module.exports = { ExportManager };