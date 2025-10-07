/**
 * Main entry point for the hydrate-tokens library
 * This can be used as a programmatic API
 */

const { loadConfiguration } = require('./config');
const { Logger } = require('./utils/logger');
const { ErrorHandler } = require('./utils/errors');
const { TokenHydrator } = require('./hydrator');
const { ProgressManager } = require('./utils/progress');

/**
 * Hydrate tokens programmatically
 * @param {Object} options - Configuration options
 * @returns {Promise<Array<Object>>} Hydration results
 */
async function hydrateTokens(options = {}) {
  // Load configuration (will use defaults if no options provided)
  const config = { ...loadConfiguration(), ...options };
  
  // Initialize logger
  const logger = new Logger({
    level: config.output?.logLevel || 'info',
    format: config.output?.format || 'simple',
    colors: config.output?.colors !== false,
    showTimestamp: true
  });

  // Initialize error handler
  const errorHandler = new ErrorHandler(logger);

  // Initialize progress manager
  const progressManager = new ProgressManager({
    showProgressBars: config.output?.showProgress && config.output?.format === 'table',
    updateInterval: config.waiting?.interval || 2000
  });

  // Initialize hydrator
  const hydrator = new TokenHydrator(config, logger, errorHandler);

  try {
    // Hydrate tokens
    const results = await hydrator.hydrateTokens(config.processes || [], progressManager);
    
    return {
      success: true,
      results,
      summary: {
        total: results.length,
        successful: results.filter(r => r.success).length,
        failed: results.filter(r => !r.success).length
      }
    };
    
  } catch (error) {
    errorHandler.handle(error, { type: 'programmatic_api' });
    
    return {
      success: false,
      error: error.message,
      results: []
    };
  } finally {
    progressManager.stop();
  }
}

/**
 * Create a configured hydrator instance
 * @param {Object} config - Configuration object
 * @returns {Object} Configured hydrator instance
 */
function createHydrator(config = {}) {
  const logger = new Logger({
    level: config.output?.logLevel || 'info',
    format: config.output?.format || 'simple',
    colors: config.output?.colors !== false,
    showTimestamp: true
  });

  const errorHandler = new ErrorHandler(logger);
  const hydrator = new TokenHydrator(config, logger, errorHandler);
  
  return {
    hydrator,
    logger,
    errorHandler,
    config
  };
}

module.exports = {
  hydrateTokens,
  createHydrator,
  // Export classes for advanced usage
  TokenHydrator,
  Logger,
  ErrorHandler,
  ProgressManager,
  // Export utilities
  loadConfiguration
};