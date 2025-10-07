const chalk = require('chalk');

// Log levels hierarchy
const LOG_LEVELS = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3
};

/**
 * Structured logger with multiple output formats
 */
class Logger {
  constructor(options = {}) {
    this.level = options.level || 'info';
    this.format = options.format || 'simple';
    this.colors = options.colors !== false;
    this.showTimestamp = options.showTimestamp !== false;
    this.showProcessId = options.showProcessId || false;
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
      
      case 'simple':
        const parts = [];
        if (timestamp) parts.push(chalk.gray(`[${timestamp}]`));
        parts.push(levelStr);
        if (this.showProcessId && meta.processId) {
          parts.push(chalk.cyan(`[${meta.processId}]`));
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
      console.log(this.formatMessage('debug', message, meta));
    }
  }

  /**
   * Log an info message
   * @param {string} message - Log message
   * @param {Object} meta - Additional metadata
   */
  info(message, meta = {}) {
    if (this.shouldLog('info')) {
      console.log(this.formatMessage('info', message, meta));
    }
  }

  /**
   * Log a warning message
   * @param {string} message - Log message
   * @param {Object} meta - Additional metadata
   */
  warn(message, meta = {}) {
    if (this.shouldLog('warn')) {
      console.warn(this.formatMessage('warn', message, meta));
    }
  }

  /**
   * Log an error message
   * @param {string} message - Log message
   * @param {Object} meta - Additional metadata
   */
  error(message, meta = {}) {
    if (this.shouldLog('error')) {
      console.error(this.formatMessage('error', message, meta));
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
      console.log(this.formatMessage('info', successMessage, meta));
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
      console.log(this.formatMessage('info', coloredMessage, meta));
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
      showProcessId: this.showProcessId
    });
    
    // Store context for use in formatMessage
    childLogger.context = context;
    
    // Override formatMessage to include context
    const originalFormat = childLogger.formatMessage.bind(childLogger);
    childLogger.formatMessage = (level, message, meta = {}) => {
      return originalFormat(level, message, { ...childLogger.context, ...meta });
    };
    
    return childLogger;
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