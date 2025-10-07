#!/usr/bin/env node

/**
 * Advanced usage example for hydrate-tokens CLI
 * Demonstrates custom configuration, error handling, and progress monitoring
 */

const { createHydrator, ProgressManager, Logger } = require('../src/index');

async function advancedExample() {
  console.log('🚀 Starting advanced hydration example...');
  
  // Create a custom logger with detailed output
  const logger = new Logger({
    level: 'debug',
    format: 'simple',
    colors: true,
    showTimestamp: true,
    showProcessId: true
  });
  
  try {
    // Create a fully configured hydrator instance
    const { hydrator, errorHandler, config } = createHydrator({
      nodeUrl: 'http://localhost:8734',
      processes: [
        'advanced-process-1',
        'advanced-process-2',
        'advanced-process-3'
      ],
      waiting: {
        interval: 1500,
        adaptive: true,
        maxInterval: 8000,
        minInterval: 500
      },
      output: {
        format: 'table',
        logLevel: 'debug',
        showProgress: true,
        colors: true
      },
      retry: {
        maxAttempts: 4,
        backoff: 1200
      },
      environment: 'development'
    });
    
    logger.info('Configuration loaded successfully');
    logger.debug('Full configuration:', config);
    
    // Create a progress manager with custom settings
    const progressManager = new ProgressManager({
      showProgressBars: true,
      updateInterval: 500
    });
    
    // Initialize progress tracking
    progressManager.initializeProgressBar();
    logger.info('Progress tracking initialized');
    
    // Simulate some progress updates (in real usage, this would be automatic)
    const simulateProgress = () => {
      const processes = config.processes;
      let updateCount = 0;
      
      const interval = setInterval(() => {
        if (updateCount >= 10) {
          clearInterval(interval);
          return;
        }
        
        processes.forEach((processId, index) => {
          const current = Math.floor(Math.random() * 100) + (updateCount * 100);
          const target = 1000;
          
          progressManager.updateProcess(processId, Math.min(current, target));
          progressManager.updateProgressBar(processId);
        });
        
        updateCount++;
      }, 1000);
    };
    
    // Start simulation (remove this in real usage)
    simulateProgress();
    
    // Perform hydration
    logger.step('Starting hydration process', 1, 3);
    const results = await hydrator.hydrateTokens(
      config.processes,
      progressManager
    );
    
    logger.step('Processing results', 2, 3);
    
    // Stop progress tracking
    progressManager.stop();
    
    // Process and display results
    console.log('\\n📊 Detailed Results:');
    results.forEach((result, index) => {
      console.log(`\\n--- Process ${index + 1} ---`);
      console.log(`Token: ${result.token}`);
      console.log(`Name: ${result.name}`);
      console.log(`Success: ${result.success ? '✅' : '❌'}`);
      console.log(`Target: ${result.target}`);
      console.log(`Iterations: ${result.iterations}`);
      console.log(`Duration: ${result.duration}ms`);
      
      if (result.error) {
        console.log(`Error: ${result.error}`);
      }
    });
    
    logger.step('Generating summary', 3, 3);
    
    // Display summary statistics
    console.log('\\n📈 Summary Statistics:');
    const successful = results.filter(r => r.success).length;
    const failed = results.filter(r => !r.success).length;
    const totalDuration = results.reduce((sum, r) => sum + r.duration, 0);
    const avgDuration = Math.round(totalDuration / results.length);
    
    console.log(`Total Processes: ${results.length}`);
    console.log(`Successful: ${successful} ✅`);
    console.log(`Failed: ${failed} ❌`);
    console.log(`Total Duration: ${totalDuration}ms`);
    console.log(`Average Duration: ${avgDuration}ms`);
    
    // Display error summary if there were errors
    const errorSummary = errorHandler.getErrorSummary();
    if (errorSummary.totalErrors > 0) {
      console.log('\\n⚠️  Error Summary:');
      console.log(`Total Errors: ${errorSummary.totalErrors}`);
      
      Object.entries(errorSummary.errorsByType).forEach(([type, count]) => {
        console.log(`  ${type}: ${count}`);
      });
      
      // Export error log
      const errorLogJson = errorHandler.exportErrorLog('json');
      console.log('\\n📋 Error Log (JSON):');
      console.log(errorLogJson);
    }
    
    // Display final progress summary
    console.log('\\n📊 Progress Summary:');
    console.log(progressManager.formatSummary());
    
    logger.success('Advanced hydration example completed successfully!');
    
  } catch (error) {
    logger.error('Advanced example failed:', error.message);
    
    // Handle different error types
    if (error.name === 'ConfigurationError') {
      logger.info('Tip: Check your configuration settings');
    } else if (error.name === 'NetworkError') {
      logger.info('Tip: Check your network connection and node URL');
    } else if (error.name === 'ValidationError') {
      logger.info('Tip: Check your input data and process IDs');
    }
    
    process.exit(1);
  }
}

// Run the example
if (require.main === module) {
  advancedExample().catch(error => {
    console.error('Unhandled error:', error);
    process.exit(1);
  });
}

module.exports = { advancedExample };