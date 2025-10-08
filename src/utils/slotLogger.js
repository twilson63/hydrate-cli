const { Logger } = require('./logger');

/**
 * Dedicated slot logging utility for tracking slot-level events and performance metrics
 */
class SlotLogger {
  constructor(options = {}) {
    this.logger = options.logger || new Logger();
    this.enabled = options.enabled !== false;
    this.logFile = options.logFile || null;
    this.format = options.format || 'json'; // 'json' or 'structured'
    this.includeMetrics = options.includeMetrics !== false;
    
    // Performance tracking
    this.slotMetrics = new Map();
    this.processMetrics = new Map();
    
    // Create dedicated file logger if log file is specified
    if (this.logFile) {
      this.fileLogger = new Logger({
        level: 'debug',
        format: this.format === 'json' ? 'slot' : 'json',
        fileOutput: this.logFile,
        colors: false,
        showTimestamp: true
      });
    }
  }

  /**
   * Start tracking a slot
   * @param {string} processId - Process ID
   * @param {number} slot - Slot number
   * @param {number} target - Target slot
   * @param {Object} meta - Additional metadata
   */
  startSlot(processId, slot, target, meta = {}) {
    if (!this.enabled) return;
    
    const startTime = Date.now();
    const slotKey = `${processId}-${slot}`;
    
    // Store slot metrics
    this.slotMetrics.set(slotKey, {
      processId,
      slot,
      target,
      startTime,
      retryCount: 0,
      ...meta
    });
    
    // Update process metrics
    if (!this.processMetrics.has(processId)) {
      this.processMetrics.set(processId, {
        totalSlots: 0,
        completedSlots: 0,
        failedSlots: 0,
        totalDuration: 0,
        averageDuration: 0,
        lastSlot: null
      });
    }
    
    const processStats = this.processMetrics.get(processId);
    processStats.totalSlots++;
    processStats.lastSlot = slot;
    
    // Log slot start
    const logData = {
      event: 'slot_start',
      processId,
      slot,
      target,
      timestamp: new Date().toISOString(),
      ...meta
    };
    
    this.logger.slotStart(processId, slot, target, meta);
    
    if (this.fileLogger) {
      this.fileLogger.info('Slot started', logData);
    }
  }

  /**
   * Update slot progress
   * @param {string} processId - Process ID
   * @param {number} current - Current slot
   * @param {number} target - Target slot
   * @param {Object} meta - Additional metadata
   */
  updateProgress(processId, current, target, meta = {}) {
    if (!this.enabled) return;
    
    const progress = ((current / target) * 100).toFixed(1);
    
    const logData = {
      event: 'slot_progress',
      processId,
      current,
      target,
      progress: parseFloat(progress),
      timestamp: new Date().toISOString(),
      ...meta
    };
    
    this.logger.slotProgress(processId, current, target, meta);
    
    if (this.fileLogger) {
      this.fileLogger.debug('Slot progress updated', logData);
    }
  }

  /**
   * Complete a slot
   * @param {string} processId - Process ID
   * @param {number} slot - Slot number
   * @param {Object} meta - Additional metadata
   */
  completeSlot(processId, slot, meta = {}) {
    if (!this.enabled) return;
    
    const slotKey = `${processId}-${slot}`;
    const slotData = this.slotMetrics.get(slotKey);
    
    if (!slotData) {
      this.logger.warn(`No start data found for slot ${slot} of process ${processId}`);
      return;
    }
    
    const duration = Date.now() - slotData.startTime;
    
    // Update process metrics
    const processStats = this.processMetrics.get(processId);
    if (processStats) {
      processStats.completedSlots++;
      processStats.totalDuration += duration;
      processStats.averageDuration = processStats.totalDuration / processStats.completedSlots;
    }
    
    // Log slot completion
    const logData = {
      event: 'slot_complete',
      processId,
      slot,
      duration,
      retryCount: slotData.retryCount || 0,
      timestamp: new Date().toISOString(),
      ...meta
    };
    
    this.logger.slotComplete(processId, slot, duration, meta);
    
    if (this.fileLogger) {
      this.fileLogger.info('Slot completed', logData);
    }
    
    // Clean up slot metrics
    this.slotMetrics.delete(slotKey);
  }

  /**
   * Log slot error
   * @param {string} processId - Process ID
   * @param {number} slot - Slot number
   * @param {Error} error - Error object
   * @param {Object} meta - Additional metadata
   */
  logSlotError(processId, slot, error, meta = {}) {
    if (!this.enabled) return;
    
    const slotKey = `${processId}-${slot}`;
    const slotData = this.slotMetrics.get(slotKey);
    
    if (slotData) {
      slotData.retryCount = (slotData.retryCount || 0) + 1;
    }
    
    // Update process metrics - ensure process exists
    if (!this.processMetrics.has(processId)) {
      this.processMetrics.set(processId, {
        totalSlots: 0,
        completedSlots: 0,
        failedSlots: 0,
        totalDuration: 0,
        averageDuration: 0,
        lastSlot: null
      });
    }
    
    const processStats = this.processMetrics.get(processId);
    if (processStats) {
      processStats.failedSlots++;
    }
    
    // Log slot error
    const logData = {
      event: 'slot_error',
      processId,
      slot,
      error: error.message,
      errorType: error.constructor.name,
      retryCount: slotData ? slotData.retryCount : 0,
      timestamp: new Date().toISOString(),
      ...meta
    };
    
    this.logger.slotError(processId, slot, error, meta);
    
    if (this.fileLogger) {
      this.fileLogger.error('Slot error occurred', logData);
    }
  }

  /**
   * Log retry attempt for a slot
   * @param {string} processId - Process ID
   * @param {number} slot - Slot number
   * @param {number} attempt - Attempt number
   * @param {number} delay - Delay before retry
   * @param {Object} meta - Additional metadata
   */
  logRetry(processId, slot, attempt, delay, meta = {}) {
    if (!this.enabled) return;
    
    const slotKey = `${processId}-${slot}`;
    const slotData = this.slotMetrics.get(slotKey);
    
    if (slotData) {
      slotData.retryCount = attempt;
    }
    
    const logData = {
      event: 'slot_retry',
      processId,
      slot,
      attempt,
      delay,
      timestamp: new Date().toISOString(),
      ...meta
    };
    
    this.logger.warn(`Retrying slot ${slot} for process ${processId} (attempt ${attempt}, delay ${delay}ms)`, {
      processId,
      slot,
      attempt,
      delay,
      ...meta
    });
    
    if (this.fileLogger) {
      this.fileLogger.warn('Slot retry attempt', logData);
    }
  }

  /**
   * Complete a slot
   * @param {string} processId - Process ID
   * @param {number} slot - Slot number
   * @param {Object} meta - Additional metadata
   */
  completeSlot(processId, slot, meta = {}) {
    if (!this.enabled) return;
    
    const slotKey = `${processId}-${slot}`;
    const slotData = this.slotMetrics.get(slotKey);
    
    if (!slotData) {
      this.logger.warn(`No start data found for slot ${slot} of process ${processId}`);
      return;
    }
    
    const duration = Date.now() - slotData.startTime;
    
    // Update process metrics
    const processStats = this.processMetrics.get(processId);
    if (processStats) {
      processStats.completedSlots++;
      processStats.totalDuration += duration;
      processStats.averageDuration = processStats.totalDuration / processStats.completedSlots;
    }
    
    // Log slot completion
    const logData = {
      event: 'slot_complete',
      processId,
      slot,
      duration,
      retryCount: slotData.retryCount || 0,
      timestamp: new Date().toISOString(),
      ...meta
    };
    
    this.logger.slotComplete(processId, slot, duration, meta);
    
    if (this.fileLogger) {
      this.fileLogger.info('Slot completed', logData);
    }
    
    // Clean up slot metrics
    this.slotMetrics.delete(slotKey);
  }

  /**
   * Get all process metrics
   * @returns {Map} Map of process metrics
   */
  getAllMetrics() {
    return new Map(this.processMetrics);
  }

  /**
   * Get active slot metrics
   * @returns {Array} Array of active slot metrics
   */
  getActiveSlots() {
    return Array.from(this.slotMetrics.values());
  }

  /**
   * Generate summary report
   * @returns {Object} Summary statistics
   */
  generateSummary() {
    const summary = {
      totalProcesses: this.processMetrics.size,
      totalSlots: 0,
      completedSlots: 0,
      failedSlots: 0,
      averageDuration: 0,
      processes: {}
    };

    for (const [processId, metrics] of this.processMetrics) {
      summary.totalSlots += metrics.totalSlots;
      summary.completedSlots += metrics.completedSlots;
      summary.failedSlots += metrics.failedSlots;
      summary.averageDuration += metrics.averageDuration;
      
      summary.processes[processId] = {
        totalSlots: metrics.totalSlots,
        completedSlots: metrics.completedSlots,
        failedSlots: metrics.failedSlots,
        successRate: metrics.totalSlots > 0 ? 
          ((metrics.completedSlots / metrics.totalSlots) * 100).toFixed(1) : 0,
        averageDuration: metrics.averageDuration,
        lastSlot: metrics.lastSlot
      };
    }

    if (this.processMetrics.size > 0) {
      summary.averageDuration = summary.averageDuration / this.processMetrics.size;
    }

    return summary;
  }

  /**
   * Export metrics to JSON
   * @returns {string} JSON string of metrics
   */
  exportMetrics() {
    const exportData = {
      timestamp: new Date().toISOString(),
      summary: this.generateSummary(),
      processMetrics: Object.fromEntries(this.processMetrics),
      activeSlots: this.getActiveSlots()
    };
    
    return JSON.stringify(exportData, null, 2);
  }

  /**
   * Reset all metrics
   */
  reset() {
    this.slotMetrics.clear();
    this.processMetrics.clear();
  }

  /**
   * Get metrics for a specific process
   * @param {string} processId - Process ID
   * @returns {Object} Process metrics
   */
  getProcessMetrics(processId) {
    return this.processMetrics.get(processId) || null;
  }

  /**
   * Get all process metrics
   * @returns {Map} Map of process metrics
   */
  getAllMetrics() {
    return new Map(this.processMetrics);
  }

  /**
   * Get active slot metrics
   * @returns {Array} Array of active slot metrics
   */
  getActiveSlots() {
    return Array.from(this.slotMetrics.values());
  }

  /**
   * Generate summary report
   * @returns {Object} Summary statistics
   */
  generateSummary() {
    const summary = {
      totalProcesses: this.processMetrics.size,
      totalSlots: 0,
      completedSlots: 0,
      failedSlots: 0,
      averageDuration: 0,
      processes: {}
    };

    for (const [processId, metrics] of this.processMetrics) {
      summary.totalSlots += metrics.totalSlots;
      summary.completedSlots += metrics.completedSlots;
      summary.failedSlots += metrics.failedSlots;
      summary.averageDuration += metrics.averageDuration;
      
      summary.processes[processId] = {
        totalSlots: metrics.totalSlots,
        completedSlots: metrics.completedSlots,
        failedSlots: metrics.failedSlots,
        successRate: metrics.totalSlots > 0 ? 
          ((metrics.completedSlots / metrics.totalSlots) * 100).toFixed(1) : 0,
        averageDuration: metrics.averageDuration,
        lastSlot: metrics.lastSlot
      };
    }

    if (this.processMetrics.size > 0) {
      summary.averageDuration = summary.averageDuration / this.processMetrics.size;
    }

    return summary;
  }

  /**
   * Export metrics to JSON
   * @returns {string} JSON string of metrics
   */
  exportMetrics() {
    const exportData = {
      timestamp: new Date().toISOString(),
      summary: this.generateSummary(),
      processMetrics: Object.fromEntries(this.processMetrics),
      activeSlots: this.getActiveSlots()
    };
    
    return JSON.stringify(exportData, null, 2);
  }

  /**
   * Reset all metrics
   */
  reset() {
    this.slotMetrics.clear();
    this.processMetrics.clear();
  }

  /**
   * Close file logger and cleanup resources
   */
  close() {
    if (this.fileLogger) {
      this.fileLogger.close();
    }
  }
}

module.exports = { SlotLogger };