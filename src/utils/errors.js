/**
 * Custom error classes for hydrate-tokens CLI
 */

class HydrateTokensError extends Error {
  constructor(message, code, details = {}) {
    super(message);
    this.name = 'HydrateTokensError';
    this.code = code;
    this.details = details;
    this.timestamp = new Date().toISOString();
  }

  toJSON() {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      details: this.details,
      timestamp: this.timestamp,
      stack: this.stack
    };
  }
}

class ConfigurationError extends HydrateTokensError {
  constructor(message, details = {}) {
    super(message, 'CONFIG_ERROR', details);
    this.name = 'ConfigurationError';
  }
}

class NetworkError extends HydrateTokensError {
  constructor(message, details = {}) {
    super(message, 'NETWORK_ERROR', details);
    this.name = 'NetworkError';
  }
}

class ValidationError extends HydrateTokensError {
  constructor(message, details = {}) {
    super(message, 'VALIDATION_ERROR', details);
    this.name = 'ValidationError';
  }
}

class ProcessError extends HydrateTokensError {
  constructor(message, processId, details = {}) {
    super(message, 'PROCESS_ERROR', { processId, ...details });
    this.name = 'ProcessError';
    this.processId = processId;
  }
}

/**
 * Error handler for the application
 */
class ErrorHandler {
  constructor(logger) {
    this.logger = logger;
    this.errorLog = [];
  }

  /**
   * Handle an error
   * @param {Error} error - Error to handle
   * @param {Object} context - Additional context
   */
  handle(error, context = {}) {
    this.errorLog.push({
      error: error.toJSON ? error.toJSON() : {
        name: error.name,
        message: error.message,
        stack: error.stack
      },
      context,
      timestamp: new Date().toISOString()
    });

    // Log the error
    if (error instanceof HydrateTokensError) {
      this.logger.error(`${error.name}: ${error.message}`, {
        code: error.code,
        details: error.details,
        ...context
      });
    } else {
      this.logger.error(`Unexpected error: ${error.message}`, {
        name: error.name,
        stack: error.stack,
        ...context
      });
    }

    // Handle specific error types
    if (error instanceof ConfigurationError) {
      this.handleConfigurationError(error);
    } else if (error instanceof NetworkError) {
      this.handleNetworkError(error);
    } else if (error instanceof ValidationError) {
      this.handleValidationError(error);
    } else if (error instanceof ProcessError) {
      this.handleProcessError(error);
    }
  }

  /**
   * Handle configuration errors
   * @param {ConfigurationError} error - Configuration error
   */
  handleConfigurationError(error) {
    this.logger.error('Configuration error occurred. Please check your configuration.');
    
    if (error.details.missingFile) {
      this.logger.info('Tip: Create a configuration file or use command-line arguments.');
    } else if (error.details.validationErrors) {
      this.logger.info('Tip: Fix the validation errors in your configuration.');
    }
  }

  /**
   * Handle network errors
   * @param {NetworkError} error - Network error
   */
  handleNetworkError(error) {
    this.logger.error('Network error occurred. Please check your connection and node URL.');
    
    if (error.details.statusCode) {
      this.logger.info(`Tip: HTTP ${error.details.statusCode} - Check if the node is running and accessible.`);
    } else if (error.details.timeout) {
      this.logger.info('Tip: Connection timeout - The node might be overloaded or unreachable.');
    }
  }

  /**
   * Handle validation errors
   * @param {ValidationError} error - Validation error
   */
  handleValidationError(error) {
    this.logger.error('Validation error occurred. Please check your input data.');
    
    if (error.details.field) {
      this.logger.info(`Tip: Invalid value for field '${error.details.field}'.`);
    }
  }

  /**
   * Handle process-specific errors
   * @param {ProcessError} error - Process error
   */
  handleProcessError(error) {
    this.logger.error(`Process ${error.processId} encountered an error.`);
    
    if (error.details.importFailed) {
      this.logger.info('Tip: Process import failed - Check if the process ID is valid.');
    } else if (error.details.cronFailed) {
      this.logger.info('Tip: Cron setup failed - The process might not support cron operations.');
    }
  }

  /**
   * Get error summary
   * @returns {Object} Error summary
   */
  getErrorSummary() {
    const totalErrors = this.errorLog.length;
    const errorsByType = {};
    const errorsByCode = {};

    this.errorLog.forEach(entry => {
      const error = entry.error;
      const type = error.name || 'UnknownError';
      const code = error.code || 'UNKNOWN';
      
      errorsByType[type] = (errorsByType[type] || 0) + 1;
      errorsByCode[code] = (errorsByCode[code] || 0) + 1;
    });

    return {
      totalErrors,
      errorsByType,
      errorsByCode,
      recentErrors: this.errorLog.slice(-5)
    };
  }

  /**
   * Export error log
   * @param {string} format - Export format (json, csv)
   * @returns {string} Formatted error log
   */
  exportErrorLog(format = 'json') {
    switch (format) {
      case 'json':
        return JSON.stringify(this.errorLog, null, 2);
      
      case 'csv':
        const headers = ['Timestamp', 'Error Type', 'Error Code', 'Message', 'Details'];
        const rows = this.errorLog.map(entry => [
          entry.timestamp,
          entry.error.name || 'Unknown',
          entry.error.code || 'UNKNOWN',
          entry.error.message,
          JSON.stringify(entry.error.details || {})
        ]);
        return [headers, ...rows].map(row => row.join(',')).join('\n');
      
      default:
        throw new Error(`Unsupported export format: ${format}`);
    }
  }

  /**
   * Clear error log
   */
  clear() {
    this.errorLog = [];
  }
}

/**
 * Retry utility with exponential backoff
 * @param {Function} fn - Function to retry
 * @param {Object} options - Retry options
 * @returns {Promise} Result of the function
 */
async function retryWithBackoff(fn, options = {}) {
  const {
    maxAttempts = 3,
    backoff = 1000,
    maxBackoff = 30000,
    onRetry = null,
    shouldRetry = () => true
  } = options;

  let lastError;
  
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      
      if (attempt === maxAttempts || !shouldRetry(error)) {
        throw error;
      }

      const delay = Math.min(backoff * Math.pow(2, attempt - 1), maxBackoff);
      
      if (onRetry) {
        onRetry(error, attempt, delay);
      }

      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw lastError;
}

/**
 * Validate process ID format
 * @param {string} processId - Process ID to validate
 * @returns {boolean} Whether the process ID is valid
 */
function validateProcessId(processId) {
  // Basic validation - can be extended based on actual AO process ID format
  return typeof processId === 'string' && 
         processId.length > 0 && 
         processId.length <= 256 &&
         /^[a-zA-Z0-9_-]+$/.test(processId);
}

/**
 * Validate URL format
 * @param {string} url - URL to validate
 * @returns {boolean} Whether the URL is valid
 */
function validateUrl(url) {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

module.exports = {
  HydrateTokensError,
  ConfigurationError,
  NetworkError,
  ValidationError,
  ProcessError,
  ErrorHandler,
  retryWithBackoff,
  validateProcessId,
  validateUrl
};