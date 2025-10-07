#!/usr/bin/env node

const { loadConfiguration, getConfigSummary } = require('./config');
const { Logger } = require('./utils/logger');
const { ErrorHandler } = require('./utils/errors');
const { TokenHydrator } = require('./hydrator');
const { ProgressManager } = require('./utils/progress');

/**
 * Main CLI application
 */
class HydrateTokensCLI {
  constructor() {
    this.config = null;
    this.logger = null;
    this.errorHandler = null;
    this.hydrator = null;
    this.progressManager = null;
  }

  /**
   * Initialize the CLI application
   */
  async initialize() {
    try {
      // Load configuration
      this.config = loadConfiguration();
      
      // Initialize logger
      this.logger = new Logger({
        level: this.config.output.logLevel,
        format: this.config.output.format,
        colors: this.config.output.colors,
        showTimestamp: true
      });

      // Initialize error handler
      this.errorHandler = new ErrorHandler(this.logger);

      // Log configuration summary
      this.logger.info(getConfigSummary(this.config));
      
      // Validate that we have processes to hydrate
      if (this.config.processes.length === 0) {
        throw new Error('No processes specified for hydration. Use --processes, HB_PROCESSES environment variable, or specify processes in config file.');
      }

      // Initialize progress manager
      this.progressManager = new ProgressManager({
        showProgressBars: this.config.output.showProgress && this.config.output.format === 'table',
        updateInterval: this.config.waiting.interval
      });

      // Initialize hydrator
      this.hydrator = new TokenHydrator(this.config, this.logger, this.errorHandler);

      // Setup graceful shutdown
      this.setupGracefulShutdown();

    } catch (error) {
      if (this.logger) {
        this.logger.error(`Failed to initialize CLI: ${error.message}`);
      } else {
        console.error(`Failed to initialize CLI: ${error.message}`);
      }
      process.exit(1);
    }
  }

  /**
   * Setup graceful shutdown handlers
   */
  setupGracefulShutdown() {
    const shutdown = async (signal) => {
      this.logger.info(`Received ${signal}, shutting down gracefully...`);
      
      if (this.hydrator) {
        this.hydrator.abort();
      }
      
      if (this.progressManager) {
        this.progressManager.stop();
      }
      
      // Log error summary if there were errors
      const errorSummary = this.errorHandler.getErrorSummary();
      if (errorSummary.totalErrors > 0) {
        this.logger.warn(`Total errors during execution: ${errorSummary.totalErrors}`);
      }
      
      process.exit(0);
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    
    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      this.logger.error(`Uncaught exception: ${error.message}`, { stack: error.stack });
      this.errorHandler.handle(error, { type: 'uncaughtException' });
      shutdown('uncaughtException');
    });

    process.on('unhandledRejection', (reason, promise) => {
      this.logger.error(`Unhandled rejection at: ${promise}, reason: ${reason}`);
      this.errorHandler.handle(new Error(`Unhandled rejection: ${reason}`), { type: 'unhandledRejection' });
      shutdown('unhandledRejection');
    });
  }

  /**
   * Run the hydration process
   */
  async run() {
    try {
      this.logger.info('Starting token hydration process...');
      
      // Initialize progress tracking
      if (this.config.output.showProgress && this.config.output.format === 'table') {
        this.progressManager.initializeProgressBar();
      }

      // Start hydration
      const startTime = Date.now();
      const results = await this.hydrator.hydrateTokens(
        this.config.processes,
        this.progressManager
      );
      
      const duration = Date.now() - startTime;
      
      // Stop progress tracking
      this.progressManager.stop();
      
      // Process results
      this.displayResults(results, duration);
      
      // Check for failures
      const failures = results.filter(r => !r.success);
      if (failures.length > 0) {
        this.logger.warn(`${failures.length} process(es) failed hydration`);
        
        if (this.config.output.format === 'json') {
          console.log(JSON.stringify({
            type: 'error_summary',
            failures: failures.map(f => ({
              token: f.token,
              error: f.error
            }))
          }, null, 2));
        }
      }
      
      // Display error summary if there were errors
      const errorSummary = this.errorHandler.getErrorSummary();
      if (errorSummary.totalErrors > 0) {
        this.displayErrorSummary(errorSummary);
      }
      
      // Exit with appropriate code
      const exitCode = failures.length > 0 ? 1 : 0;
      process.exit(exitCode);
      
    } catch (error) {
      this.logger.error(`Fatal error during hydration: ${error.message}`);
      this.errorHandler.handle(error, { type: 'fatal' });
      process.exit(1);
    }
  }

  /**
   * Display hydration results
   * @param {Array<Object>} results - Hydration results
   * @param {number} duration - Total duration in milliseconds
   */
  displayResults(results, duration) {
    const successful = results.filter(r => r.success);
    const failed = results.filter(r => !r.success);
    
    switch (this.config.output.format) {
      case 'json':
        console.log(JSON.stringify({
          type: 'hydration_results',
          summary: {
            total: results.length,
            successful: successful.length,
            failed: failed.length,
            duration: duration
          },
          results: results.map(r => ({
            token: r.token,
            name: r.name,
            success: r.success,
            target: r.target,
            iterations: r.iterations,
            duration: r.duration,
            error: r.error
          }))
        }, null, 2));
        break;
        
      case 'table':
        this.logger.info('\\n' + this.progressManager.formatSummary());
        this.logger.info(`\\nHydration completed in ${duration}ms`);
        this.logger.info(`Successful: ${successful.length}, Failed: ${failed.length}`);
        break;
        
      default: // simple
        this.logger.info(`\\nHydration completed in ${duration}ms`);
        this.logger.info(`Successful: ${successful.length}, Failed: ${failed.length}`);
        
        if (failed.length > 0) {
          this.logger.info('Failed processes:');
          failed.forEach(f => {
            this.logger.info(`  - ${f.token}: ${f.error}`);
          });
        }
        break;
    }
  }

  /**
   * Display error summary
   * @param {Object} errorSummary - Error summary from error handler
   */
  displayErrorSummary(errorSummary) {
    this.logger.info('\\n--- Error Summary ---');
    this.logger.info(`Total errors: ${errorSummary.totalErrors}`);
    
    if (Object.keys(errorSummary.errorsByType).length > 0) {
      this.logger.info('Errors by type:');
      Object.entries(errorSummary.errorsByType).forEach(([type, count]) => {
        this.logger.info(`  ${type}: ${count}`);
      });
    }
    
    if (Object.keys(errorSummary.errorsByCode).length > 0) {
      this.logger.info('Errors by code:');
      Object.entries(errorSummary.errorsByCode).forEach(([code, count]) => {
        this.logger.info(`  ${code}: ${count}`);
      });
    }
  }

  /**
   * Display help information
   */
  displayHelp() {
    console.log(`
Hydrate Tokens CLI v2.0.0

Usage: hydrate-tokens [options]

Options:
  -c, --config <path>           Configuration file path
  -p, --processes <processes>   Comma-separated process IDs
  -u, --url <url>               Target node URL
  -i, --interval <ms>             Waiting interval in milliseconds
  -f, --format <format>           Output format (simple|table|json)
  -l, --log-level <level>         Log level (debug|info|warn|error)
  --no-progress                   Disable progress indicators
  --no-colors                     Disable colored output
  -e, --environment <env>         Environment (development|staging|production)
  -h, --help                      Display help

Environment Variables:
  HB_URL                          Target node URL
  HB_PROCESSES                    Comma-separated process IDs
  HB_INTERVAL                     Waiting interval in milliseconds
  HB_FORMAT                       Output format
  HB_LOG_LEVEL                    Log level
  NODE_ENV                        Environment

Examples:
  # Basic usage with CLI args
  hydrate-tokens --processes "process1,process2,process3" --url "http://localhost:8734"

  # Using configuration file
  hydrate-tokens --config ./config.json

  # Using environment variables
  export HB_URL="http://localhost:8734"
  export HB_PROCESSES="process1,process2"
  hydrate-tokens

For more information, see the documentation at:
https://github.com/ao-network/hydrate-tokens-cli
    `);
  }
}

// Main execution
async function main() {
  const cli = new HydrateTokensCLI();
  
  // Check for help flag
  const args = process.argv.slice(2);
  if (args.includes('-h') || args.includes('--help')) {
    cli.displayHelp();
    process.exit(0);
  }
  
  await cli.initialize();
  await cli.run();
}

// Run the CLI
if (require.main === module) {
  main().catch(error => {
    console.error(`Fatal error: ${error.message}`);
    process.exit(1);
  });
}

module.exports = { HydrateTokensCLI };