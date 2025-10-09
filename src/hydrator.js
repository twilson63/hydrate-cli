const { retryWithBackoff, NetworkError, ProcessError } = require('./utils/errors');
const { ProcessProgress, SimpleProgress } = require('./utils/progress');
const { SlotLogger } = require('./utils/slotLogger');

  /**
   * Token hydrator class that handles the core hydration logic
   */
  class TokenHydrator {
    constructor(config, logger, errorHandler) {
      this.config = config;
      this.logger = logger;
      this.errorHandler = errorHandler;
      this.abortControllers = new Map();
      
      // Initialize slot logger if enabled in config
      this.slotLogger = null;
      if (config.slotLogging && config.slotLogging.enabled) {
        this.slotLogger = new SlotLogger({
          logger: this.logger,
          enabled: true,
          logFile: config.slotLogging.logFile || null,
          format: config.slotLogging.format || 'json',
          includeMetrics: config.slotLogging.includeMetrics !== false
        });
      }
    }

  /**
   * Fetch token information from SU router
   * @param {string} token - Token process ID
   * @returns {Promise<Object>} Token information
   */
  async fetchTokenInfo(token) {
    const controller = new AbortController();
    this.abortControllers.set(`info-${token}`, controller);

    try {
      const response = await retryWithBackoff(
        async () => {
          const res = await fetch(`https://su-router.ao-testnet.xyz/${token}/latest`, {
            signal: controller.signal,
            timeout: 20000
          });
          
          if (!res.ok) {
            throw new NetworkError(`Failed to fetch token info: HTTP ${res.status}`, {
              statusCode: res.status,
              token
            });
          }
          
          return res;
        },
        {
          maxAttempts: this.config.retry.maxAttempts,
          backoff: this.config.retry.backoff,
          onRetry: (error, attempt, delay) => {
            this.logger.warn(`Retrying token info fetch for ${token} (attempt ${attempt}, delay ${delay}ms)`, {
              token,
              attempt,
              delay
            });
            
            // Log retry attempt in slot logger if available
            if (this.slotLogger) {
              this.slotLogger.logRetry(token, 0, attempt, delay, {
                operation: 'fetchTokenInfo',
                error: error.message
              });
            }
          },
          shouldRetry: (error) => error instanceof NetworkError && error.details.statusCode >= 500
        }
      );

      const data = await response.json();
      
      // Extract nonce from assignment tags
      const nonce = data?.assignment?.tags?.find(t => t.name === 'Nonce')?.value || 0;
      const name = data?.assignment?.tags?.find(t => t.name === 'Name')?.value || token;
      
      return { nonce: parseInt(nonce), name };
    } catch (error) {
      if (error.name === 'AbortError') {
        throw new NetworkError(`Token info fetch aborted for ${token}`, { token });
      }
      throw error;
    } finally {
      this.abortControllers.delete(`info-${token}`);
    }
  }

  /**
   * Import process to the node
   * @param {string} token - Token process ID
   * @param {string} name - Token name
   * @param {number} nonce - Target nonce
   */
   async importProcess(token, name, nonce) {
     const threshold = this.config.slotThreshold || 300000;
     if (nonce <= threshold) {
       this.logger.debug(`Skipping import for ${token} - nonce ${nonce} <= ${threshold}`);
       return;
     }

    const controller = new AbortController();
    this.abortControllers.set(`import-${token}`, controller);

    try {
      this.logger.info(`Importing process ${token} (${name}), target: ${nonce}`);
      
      await retryWithBackoff(
        async () => {
          const response = await fetch(
            `${this.config.nodeUrl}/~genesis-wasm@1.0/import&process-id=${token}`,
            {
              signal: controller.signal,
              timeout: 30000
            }
          );
          
          if (!response.ok) {
            throw new NetworkError(`Process import failed: HTTP ${response.status}`, {
              statusCode: response.status,
              token,
              importFailed: true
            });
          }
          
          return response;
        },
        {
          maxAttempts: this.config.retry.maxAttempts,
          backoff: this.config.retry.backoff,
          onRetry: (error, attempt, delay) => {
            this.logger.warn(`Retrying process import for ${token} (attempt ${attempt})`, {
              token,
              attempt,
              delay
            });
          }
        }
      );
      
      this.logger.success(`Process ${token} imported successfully`);
    } catch (error) {
      throw new ProcessError(`Failed to import process ${token}`, token, {
        importFailed: true,
        originalError: error.message
      });
    } finally {
      this.abortControllers.delete(`import-${token}`);
    }
  }

  /**
   * Trigger cron for the process
   * @param {string} token - Token process ID
   * @param {string} cronType - Type of cron operation ('once' or 'every')
   */
  async triggerCron(token, cronType = 'once') {
    const controller = new AbortController();
    this.abortControllers.set(`cron-${token}`, controller);

    try {
      const cronPath = `${token}~process@1.0/now`;
      const url = cronType === 'once' 
        ? `${this.config.nodeUrl}/~cron@1.0/once?cron-path=${cronPath}`
        : `${this.config.nodeUrl}/~cron@1.0/every?interval=5-minutes&cron-path=${cronPath}`;

      this.logger.debug(`Triggering ${cronType} cron for ${token}`);
      
      await retryWithBackoff(
        async () => {
          const response = await fetch(url, {
            signal: controller.signal,
            timeout: 15000
          });
          
          if (!response.ok) {
            throw new NetworkError(`Cron trigger failed: HTTP ${response.status}`, {
              statusCode: response.status,
              token,
              cronFailed: true
            });
          }
          
          return response;
        },
        {
          maxAttempts: this.config.retry.maxAttempts,
          backoff: this.config.retry.backoff,
          onRetry: (error, attempt, delay) => {
            this.logger.warn(`Retrying cron trigger for ${token} (attempt ${attempt})`, {
              token,
              attempt,
              delay
            });
          }
        }
      );
      
      this.logger.debug(`Cron ${cronType} triggered successfully for ${token}`);
    } catch (error) {
      throw new ProcessError(`Failed to trigger cron for process ${token}`, token, {
        cronFailed: true,
        cronType,
        originalError: error.message
      });
    } finally {
      this.abortControllers.delete(`cron-${token}`);
    }
  }

  /**
   * Get current slot for a process
   * @param {string} token - Token process ID
   * @returns {Promise<number>} Current slot number
   */
  async getCurrentSlot(token) {
    const controller = new AbortController();
    this.abortControllers.set(`slot-${token}`, controller);

    try {
      const response = await retryWithBackoff(
        async () => {
          const res = await fetch(
            `${this.config.nodeUrl}/${token}~process@1.0/compute/at-slot`,
            {
              signal: controller.signal,
              timeout: 10000
            }
          );
          
          if (!res.ok) {
            throw new NetworkError(`Failed to get current slot: HTTP ${res.status}`, {
              statusCode: res.status,
              token
            });
          }
          
          return res;
        },
        {
          maxAttempts: this.config.retry.maxAttempts,
          backoff: this.config.retry.backoff,
          shouldRetry: (error) => error instanceof NetworkError && error.details.statusCode >= 500
        }
      );

      const slotText = await response.text();
      return parseInt(slotText);
    } catch (error) {
      if (error.name === 'AbortError') {
        throw new NetworkError(`Slot check aborted for ${token}`, { token });
      }
      throw error;
    } finally {
      this.abortControllers.delete(`slot-${token}`);
    }
  }

  /**
   * Hydrate a single token process
   * @param {string} token - Token process ID
   * @param {Object} progressTracker - Progress tracking object
   * @returns {Promise<Object>} Hydration result
   */
  async hydrateToken(token, progressTracker) {
    const startTime = Date.now();
    const processLogger = this.logger.child({ processId: token });
    
    try {
      processLogger.info(`Starting hydration for process ${token}`);
      
      // Initialize slot logging for this process if enabled
      if (this.slotLogger) {
        this.slotLogger.startSlot(token, 0, 0, {
          operation: 'hydration_start',
          timestamp: new Date().toISOString()
        });
      }
      
      // Fetch token information
      processLogger.debug('Fetching token information');
      const { nonce, name } = await this.fetchTokenInfo(token);
      const target = parseInt(nonce);
      
      processLogger.info(`Token ${token} (${name}) - Target: ${target}`);
      
      // Add process to progress tracker
      const progress = progressTracker.addProcess(token, name, target, {
        adaptive: this.config.waiting.adaptive,
        minInterval: this.config.waiting.minInterval,
        maxInterval: this.config.waiting.maxInterval
      });

      // Import process if needed
      await this.importProcess(token, name, target);
      
      // Trigger initial cron
      await this.triggerCron(token, 'once');
      
      // Wait for process to reach target slot
      let currentSlot = 0;
      let iterations = 0;
      let lastLoggedSlot = 0;
      
      while (currentSlot < target) {
        try {
          currentSlot = await this.getCurrentSlot(token);
          progress.update(currentSlot);
          
          // Log slot progress if changed
          if (currentSlot !== lastLoggedSlot && this.slotLogger) {
            this.slotLogger.updateProgress(token, currentSlot, target, {
              iteration: iterations,
              interval: progress.getNextInterval()
            });
            lastLoggedSlot = currentSlot;
          }
          
          if (this.config.output.format === 'simple') {
            processLogger.info(progress.format());
          }
          
          progressTracker.updateProgressBar(token);
          
          if (currentSlot >= target) {
            break;
          }
          
          // Calculate next polling interval
          const nextInterval = progress.getNextInterval();
          processLogger.debug(`Waiting ${nextInterval}ms before next check`);
          
          await new Promise(resolve => setTimeout(resolve, nextInterval));
          iterations++;
          
        } catch (error) {
          if (error instanceof NetworkError) {
            processLogger.warn(`Network error during slot check: ${error.message}`);
            
            // Log slot error in slot logger if available
            if (this.slotLogger) {
              this.slotLogger.logSlotError(token, currentSlot, error, {
                iteration: iterations,
                operation: 'slot_check'
              });
            }
            
            // Continue with longer interval on network errors
            await new Promise(resolve => setTimeout(resolve, this.config.waiting.maxInterval));
          } else {
            throw error;
          }
        }
      }
      
      // Final wait and setup recurring cron
      processLogger.info(`Reached target for process ${token} (${name}), setting up recurring cron`);
      
      // Log final slot completion
      if (this.slotLogger) {
        this.slotLogger.completeSlot(token, target, {
          totalIterations: iterations,
          operation: 'target_reached'
        });
      }
      
      await new Promise(resolve => setTimeout(resolve, 10000));
      
      await this.triggerCron(token, 'every');
      
      const duration = Date.now() - startTime;
      processLogger.success(`Hydration completed for process ${token} (${name}) in ${duration}ms`);
      
      return {
        success: true,
        token,
        name,
        target,
        iterations,
        duration
      };
      
    } catch (error) {
      const duration = Date.now() - startTime;
      
      // Log error in slot logger if available
      if (this.slotLogger) {
        this.slotLogger.logSlotError(token, 0, error, {
          duration,
          operation: 'hydration_failed'
        });
      }
      
      this.errorHandler.handle(error, { 
        processId: token, 
        duration,
        operation: 'hydrateToken' 
      });
      
      return {
        success: false,
        token,
        error: error.message,
        duration
      };
    }
  }

  /**
   * Hydrate multiple token processes
   * @param {Array<string>} tokens - Array of token process IDs
   * @param {Object} progressTracker - Progress tracking object
   * @returns {Promise<Array<Object>>} Array of hydration results
   */
  async hydrateTokens(tokens, progressTracker) {
    this.logger.info(`Starting hydration for ${tokens.length} processes`);
    
    const results = [];
    
    // Process tokens sequentially to avoid overwhelming the node
    for (const token of tokens) {
      const result = await this.hydrateToken(token, progressTracker);
      results.push(result);
      
      // Small delay between processes
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    return results;
  }

  /**
   * Abort all ongoing operations
   */
  abort() {
    this.logger.info('Aborting all operations...');
    
    for (const [key, controller] of this.abortControllers) {
      controller.abort();
      this.logger.debug(`Aborted operation: ${key}`);
    }
    
    this.abortControllers.clear();
  }

  /**
   * Cleanup resources including slot logger
   */
  cleanup() {
    this.logger.info('Cleaning up hydrator resources...');
    
    // Close slot logger if it exists
    if (this.slotLogger) {
      this.slotLogger.close();
      this.logger.debug('Slot logger closed');
    }
    
    // Close main logger file stream if it exists
    if (this.logger && this.logger.close) {
      this.logger.close();
      this.logger.debug('Main logger file stream closed');
    }
  }
}

module.exports = { TokenHydrator };