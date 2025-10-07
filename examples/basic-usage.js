#!/usr/bin/env node

/**
 * Basic usage example for hydrate-tokens CLI
 * Demonstrates simple programmatic usage
 */

const { hydrateTokens } = require('../src/index');

async function basicExample() {
  console.log('🚀 Starting basic hydration example...');
  
  try {
    const result = await hydrateTokens({
      nodeUrl: 'http://localhost:8734',
      processes: [
        'process1',
        'process2', 
        'process3'
      ],
      output: {
        format: 'simple',
        logLevel: 'info',
        showProgress: true,
        colors: true
      },
      waiting: {
        interval: 2000,
        adaptive: true
      }
    });
    
    console.log('\\n📊 Results Summary:');
    console.log(`✅ Successful: ${result.summary.successful}`);
    console.log(`❌ Failed: ${result.summary.failed}`);
    console.log(`📈 Total: ${result.summary.total}`);
    
    // Show individual results
    result.results.forEach(res => {
      if (res.success) {
        console.log(`✅ ${res.token} (${res.name}) - Completed in ${res.duration}ms`);
      } else {
        console.log(`❌ ${res.token} - Failed: ${res.error}`);
      }
    });
    
  } catch (error) {
    console.error('💥 Error:', error.message);
    process.exit(1);
  }
}

// Run the example
if (require.main === module) {
  basicExample().catch(error => {
    console.error('Unhandled error:', error);
    process.exit(1);
  });
}

module.exports = { basicExample };