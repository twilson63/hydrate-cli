#!/usr/bin/env node

/**
 * Configuration examples for hydrate-tokens CLI
 * Demonstrates different ways to configure the tool
 */

const { loadConfiguration } = require('../src/config');
const fs = require('fs');
const path = require('path');

async function configurationExamples() {
  console.log('🔧 Configuration Examples for hydrate-tokens CLI\\n');
  
  // Example 1: CLI Arguments
  console.log('1️⃣  CLI Arguments Configuration:');
  console.log('Command: node src/cli.js --processes "proc1,proc2" --url "http://localhost:8734" --format json');
  console.log('');
  
  // Example 2: Environment Variables
  console.log('2️⃣  Environment Variables Configuration:');
  console.log('export HB_URL="http://localhost:8734"');
  console.log('export HB_PROCESSES="proc1,proc2,proc3"');
  console.log('export HB_FORMAT="table"');
  console.log('export HB_LOG_LEVEL="debug"');
  console.log('node src/cli.js');
  console.log('');
  
  // Example 3: Configuration File (JSON)
  console.log('3️⃣  JSON Configuration File:');
  const jsonConfig = {
    nodeUrl: 'http://localhost:8734',
    processes: ['process1', 'process2', 'process3'],
    waiting: {
      interval: 2000,
      adaptive: true,
      maxInterval: 10000,
      minInterval: 500
    },
    output: {
      format: 'simple',
      logLevel: 'info',
      showProgress: true,
      colors: true
    },
    retry: {
      maxAttempts: 3,
      backoff: 1000
    },
    environment: 'development'
  };
  
  console.log(JSON.stringify(jsonConfig, null, 2));
  console.log('');
  
  // Example 4: Configuration File (YAML)
  console.log('4️⃣  YAML Configuration File:');
  const yamlConfig = `nodeUrl: "http://localhost:8734"
processes:
  - "process1"
  - "process2"
  - "process3"

waiting:
  interval: 2000
  adaptive: true
  maxInterval: 10000
  minInterval: 500

output:
  format: "simple"
  logLevel: "info"
  showProgress: true
  colors: true

retry:
  maxAttempts: 3
  backoff: 1000

environment: "development"`;
  
  console.log(yamlConfig);
  console.log('');
  
  // Example 5: Mixed Configuration (CLI + Environment + File)
  console.log('5️⃣  Mixed Configuration Example:');
  console.log('# Base configuration in file');
  console.log('echo \'{"nodeUrl": "http://localhost:8734", "processes": ["base1", "base2"]}\' > config.json');
  console.log('');
  console.log('# Override with environment variables');
  console.log('export HB_PROCESSES="env1,env2"  # Overrides file processes');
  console.log('export HB_FORMAT="table"         # Overrides file format');
  console.log('');
  console.log('# Override with CLI arguments');
  console.log('node src/cli.js --url "https://custom.com" --log-level debug');
  console.log('');
  console.log('Result: CLI args take precedence over env vars, which take precedence over file config');
  console.log('');
  
  // Example 6: Environment-Specific Configurations
  console.log('6️⃣  Environment-Specific Configurations:');
  
  // Development
  console.log('Development Environment:');
  const devConfig = {
    nodeUrl: 'http://localhost:8734',
    processes: ['dev-process-1', 'dev-process-2'],
    output: {
      format: 'simple',
      logLevel: 'debug',
      showProgress: true,
      colors: true
    },
    waiting: {
      interval: 1000,
      adaptive: true
    }
  };
  console.log(JSON.stringify(devConfig, null, 2));
  console.log('');
  
  // Production
  console.log('Production Environment:');
  const prodConfig = {
    nodeUrl: 'https://ao-mainnet.com',
    processes: [], // Empty, will be set via env vars or CLI
    output: {
      format: 'json',
      logLevel: 'info',
      showProgress: false,
      colors: false
    },
    waiting: {
      interval: 5000,
      adaptive: true,
      maxInterval: 30000
    },
    retry: {
      maxAttempts: 5,
      backoff: 2000
    }
  };
  console.log(JSON.stringify(prodConfig, null, 2));
  console.log('');
  
  // Example 7: Dynamic Configuration Loading
  console.log('7️⃣  Dynamic Configuration Loading:');
  
  // Create temporary config files for demonstration
  const tempDir = path.join(__dirname, 'temp-configs');
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
  }
  
  // Create different config files
  const configs = {
    'development.json': devConfig,
    'production.json': prodConfig,
    'custom.yaml': yamlConfig
  };
  
  Object.entries(configs).forEach(([filename, config]) => {
    const ext = path.extname(filename);
    const filepath = path.join(tempDir, filename);
    
    if (ext === '.json') {
      fs.writeFileSync(filepath, JSON.stringify(config, null, 2));
    } else if (ext === '.yaml' || ext === '.yml') {
      fs.writeFileSync(filepath, config);
    }
    
    console.log(`Created ${filename}:`);
    console.log(`  Load with: node src/cli.js --config ${filepath}`);
  });
  
  console.log('\\n📋 Configuration Best Practices:');
  console.log('1. Use configuration files for base settings');
  console.log('2. Use environment variables for deployment-specific values');
  console.log('3. Use CLI arguments for one-off overrides');
  console.log('4. Keep sensitive data in environment variables, not files');
  console.log('5. Use different config files for different environments');
  console.log('6. Validate configuration before deployment');
  console.log('7. Document your configuration choices');
  
  // Cleanup
  console.log('\\n🧹 Cleaning up temporary files...');
  Object.keys(configs).forEach(filename => {
    const filepath = path.join(tempDir, filename);
    if (fs.existsSync(filepath)) {
      fs.unlinkSync(filepath);
    }
  });
  fs.rmdirSync(tempDir);
  
  console.log('\\n✅ Configuration examples completed!');
}

// Run the examples
if (require.main === module) {
  configurationExamples().catch(error => {
    console.error('Error running configuration examples:', error);
    process.exit(1);
  });
}

module.exports = { configurationExamples };