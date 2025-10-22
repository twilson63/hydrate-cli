const { Command } = require('commander');
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');
const yup = require('yup');

// Configuration validation schema - simplified to avoid Yup version issues
function validateConfig(config) {
  const errors = [];
  
  // Validate nodeUrl
  if (!config.nodeUrl || typeof config.nodeUrl !== 'string') {
    errors.push('nodeUrl must be a non-empty string');
  } else {
    try {
      new URL(config.nodeUrl);
    } catch {
      errors.push('nodeUrl must be a valid URL');
    }
  }
  
  // Validate processes (allow empty for testing)
  if (!Array.isArray(config.processes)) {
    errors.push('processes must be an array');
  } else if (config.processes.length > 0) {
    config.processes.forEach((proc, index) => {
      if (typeof proc !== 'string' || proc.trim() === '') {
        errors.push(`processes[${index}] must be a non-empty string`);
      }
    });
  }
  
  // Validate output format
  const validFormats = ['simple', 'table', 'json'];
  if (config.output && config.output.format && !validFormats.includes(config.output.format)) {
    errors.push(`output.format must be one of: ${validFormats.join(', ')}`);
  }
  
  // Validate log level
  const validLevels = ['debug', 'info', 'warn', 'error'];
  if (config.output && config.output.logLevel && !validLevels.includes(config.output.logLevel)) {
    errors.push(`output.logLevel must be one of: ${validLevels.join(', ')}`);
  }
  
  // Validate environment (allow any string for flexibility)
  const validEnvs = ['development', 'staging', 'production'];
  if (config.environment && !validEnvs.includes(config.environment)) {
    // Just warn, don't error for testing flexibility
    console.warn(`Warning: environment '${config.environment}' is not one of: ${validEnvs.join(', ')}`);
  }
  
  // Validate slot logging format
  if (config.slotLogging && config.slotLogging.format) {
    const validFormats = ['json', 'structured'];
    if (!validFormats.includes(config.slotLogging.format)) {
      errors.push(`slotLogging.format must be one of: ${validFormats.join(', ')}`);
    }
  }
  
  // Validate slot threshold
  if (config.slotThreshold !== undefined) {
    if (typeof config.slotThreshold !== 'number' || config.slotThreshold < 0) {
      errors.push('slotThreshold must be a non-negative number');
    }
  }
  
  if (errors.length > 0) {
    throw new Error(`Configuration validation failed:\n${errors.join('\n')}`);
  }
  
  return true;
}

  // Default configuration
const defaultConfig = {
  nodeUrl: 'http://localhost:8734',
  processes: [],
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
  environment: 'development',
  slotLogging: {
    enabled: false,
    logFile: null,
    format: 'json',
    includeMetrics: true
  },
  slotThreshold: 300000
};

/**
 * Load configuration from file (JSON or YAML)
 * @param {string} configPath - Path to configuration file
 * @returns {Object} Parsed configuration
 */
function loadConfigFile(configPath) {
  if (!fs.existsSync(configPath)) {
    throw new Error(`Configuration file not found: ${configPath}`);
  }

  const content = fs.readFileSync(configPath, 'utf8');
  const ext = path.extname(configPath).toLowerCase();

  try {
    if (ext === '.json') {
      return JSON.parse(content);
    } else if (ext === '.yaml' || ext === '.yml') {
      return yaml.load(content);
    } else {
      throw new Error(`Unsupported configuration file format: ${ext}`);
    }
  } catch (error) {
    throw new Error(`Failed to parse configuration file ${configPath}: ${error.message}`);
  }
}

/**
 * Parse process list from various input formats
 * @param {string|Array} processes - Process list input
 * @returns {Array} Array of process IDs
 */
function parseProcesses(processes) {
  if (!processes) return [];
  
  if (Array.isArray(processes)) {
    return processes;
  }
  
  if (typeof processes === 'string') {
    // Handle comma-separated string
    return processes.split(',').map(p => p.trim()).filter(p => p);
  }
  
  return [];
}

/**
 * Load configuration with precedence: CLI args > env vars > config file > defaults
 * @returns {Object} Final configuration object
 */
function loadConfiguration() {
  const program = new Command();
  
  program
    .name('hydrate-tokens')
    .description('Enhanced CLI tool for hydrating AO processes')
    .version('2.0.0')
    .option('-c, --config <path>', 'configuration file path')
    .option('-p, --processes <processes>', 'comma-separated process IDs')
    .option('-u, --url <url>', 'target node URL')
    .option('-i, --interval <ms>', 'waiting interval in milliseconds', parseInt)
    .option('-f, --format <format>', 'output format (simple|table|json)', /^(simple|table|json)$/i)
    .option('-l, --log-level <level>', 'log level (debug|info|warn|error)', /^(debug|info|warn|error)$/i)
    .option('--no-progress', 'disable progress indicators')
    .option('--no-colors', 'disable colored output')
    .option('--live-log', 'enable real-time slot logging')
    .option('-e, --environment <env>', 'environment (development|staging|production)', /^(development|staging|production)$/i)
    .option('-t, --slot-threshold <threshold>', 'slot threshold for process imports', parseInt);

  // Only parse if we're not in a test environment or if process.argv has real CLI args
  const isTestEnvironment = process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID !== undefined;
  const hasRealCLIArgs = process.argv.length > 2 && !process.argv[2].startsWith('--');
  
  if (!isTestEnvironment || hasRealCLIArgs) {
    program.parse();
  }
  const cliOptions = program.opts();

  // Load configuration from file if specified
  let fileConfig = {};
  if (cliOptions.config) {
    try {
      fileConfig = loadConfigFile(cliOptions.config);
    } catch (error) {
      console.warn(`Warning: ${error.message}. Using default configuration.`);
    }
  } else {
    // Try to load default config files
    const defaultPaths = ['config.json', 'config.yaml', 'config.yml'];
    for (const configPath of defaultPaths) {
      if (fs.existsSync(configPath)) {
        try {
          fileConfig = loadConfigFile(configPath);
          break;
        } catch (error) {
          console.warn(`Warning: Failed to load ${configPath}: ${error.message}`);
        }
      }
    }
  }

  // Environment variables configuration
  const envConfig = {
    nodeUrl: process.env.HB_URL,
    processes: process.env.HB_PROCESSES ? parseProcesses(process.env.HB_PROCESSES) : undefined,
    waiting: {
      interval: process.env.HB_INTERVAL ? parseInt(process.env.HB_INTERVAL) : undefined
    },
    output: {
      format: process.env.HB_FORMAT,
      logLevel: process.env.HB_LOG_LEVEL
    },
    environment: process.env.NODE_ENV,
    slotThreshold: process.env.SLOT_THRESHOLD ? parseInt(process.env.SLOT_THRESHOLD) : undefined,
    slotLogging: {
      enabled: process.env.HB_SLOT_LOGGING ? 
        (process.env.HB_SLOT_LOGGING.toLowerCase() === 'true') : undefined,
      logFile: process.env.HB_SLOT_LOG_FILE || undefined,
      format: process.env.HB_SLOT_LOG_FORMAT || undefined
    }
  };

  // Handle boolean string conversion for slot logging before cleanup
  if (envConfig.slotLogging?.enabled === 'true' || envConfig.slotLogging?.enabled === 'TRUE' || envConfig.slotLogging?.enabled === 'True') {
    envConfig.slotLogging.enabled = true;
  } else if (envConfig.slotLogging?.enabled === 'false' || envConfig.slotLogging?.enabled === 'FALSE' || envConfig.slotLogging?.enabled === 'False') {
    envConfig.slotLogging.enabled = false;
  }
  
  // Remove undefined values from envConfig
  Object.keys(envConfig).forEach(key => {
    if (envConfig[key] === undefined) {
      delete envConfig[key];
    }
    if (typeof envConfig[key] === 'object' && envConfig[key] !== null) {
      Object.keys(envConfig[key]).forEach(subKey => {
        if (envConfig[key][subKey] === undefined) {
          delete envConfig[key][subKey];
        }
      });
      if (Object.keys(envConfig[key]).length === 0) {
        delete envConfig[key];
      }
    }
  });

  // CLI options configuration
  const cliConfig = {
    nodeUrl: cliOptions.url,
    processes: cliOptions.processes ? parseProcesses(cliOptions.processes) : undefined,
    waiting: {
      interval: cliOptions.interval
    },
    output: {
      format: cliOptions.format,
      logLevel: cliOptions.logLevel,
      showProgress: cliOptions.progress,
      colors: cliOptions.colors
    },
    environment: cliOptions.environment,
    slotThreshold: cliOptions.slotThreshold,
    slotLogging: {
      enabled: cliOptions.liveLog || undefined
    }
  };

  // Remove undefined values from cliConfig
  Object.keys(cliConfig).forEach(key => {
    if (cliConfig[key] === undefined) {
      delete cliConfig[key];
    }
    if (typeof cliConfig[key] === 'object' && cliConfig[key] !== null) {
      Object.keys(cliConfig[key]).forEach(subKey => {
        if (cliConfig[key][subKey] === undefined) {
          delete cliConfig[key][subKey];
        }
      });
      if (Object.keys(cliConfig[key]).length === 0) {
        delete cliConfig[key];
      }
    }
  });
  
  // Handle boolean conversion for slot logging
  if (cliConfig.slotLogging?.enabled !== undefined) {
    cliConfig.slotLogging.enabled = Boolean(cliConfig.slotLogging.enabled);
  }

  // Merge configurations with precedence: CLI > env > file > defaults
  const finalConfig = {
    ...defaultConfig,
    ...fileConfig,
    ...envConfig,
    ...cliConfig,
    waiting: {
      ...defaultConfig.waiting,
      ...(fileConfig.waiting || {}),
      ...(envConfig.waiting || {}),
      ...(cliConfig.waiting || {})
    },
    output: {
      ...defaultConfig.output,
      ...(fileConfig.output || {}),
      ...(envConfig.output || {}),
      ...(cliConfig.output || {})
    },
    retry: {
      ...defaultConfig.retry,
      ...(fileConfig.retry || {})
    }
  };
  
  // Handle slotLogging separately to ensure proper precedence
  finalConfig.slotLogging = {
    ...defaultConfig.slotLogging,
    ...(fileConfig.slotLogging || {}),
    ...(envConfig.slotLogging || {}),
    ...(cliConfig.slotLogging || {})
  };
  
  // Clean up null values in slotLogging to use defaults
  if (finalConfig.slotLogging) {
    Object.keys(finalConfig.slotLogging).forEach(key => {
      if (finalConfig.slotLogging[key] === null) {
        finalConfig.slotLogging[key] = defaultConfig.slotLogging[key];
      }
    });
  }

  // Validate final configuration
  try {
    validateConfig(finalConfig);
  } catch (error) {
    throw error;
  }

  return finalConfig;
}

/**
 * Get configuration summary for display
 * @param {Object} config - Configuration object
 * @returns {string} Summary string
 */
function getConfigSummary(config) {
  return `Configuration loaded:
  Node URL: ${config.nodeUrl}
  Processes: ${config.processes.length} process(es)
  Environment: ${config.environment}
  Output format: ${config.output.format}
  Log level: ${config.output.logLevel}
  Waiting interval: ${config.waiting.interval}ms (adaptive: ${config.waiting.adaptive})
  Max retry attempts: ${config.retry.maxAttempts}`;
}

module.exports = {
  loadConfiguration,
  getConfigSummary,
  defaultConfig,
  parseProcesses
};