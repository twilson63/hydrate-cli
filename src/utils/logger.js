const chalk = require('chalk');
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');

// Log levels hierarchy
const LOG_LEVELS = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3
};

  /**
   * Structured logger with multiple output formats and file streaming support
   * @extends EventEmitter
   */
  class Logger extends EventEmitter {
    constructor(options = {}) {
      super();
      this.level = options.level || 'info';
      this.format = options.format || 'simple';
      this.colors = options.colors !== false;
      this.showTimestamp = options.showTimestamp !== false;
      this.showProcessId = options.showProcessId || false;
      
      // File streaming configuration
      this.fileOutput = options.fileOutput || null;
      this.fileStream = null;
      this.maxFileSize = options.maxFileSize || 50 * 1024 * 1024; // 50MB default
      this.maxFiles = options.maxFiles || 5;
      this.currentFileSize = 0;
      this.fileRotationEnabled = options.fileRotation !== false;
      
      // Initialize file stream if file output is specified
      if (this.fileOutput) {
        this._initializeFileStream();
      }
    }

  /**
   * Check if a log level should be displayed
   * @param {string} level - Log level to check
   * @returns {boolean} Whether to display the log
   */
  shouldLog(level) {
    return LOG_LEVELS[level] >= LOG_LEVELS[this.level];
  }

  /**
   * Initialize file stream for logging
   * @private
   */
  _initializeFileStream() {
    try {
      // Ensure directory exists
      const logDir = path.dirname(this.fileOutput);
      if (!fs.existsSync(logDir)) {
        fs.mkdirSync(logDir, { recursive: true });
      }
      
      // Get current file size if file exists
      if (fs.existsSync(this.fileOutput)) {
        const stats = fs.statSync(this.fileOutput);
        this.currentFileSize = stats.size;
      }
      
      // Create write stream
      this.fileStream = fs.createWriteStream(this.fileOutput, { flags: 'a' });
      
      this.fileStream.on('error', (error) => {
        this.emit('fileError', error);
        console.error('Logger file stream error:', error.message);
      });
      
    } catch (error) {
      this.emit('fileError', error);
      console.error('Failed to initialize file stream:', error.message);
    }
  }

  /**
   * Rotate log files when size limit is reached
   * @private
   */
  _rotateFiles() {
    if (!this.fileRotationEnabled || !this.fileOutput) return;
    
    try {
      // Close current stream
      if (this.fileStream) {
        this.fileStream.end();
        this.fileStream = null;
      }
      
      // Rotate existing files
      for (let i = this.maxFiles - 1; i > 0; i--) {
        const oldFile = `${this.fileOutput}.${i}`;
        const newFile = `${this.fileOutput}.${i + 1}`;
        
        if (fs.existsSync(oldFile)) {
          if (i === this.maxFiles - 1) {
            // Remove the oldest file
            fs.unlinkSync(oldFile);
          } else {
            // Rename to next number
            fs.renameSync(oldFile, newFile);
          }
        }
      }
      
      // Rename current file to .1
      if (fs.existsSync(this.fileOutput)) {
        fs.renameSync(this.fileOutput, `${this.fileOutput}.1`);
      }
      
      // Reset file size and reinitialize stream
      this.currentFileSize = 0;
      this._initializeFileStream();
      
    } catch (error) {
      this.emit('fileError', error);
      console.error('File rotation failed:', error.message);
      // Try to reinitialize stream on error
      try {
        this._initializeFileStream();
      } catch (reinitError) {
        console.error('Stream reinitialization failed:', reinitError.message);
      }
    }
  }

  /**
   * Write log entry to file
   * @private
   * @param {string} logEntry - Formatted log entry
   */
  _writeToFile(logEntry) {
    if (!this.fileStream) return;
    
    const logLine = logEntry + '\n';
    const logSize = Buffer.byteLength(logLine, 'utf8');
    
    // Check if rotation is needed before writing
    if (this.fileRotationEnabled && this.currentFileSize + logSize > this.maxFileSize) {
      this._rotateFiles();
    }
    
    // Write to file synchronously for testing reliability
    try {
      this.fileStream.write(logLine);
      this.currentFileSize += logSize;
    } catch (error) {
      this.emit('fileError', error);
    }
  }

  /**
   * Format timestamp
   * @returns {string} Formatted timestamp
   */
  formatTimestamp() {
    if (!this.showTimestamp) return '';
    const now = new Date();
    return now.toISOString().replace('T', ' ').substring(0, 19);
  }

  /**
   * Get colored level string
   * @param {string} level - Log level
   * @returns {string} Colored level string
   */
  getColoredLevel(level) {
    if (!this.colors) return level.toUpperCase();
    
    const colors = {
      debug: chalk.gray,
      info: chalk.blue,
      warn: chalk.yellow,
      error: chalk.red
    };
    
    return colors[level](level.toUpperCase());
  }

  /**
   * Format log message based on output format
   * @param {string} level - Log level
   * @param {string} message - Log message
   * @param {Object} meta - Additional metadata
   * @returns {string} Formatted log message
   */
  formatMessage(level, message, meta = {}) {
    const timestamp = this.formatTimestamp();
    const levelStr = this.getColoredLevel(level);
    
    switch (this.format) {
      case 'json':
        return JSON.stringify({
          timestamp: timestamp || new Date().toISOString(),
          level,
          message,
          ...meta
        });
      
      case 'slot':
        // Slot-specific format for real-time logging
        const slotData = {
          timestamp: timestamp || new Date().toISOString(),
          level,
          message,
          slot: meta.slot || null,
          processId: meta.processId || null,
          target: meta.target || null,
          current: meta.current || null,
          progress: meta.progress || null,
          duration: meta.duration || null,
          retryCount: meta.retryCount || 0,
          ...meta
        };
        return JSON.stringify(slotData);
      
      case 'simple':
        const parts = [];
        if (timestamp) {
          parts.push(this.colors ? chalk.gray(`[${timestamp}]`) : `[${timestamp}]`);
        }
        parts.push(levelStr);
        
        // Add metadata to simple format for child logger compatibility
        const metaKeys = Object.keys(meta);
        for (const key of metaKeys) {
          if (key !== 'slot' && key !== 'processId' && key !== 'target' && key !== 'current' && key !== 'progress' && key !== 'duration' && key !== 'retryCount') {
            parts.push(this.colors ? chalk.cyan(`[${key}:${meta[key]}]`) : `[${key}:${meta[key]}]`);
          }
        }
        
        if (this.showProcessId && meta.processId) {
          parts.push(this.colors ? chalk.cyan(`[${meta.processId}]`) : `[${meta.processId}]`);
        }
        if (meta.slot) {
          parts.push(this.colors ? chalk.magenta(`[Slot:${meta.slot}]`) : `[Slot:${meta.slot}]`);
        }
        parts.push(message);
        return parts.join(' ');
      
      default:
        return message;
    }
  }

  /**
   * Log a debug message
   * @param {string} message - Log message
   * @param {Object} meta - Additional metadata
   */
  debug(message, meta = {}) {
    if (this.shouldLog('debug')) {
      const formattedMessage = this.formatMessage('debug', message, meta);
      console.log(formattedMessage);
      this._writeToFile(formattedMessage);
    }
  }

  /**
   * Log an info message
   * @param {string} message - Log message
   * @param {Object} meta - Additional metadata
   */
  info(message, meta = {}) {
    if (this.shouldLog('info')) {
      const formattedMessage = this.formatMessage('info', message, meta);
      console.log(formattedMessage);
      this._writeToFile(formattedMessage);
    }
  }

  /**
   * Log a warning message
   * @param {string} message - Log message
   * @param {Object} meta - Additional metadata
   */
  warn(message, meta = {}) {
    if (this.shouldLog('warn')) {
      const formattedMessage = this.formatMessage('warn', message, meta);
      console.warn(formattedMessage);
      this._writeToFile(formattedMessage);
    }
  }

  /**
   * Log an error message
   * @param {string} message - Log message
   * @param {Object} meta - Additional metadata
   */
  error(message, meta = {}) {
    if (this.shouldLog('error')) {
      const formattedMessage = this.formatMessage('error', message, meta);
      console.error(formattedMessage);
      this._writeToFile(formattedMessage);
    }
  }

  /**
   * Log a success message
   * @param {string} message - Success message
   * @param {Object} meta - Additional metadata
   */
  success(message, meta = {}) {
    if (this.shouldLog('info')) {
      const successMessage = this.colors ? chalk.green(`✓ ${message}`) : `✓ ${message}`;
      const formattedMessage = this.formatMessage('info', successMessage, meta);
      console.log(formattedMessage);
      this._writeToFile(formattedMessage);
    }
  }

  /**
   * Log a step in a process
   * @param {string} step - Step description
   * @param {number} current - Current step number
   * @param {number} total - Total number of steps
   * @param {Object} meta - Additional metadata
   */
  step(step, current, total, meta = {}) {
    if (this.shouldLog('info')) {
      const stepMessage = `[${current}/${total}] ${step}`;
      const coloredMessage = this.colors ? chalk.cyan(stepMessage) : stepMessage;
      const formattedMessage = this.formatMessage('info', coloredMessage, { ...meta, current, total });
      console.log(formattedMessage);
      this._writeToFile(formattedMessage);
    }
  }

  /**
   * Log slot start event
   * @param {string} processId - Process ID
   * @param {number} slot - Slot number
   * @param {number} target - Target slot
   * @param {Object} meta - Additional metadata
   */
  slotStart(processId, slot, target, meta = {}) {
    if (this.shouldLog('info')) {
      const message = `Slot ${slot} started for process ${processId}, target: ${target}`;
      const slotMeta = {
        processId,
        slot,
        target,
        event: 'slot_start',
        ...meta
      };
      const formattedMessage = this.formatMessage('info', message, slotMeta);
      console.log(formattedMessage);
      this._writeToFile(formattedMessage);
    }
  }

  /**
   * Log slot progress update
   * @param {string} processId - Process ID
   * @param {number} current - Current slot
   * @param {number} target - Target slot
   * @param {Object} meta - Additional metadata
   */
  slotProgress(processId, current, target, meta = {}) {
    if (this.shouldLog('debug')) {
      const progress = ((current / target) * 100).toFixed(1);
      const message = `Slot progress: ${current}/${target} (${progress}%) for process ${processId}`;
      const slotMeta = {
        processId,
        current,
        target,
        progress: parseFloat(progress),
        event: 'slot_progress',
        ...meta
      };
      const formattedMessage = this.formatMessage('debug', message, slotMeta);
      console.log(formattedMessage);
      this._writeToFile(formattedMessage);
    }
  }

  /**
   * Log slot completion event
   * @param {string} processId - Process ID
   * @param {number} slot - Completed slot
   * @param {number} duration - Duration in milliseconds
   * @param {Object} meta - Additional metadata
   */
  slotComplete(processId, slot, duration, meta = {}) {
    if (this.shouldLog('info')) {
      const message = `Slot ${slot} completed for process ${processId} in ${duration}ms`;
      const slotMeta = {
        processId,
        slot,
        duration,
        event: 'slot_complete',
        ...meta
      };
      const formattedMessage = this.formatMessage('info', message, slotMeta);
      console.log(formattedMessage);
      this._writeToFile(formattedMessage);
    }
  }

  /**
   * Log slot error event
   * @param {string} processId - Process ID
   * @param {number} slot - Slot number
   * @param {Error} error - Error object
   * @param {Object} meta - Additional metadata
   */
  slotError(processId, slot, error, meta = {}) {
    if (this.shouldLog('error')) {
      const message = `Slot ${slot} error for process ${processId}: ${error.message}`;
      const slotMeta = {
        processId,
        slot,
        error: error.message,
        errorType: error.constructor.name,
        event: 'slot_error',
        ...meta
      };
      const formattedMessage = this.formatMessage('error', message, slotMeta);
      console.error(formattedMessage);
      this._writeToFile(formattedMessage);
    }
  }

  /**
   * Create a child logger with additional context
   * @param {Object} context - Additional context to include in all logs
   * @returns {Logger} Child logger instance
   */
  child(context) {
    const childLogger = new Logger({
      level: this.level,
      format: this.format,
      colors: this.colors,
      showTimestamp: this.showTimestamp,
      showProcessId: this.showProcessId,
      fileOutput: this.fileOutput,
      maxFileSize: this.maxFileSize,
      maxFiles: this.maxFiles,
      fileRotation: this.fileRotationEnabled
    });
    
    // Store context for use in formatMessage
    childLogger.context = { ...context };
    
    // Override formatMessage to include context
    const originalFormat = childLogger.formatMessage.bind(childLogger);
    childLogger.formatMessage = (level, message, meta = {}) => {
      const mergedMeta = { ...childLogger.context, ...meta };
      return originalFormat(level, message, mergedMeta);
    };
    
    return childLogger;
  }

  /**
   * Close file stream and cleanup resources
   */
  close() {
    if (this.fileStream) {
      this.fileStream.end();
      this.fileStream = null;
    }
  }

  /**
   * Get current file size and rotation info
   * @returns {Object} File statistics
   */
  getFileStats() {
    if (!this.fileOutput) return null;
    
    return {
      currentFile: this.fileOutput,
      currentSize: this.currentFileSize,
      maxSize: this.maxFileSize,
      rotationEnabled: this.fileRotationEnabled,
      maxFiles: this.maxFiles
    };
  }
}

// Create default logger instance
const defaultLogger = new Logger();

// Export both the class and default instance
module.exports = {
  Logger,
  logger: defaultLogger,
  LOG_LEVELS
};