# API Documentation

## Programmatic API

The hydrate-tokens CLI can be used programmatically through the Node.js API.

### Basic Usage

```javascript
const { hydrateTokens } = require('hydrate-tokens-cli');

async function main() {
  const result = await hydrateTokens({
    nodeUrl: 'http://localhost:8734',
    processes: ['process1', 'process2'],
    output: {
      format: 'json',
      logLevel: 'info'
    },
    slotLogging: {
      enabled: true,
      logFile: './logs/slot-events.log',
      format: 'json'
    }
  });
  
  console.log('Results:', result);
}

main();
```

### Advanced Usage

```javascript
const { createHydrator, Logger, ErrorHandler } = require('hydrate-tokens-cli');

// Create a custom configured hydrator
const { hydrator, logger, errorHandler, config } = createHydrator({
  nodeUrl: 'https://ao-mainnet.com',
  processes: ['process1', 'process2'],
  waiting: {
    interval: 3000,
    adaptive: true,
    maxInterval: 15000
  },
  output: {
    format: 'table',
    logLevel: 'debug',
    showProgress: true
  },
  retry: {
    maxAttempts: 5,
    backoff: 2000
  },
  slotLogging: {
    enabled: true,
    logFile: './logs/slot-events.log',
    format: 'json',
    includeMetrics: true
  }
});

// Use the hydrator directly
async function hydrateCustom() {
  const progressManager = new ProgressManager();
  const results = await hydrator.hydrateTokens(
    config.processes,
    progressManager
  );
  
  // Handle results
  results.forEach(result => {
    if (result.success) {
      logger.success(`Process ${result.token} completed successfully`);
    } else {
      logger.error(`Process ${result.token} failed: ${result.error}`);
    }
  });
  
  // Get error summary
  const errorSummary = errorHandler.getErrorSummary();
  if (errorSummary.totalErrors > 0) {
    console.log(`Total errors: ${errorSummary.totalErrors}`);
  }
}
```

## API Reference

### hydrateTokens(options)

Main function for hydrating tokens programmatically.

**Parameters:**
- `options` (Object): Configuration options
  - `nodeUrl` (string): Target node URL
  - `processes` (Array<string>): Array of process IDs
  - `waiting` (Object): Waiting configuration
    - `interval` (number): Base polling interval in milliseconds
    - `adaptive` (boolean): Enable adaptive polling
    - `maxInterval` (number): Maximum polling interval
    - `minInterval` (number): Minimum polling interval
  - `output` (Object): Output configuration
    - `format` (string): Output format ('simple', 'table', 'json')
    - `logLevel` (string): Log level ('debug', 'info', 'warn', 'error')
    - `showProgress` (boolean): Show progress indicators
    - `colors` (boolean): Enable colored output
  - `retry` (Object): Retry configuration
    - `maxAttempts` (number): Maximum retry attempts
    - `backoff` (number): Base backoff time in milliseconds
  - `environment` (string): Environment name
  - `slotLogging` (Object): Slot logging configuration
    - `enabled` (boolean): Enable real-time slot logging
    - `logFile` (string): Path to slot log file
    - `format` (string): Slot log format ('json', 'structured')
    - `includeMetrics` (boolean): Include performance metrics

**Returns:**
Promise<Object> - Hydration results
```javascript
{
  success: boolean,
  results: Array<{
    token: string,
    name: string,
    success: boolean,
    target: number,
    iterations: number,
    duration: number,
    error?: string
  }>,
  summary: {
    total: number,
    successful: number,
    failed: number
  }
}
```

### createHydrator(config)

Creates a configured hydrator instance with all dependencies.

**Parameters:**
- `config` (Object): Configuration object (same as hydrateTokens options)

**Returns:**
Object with the following properties:
- `hydrator`: TokenHydrator instance
- `logger`: Logger instance
- `errorHandler`: ErrorHandler instance
- `config`: Final configuration object

### Classes

#### TokenHydrator

Main class for handling token hydration logic.

**Methods:**

##### hydrateToken(token, progressTracker)
Hydrates a single token process.

**Parameters:**
- `token` (string): Process ID
- `progressTracker` (ProgressManager): Progress tracking instance

**Returns:** Promise<Object> - Hydration result

##### hydrateTokens(tokens, progressTracker)
Hydrates multiple token processes.

**Parameters:**
- `tokens` (Array<string>): Array of process IDs
- `progressTracker` (ProgressManager): Progress tracking instance

**Returns:** Promise<Array<Object>> - Array of hydration results

##### abort()
Aborts all ongoing operations.

#### Logger

Structured logging utility.

**Constructor:**
```javascript
const logger = new Logger({
  level: 'info',           // Log level
  format: 'simple',        // Output format
  colors: true,           // Enable colors
  showTimestamp: true,    // Show timestamps
  showProcessId: false    // Show process IDs
});
```

**Methods:**
- `debug(message, meta)`: Log debug message
- `info(message, meta)`: Log info message
- `warn(message, meta)`: Log warning message
- `error(message, meta)`: Log error message
- `success(message, meta)`: Log success message
- `step(step, current, total, meta)`: Log step progress
- `child(context)`: Create child logger with additional context

#### ErrorHandler

Error handling and reporting utility.

**Constructor:**
```javascript
const errorHandler = new ErrorHandler(logger);
```

**Methods:**
- `handle(error, context)`: Handle an error
- `getErrorSummary()`: Get error summary statistics
- `exportErrorLog(format)`: Export error log (json or csv)
- `clear()`: Clear error log

#### ProgressManager

Multi-process progress tracking.

**Constructor:**
```javascript
const progressManager = new ProgressManager({
  showProgressBars: true,
  updateInterval: 100
});
```

**Methods:**
- `addProcess(processId, name, target, options)`: Add process to track
- `updateProcess(processId, current)`: Update process progress
- `getStats()`: Get overall progress statistics
- `formatSummary()`: Format progress summary
- `stop()`: Stop progress tracking

## Configuration Loading

### loadConfiguration()

Loads configuration with precedence: CLI args > env vars > config file > defaults.

**Returns:** Object - Final configuration

**Example:**
```javascript
const { loadConfiguration } = require('hydrate-tokens-cli');

// This will automatically detect and load configuration
// from CLI args, environment variables, or config files
const config = loadConfiguration();
console.log('Loaded configuration:', config);
```

## Error Types

### HydrateTokensError
Base error class for all hydrate-tokens errors.

### ConfigurationError
Thrown when configuration is invalid or missing.

### NetworkError
Thrown when network operations fail.

### ValidationError
Thrown when input validation fails.

### ProcessError
Thrown when process-specific operations fail.

**Example:**
```javascript
const { ConfigurationError, NetworkError } = require('hydrate-tokens-cli');

try {
  // Some operation
} catch (error) {
  if (error instanceof ConfigurationError) {
    console.log('Configuration error:', error.message);
  } else if (error instanceof NetworkError) {
    console.log('Network error:', error.message);
  }
}
```

## Utilities

### retryWithBackoff(fn, options)

Retry a function with exponential backoff.

**Parameters:**
- `fn` (Function): Function to retry
- `options` (Object): Retry options
  - `maxAttempts` (number): Maximum attempts (default: 3)
  - `backoff` (number): Base backoff time (default: 1000)
  - `maxBackoff` (number): Maximum backoff time (default: 30000)
  - `onRetry` (Function): Callback on retry
  - `shouldRetry` (Function): Function to determine if retry should occur

**Example:**
```javascript
const { retryWithBackoff } = require('hydrate-tokens-cli');

const result = await retryWithBackoff(
  async () => {
    const response = await fetch('https://api.example.com');
    if (!response.ok) throw new Error('Request failed');
    return response.json();
  },
  {
    maxAttempts: 5,
    onRetry: (error, attempt, delay) => {
      console.log(`Retry attempt ${attempt} after ${delay}ms`);
    }
  }
);
```

### Validation Functions

#### validateProcessId(processId)
Validates process ID format.

**Returns:** boolean

#### validateUrl(url)
Validates URL format.

**Returns:** boolean

## Examples

### Basic Hydration

```javascript
const { hydrateTokens } = require('hydrate-tokens-cli');

async function basicExample() {
  const result = await hydrateTokens({
    nodeUrl: 'http://localhost:8734',
    processes: ['process1', 'process2']
  });
  
  console.log(`Completed: ${result.summary.successful}, Failed: ${result.summary.failed}`);
}
```

### Advanced Configuration

```javascript
const { createHydrator } = require('hydrate-tokens-cli');

async function advancedExample() {
  const { hydrator, logger, errorHandler } = createHydrator({
    nodeUrl: 'https://ao-mainnet.com',
    processes: ['process1', 'process2', 'process3'],
    waiting: {
      interval: 3000,
      adaptive: true,
      maxInterval: 20000
    },
    output: {
      format: 'table',
      logLevel: 'debug',
      showProgress: true
    },
    retry: {
      maxAttempts: 5,
      backoff: 2000
    },
    environment: 'production'
  });
  
  const progressManager = new ProgressManager();
  const results = await hydrator.hydrateTokens(
    ['process1', 'process2', 'process3'],
    progressManager
  );
  
  // Handle results
  results.forEach(result => {
    if (result.success) {
      logger.success(`✓ ${result.token} completed in ${result.duration}ms`);
    } else {
      logger.error(`✗ ${result.token} failed: ${result.error}`);
    }
  });
  
  // Get error summary
  const errorSummary = errorHandler.getErrorSummary();
  if (errorSummary.totalErrors > 0) {
    console.log(`Total errors: ${errorSummary.totalErrors}`);
  }
}
```

### Custom Error Handling

```javascript
const { createHydrator, ConfigurationError, NetworkError } = require('hydrate-tokens-cli');

async function errorHandlingExample() {
  try {
    const { hydrator, errorHandler } = createHydrator({
      nodeUrl: 'invalid-url', // This will cause validation error
      processes: ['process1']
    });
  } catch (error) {
    if (error instanceof ConfigurationError) {
      console.log('Configuration error:', error.message);
      console.log('Details:', error.details);
    } else if (error instanceof NetworkError) {
      console.log('Network error:', error.message);
      console.log('Status code:', error.details.statusCode);
    }
  }
}
```

### Progress Monitoring

```javascript
const { createHydrator, ProgressManager } = require('hydrate-tokens-cli');

async function progressMonitoringExample() {
  const { hydrator, logger } = createHydrator({
    nodeUrl: 'http://localhost:8734',
    processes: ['process1', 'process2'],
    output: {
      format: 'simple',
      showProgress: true
    }
  });
  
  const progressManager = new ProgressManager({
    showProgressBars: true,
    updateInterval: 1000
  });
  
  // Initialize progress tracking
  progressManager.initializeProgressBar();
  
  // Start hydration
  const results = await hydrator.hydrateTokens(
    ['process1', 'process2'],
    progressManager
  );
  
  // Display final summary
  logger.info('\\n' + progressManager.formatSummary());
  
  // Stop progress tracking
  progressManager.stop();
}
```

## TypeScript Support

While the library is written in JavaScript, it can be used with TypeScript:

```typescript
// types.d.ts
declare module 'hydrate-tokens-cli' {
  export interface HydrationOptions {
    nodeUrl: string;
    processes: string[];
    waiting?: {
      interval?: number;
      adaptive?: boolean;
      maxInterval?: number;
      minInterval?: number;
    };
    output?: {
      format?: 'simple' | 'table' | 'json';
      logLevel?: 'debug' | 'info' | 'warn' | 'error';
      showProgress?: boolean;
      colors?: boolean;
    };
    retry?: {
      maxAttempts?: number;
      backoff?: number;
    };
    environment?: 'development' | 'staging' | 'production';
  }

  export interface HydrationResult {
    success: boolean;
    token: string;
    name: string;
    target: number;
    iterations: number;
    duration: number;
    error?: string;
  }

  export interface HydrationResults {
    success: boolean;
    results: HydrationResult[];
    summary: {
      total: number;
      successful: number;
      failed: number;
    };
  }

  export function hydrateTokens(options: HydrationOptions): Promise<HydrationResults>;
  export function createHydrator(config: HydrationOptions): any;
  // ... other exports
}
```

## CLI Commands

### tail

Real-time log monitoring with filtering and search capabilities.

```bash
hydrate-tokens tail [options]
```

**Options:**
- `-f, --file <file>`: Specific log file to tail
- `-d, --dir <directory>`: Log directory to watch (default: ./logs)
- `-F, --format <format>`: Output format (simple, detailed, json)
- `-n, --lines <number>`: Number of lines to show initially
- `-r, --refresh <ms>`: Refresh interval in milliseconds
- `--no-colors`: Disable colored output
- `--no-stats`: Hide statistics
- `-l, --level <level>`: Filter by log level (error, warn, info, debug)
- `-p, --process <id>`: Filter by process ID
- `-s, --slot-range <min-max>`: Filter by slot range (e.g., 100-200)
- `-t, --search <term>`: Search term for filtering
- `--export <format>`: Export data (json, csv)
- `-o, --output <file>`: Output file for export

### analyze

Comprehensive log analysis and reporting.

```bash
hydrate-tokens analyze [options]
```

**Options:**
- `-f, --files <files>`: Comma-separated list of log files
- `-d, --dir <directory>`: Log directory to analyze
- `-o, --output <format>`: Output format (json, csv, summary)
- `-r, --report <file>`: Save report to file
- `-p, --processes <ids>`: Filter by process IDs (comma-separated)
- `-s, --slot-range <min-max>`: Filter by slot range
- `-t, --time-range <start-end>`: Filter by time range (ISO format)
- `-e, --error-types <types>`: Filter by error types (comma-separated)
- `--include-metrics`: Include detailed performance metrics
- `--patterns`: Enable pattern detection
- `--performance`: Enable performance analysis

### dashboard

Interactive real-time dashboard.

```bash
hydrate-tokens dashboard [options]
```

**Options:**
- `-f, --file <file>`: Specific log file to monitor
- `-d, --dir <directory>`: Log directory to monitor
- `-r, --refresh <ms>`: Refresh interval in milliseconds
- `--no-progress`: Hide progress indicators
- `--no-errors`: Hide error statistics
- `--no-performance`: Hide performance metrics

### export

Export log data to various formats.

```bash
hydrate-tokens export [options]
```

**Options:**
- `-f, --files <files>`: Comma-separated list of log files
- `-d, --dir <directory>`: Log directory
- `-o, --output <file>`: Output file
- `-F, --format <format>`: Export format (json, csv)
- `-p, --processes <ids>`: Filter by process IDs
- `-s, --slot-range <min-max>`: Filter by slot range
- `-t, --time-range <start-end>`: Filter by time range
```