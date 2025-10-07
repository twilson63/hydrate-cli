# Architecture Overview

This document provides a comprehensive overview of the hydrate-tokens CLI architecture, design patterns, and implementation details.

## Table of Contents

- [System Architecture](#system-architecture)
- [Component Overview](#component-overview)
- [Data Flow](#data-flow)
- [Configuration System](#configuration-system)
- [Error Handling](#error-handling)
- [Progress Tracking](#progress-tracking)
- [Logging System](#logging-system)
- [Security Architecture](#security-architecture)
- [Performance Considerations](#performance-considerations)
- [Extension Points](#extension-points)

## System Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLI Interface                           │
├─────────────────────────────────────────────────────────────────┤
│                    Configuration Manager                       │
├─────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ │
│  │   Logger    │ │Error Handler│ │   Hydrator  │ │   Progress  │ │
│  │             │ │             │ │             │ │  Manager    │ │
│  └─────────────┘ └─────────────┘ └─────────────┘ └─────────────┘ │
├─────────────────────────────────────────────────────────────────┤
│                    Network Layer (Fetch API)                     │
├─────────────────────────────────────────────────────────────────┤
│                    AO Network (External)                       │
└─────────────────────────────────────────────────────────────────┘
```

### Component Interaction Flow

```
CLI Parser → Config Loader → Logger Init → Error Handler → Hydrator → Progress → Network
     ↓           ↓            ↓            ↓            ↓          ↓         ↓
Arguments  → Validation  → Logging   → Error Mgmt  → Process  → Track   → AO API
```

## Component Overview

### 1. CLI Interface (`src/cli.js`)

**Responsibilities:**
- Command-line argument parsing
- Application initialization
- Graceful shutdown handling
- Main execution flow coordination

**Key Features:**
- Commander.js for argument parsing
- Graceful SIGINT/SIGTERM handling
- Help documentation generation
- Exit code management

### 2. Configuration System (`src/config/`)

**Responsibilities:**
- Configuration loading and validation
- Environment variable processing
- Configuration file parsing (JSON/YAML)
- Configuration precedence management

**Key Features:**
- Hybrid configuration approach
- Schema validation with Yup
- Support for multiple formats
- Environment-specific configurations

### 3. Logger (`src/utils/logger.js`)

**Responsibilities:**
- Structured logging across all components
- Multiple output formats
- Log level management
- Contextual logging

**Key Features:**
- JSON, simple, and table formats
- Color support
- Timestamp inclusion
- Child logger creation

### 4. Error Handler (`src/utils/errors.js`)

**Responsibilities:**
- Error classification and handling
- Retry logic with exponential backoff
- Error reporting and export
- Graceful error recovery

**Key Features:**
- Custom error classes
- Retry with backoff
- Error log export (JSON/CSV)
- Error summary statistics

### 5. Token Hydrator (`src/hydrator.js`)

**Responsibilities:**
- Core hydration logic
- Process lifecycle management
- Network request coordination
- Result aggregation

**Key Features:**
- Concurrent process handling
- Adaptive polling
- Abort signal support
- Comprehensive result tracking

### 6. Progress Manager (`src/utils/progress.js`)

**Responsibilities:**
- Progress tracking for multiple processes
- ETA calculations
- Progress visualization
- Statistics aggregation

**Key Features:**
- Individual process progress
- Overall statistics
- Adaptive polling intervals
- Multiple visualization formats

## Data Flow

### Configuration Loading Flow

```
1. CLI Arguments (highest priority)
   ↓
2. Environment Variables
   ↓
3. Configuration Files (JSON/YAML)
   ↓
4. Default Values (lowest priority)
   ↓
5. Validation and Normalization
```

### Hydration Process Flow

```
1. Initialize Components
   ├── Load Configuration
   ├── Setup Logger
   ├── Initialize Error Handler
   └── Create Progress Manager

2. Process Each Token
   ├── Fetch Token Info
   ├── Import Process (if needed)
   ├── Trigger Initial Cron
   ├── Monitor Progress
   └── Setup Recurring Cron

3. Aggregate Results
   ├── Collect Individual Results
   ├── Calculate Statistics
   ├── Generate Reports
   └── Handle Errors
```

### Network Request Flow

```
Token Info Request → SU Router API
     ↓
Import Request → Genesis WASM API
     ↓
Cron Trigger → Cron API
     ↓
Slot Check → Process API
     ↓
Recurring Cron → Cron API
```

## Configuration System

### Configuration Schema

```javascript
const configSchema = {
  nodeUrl: string().url().required(),
  processes: array().of(string()).min(1).required(),
  waiting: {
    interval: number().positive().default(2000),
    adaptive: boolean().default(true),
    maxInterval: number().positive().default(10000),
    minInterval: number().positive().default(500)
  },
  output: {
    format: string().oneOf(['simple', 'table', 'json']).default('simple'),
    logLevel: string().oneOf(['debug', 'info', 'warn', 'error']).default('info'),
    showProgress: boolean().default(true),
    colors: boolean().default(true)
  },
  retry: {
    maxAttempts: number().positive().integer().default(3),
    backoff: number().positive().default(1000)
  },
  environment: string().oneOf(['development', 'staging', 'production']).default('development')
};
```

### Configuration Precedence

The system uses a layered approach where each layer can override the previous:

1. **CLI Arguments**: Highest priority, immediate overrides
2. **Environment Variables**: Deployment-specific settings
3. **Configuration Files**: Persistent base configuration
4. **Default Values**: Fallback values

### Configuration Validation

```javascript
// Validation pipeline
Raw Input → Type Coercion → Schema Validation → Normalization → Final Config
```

## Error Handling

### Error Hierarchy

```
HydrateTokensError (base)
├── ConfigurationError
├── NetworkError
├── ValidationError
└── ProcessError
```

### Error Handling Strategy

1. **Classification**: Categorize errors by type and severity
2. **Retry Logic**: Implement exponential backoff for transient errors
3. **Graceful Degradation**: Continue processing despite individual failures
4. **Reporting**: Comprehensive error logs and summaries
5. **Recovery**: Automatic recovery where possible

### Retry Mechanism

```javascript
// Exponential backoff with jitter
const delay = Math.min(backoff * Math.pow(2, attempt - 1), maxBackoff);
await new Promise(resolve => setTimeout(resolve, delay));
```

## Progress Tracking

### Progress Calculation

```javascript
// Percentage calculation
const percentage = Math.round((current / target) * 100);

// ETA calculation
const rate = current / elapsed;
const remaining = target - current;
const eta = Math.round(remaining / rate);

// Adaptive interval
const interval = percentage > 90 ? maxInterval : baseInterval;
```

### Progress Visualization

- **Simple Format**: Text-based progress updates
- **Table Format**: Progress bars with detailed statistics
- **JSON Format**: Machine-readable progress data

## Logging System

### Log Levels

```javascript
const LOG_LEVELS = {
  debug: 0,  // Detailed debugging information
  info: 1,   // General information
  warn: 2,   // Warning messages
  error: 3   // Error messages
};
```

### Log Format Examples

**Simple Format:**
```
[2024-01-01 12:00:00] INFO process1 (Process 1) | 500 / 1000 | 50%
```

**JSON Format:**
```json
{
  "timestamp": "2024-01-01T12:00:00.000Z",
  "level": "info",
  "message": "Process update",
  "processId": "process1",
  "current": 500,
  "target": 1000,
  "percentage": 50
}
```

## Security Architecture

### Input Validation

- **URL Validation**: Ensure valid URL format
- **Process ID Validation**: Alphanumeric with limited special characters
- **Configuration Validation**: Schema-based validation
- **Command Injection Prevention**: Sanitize all user inputs

### Network Security

- **HTTPS Enforcement**: All external communications use HTTPS
- **Timeout Configuration**: Prevent hanging connections
- **Abort Signal Support**: Allow cancellation of long-running requests
- **Rate Limiting**: Prevent overwhelming target servers

### Access Control

- **Principle of Least Privilege**: Run with minimal required permissions
- **File System Access**: Restricted to necessary directories
- **Network Access**: Limited to required endpoints
- **Environment Isolation**: Separate configurations per environment

## Performance Considerations

### Memory Management

- **Process Cleanup**: Proper cleanup of completed processes
- **Resource Limits**: Configurable memory and CPU limits
- **Garbage Collection**: Efficient memory usage patterns
- **Stream Processing**: Handle large datasets efficiently

### Network Optimization

- **Connection Reuse**: Reuse connections where possible
- **Request Batching**: Group related requests
- **Adaptive Polling**: Adjust polling frequency based on progress
- **Timeout Management**: Appropriate timeouts for different operations

### Concurrency Control

- **Sequential Processing**: Process tokens sequentially to avoid overwhelming nodes
- **Rate Limiting**: Respect API rate limits
- **Backoff Strategies**: Exponential backoff for retries
- **Circuit Breaker**: Prevent cascading failures

## Extension Points

### Custom Loggers

```javascript
class CustomLogger extends Logger {
  formatMessage(level, message, meta) {
    // Custom formatting logic
    return `CUSTOM: [${level}] ${message}`;
  }
}
```

### Custom Error Handlers

```javascript
class CustomErrorHandler extends ErrorHandler {
  handle(error, context) {
    // Custom error handling logic
    super.handle(error, context);
    // Additional custom handling
  }
}
```

### Custom Progress Trackers

```javascript
class CustomProgressManager extends ProgressManager {
  updateProgressBar(processId) {
    // Custom progress bar logic
    super.updateProgressBar(processId);
    // Additional custom updates
  }
}
```

### Plugin Architecture

Future extension points:
- **Output Plugins**: Custom output formats
- **Notification Plugins**: Slack, email, webhook notifications
- **Storage Plugins**: Database, cloud storage integration
- **Metrics Plugins**: Prometheus, DataDog, custom metrics

## Design Patterns

### 1. Dependency Injection

Components receive their dependencies through constructors:

```javascript
class TokenHydrator {
  constructor(config, logger, errorHandler) {
    this.config = config;
    this.logger = logger;
    this.errorHandler = errorHandler;
  }
}
```

### 2. Strategy Pattern

Different strategies for configuration loading:

```javascript
const strategies = {
  'cli': loadFromCLI,
  'env': loadFromEnvironment,
  'file': loadFromFile
};
```

### 3. Observer Pattern

Progress tracking observes process updates:

```javascript
progressManager.updateProcess(processId, current);
```

### 4. Factory Pattern

Creating configured instances:

```javascript
const { hydrator, logger, errorHandler } = createHydrator(config);
```

### 5. Template Method

Common hydration pattern with customizable steps:

```javascript
async hydrateToken(token, progressTracker) {
  // Template: fetch → import → cron → monitor → complete
}
```

## Testing Architecture

### Unit Testing

- **Component Isolation**: Test individual components
- **Mock Dependencies**: Mock external services
- **Edge Cases**: Test error conditions and boundaries
- **Performance Tests**: Test performance characteristics

### Integration Testing

- **End-to-End Flows**: Test complete hydration processes
- **Network Integration**: Test with real network calls
- **Configuration Testing**: Test different configuration combinations
- **Error Scenario Testing**: Test error handling and recovery

### Test Data Management

- **Mock Data**: Consistent mock responses
- **Test Fixtures**: Reusable test configurations
- **Environment Setup**: Automated test environment preparation
- **Cleanup**: Proper test cleanup and teardown

## Deployment Architecture

### Container Strategy

- **Minimal Base Images**: Use Alpine Linux for smaller images
- **Multi-stage Builds**: Separate build and runtime stages
- **Security Scanning**: Regular vulnerability scanning
- **Health Checks**: Implement container health checks

### Scaling Strategy

- **Horizontal Scaling**: Multiple container instances
- **Load Balancing**: Distribute load across instances
- **Resource Limits**: Set appropriate CPU and memory limits
- **Auto-scaling**: Scale based on demand

### Monitoring Strategy

- **Metrics Collection**: Prometheus metrics
- **Log Aggregation**: Centralized logging
- **Health Monitoring**: Continuous health checks
- **Alerting**: Proactive issue detection

## Future Architecture Considerations

### Microservices Architecture

Potential decomposition into separate services:
- **Configuration Service**: Centralized configuration management
- **Hydration Service**: Core hydration logic
- **Monitoring Service**: Progress tracking and reporting
- **Notification Service**: Alert and notification handling

### Event-Driven Architecture

- **Event Streaming**: Use message queues for process coordination
- **Event Sourcing**: Track all state changes
- **CQRS**: Separate read and write models
- **Saga Pattern**: Manage distributed transactions

### Cloud-Native Architecture

- **Serverless Functions**: Use for specific hydration tasks
- **Service Mesh**: Advanced traffic management
- **GitOps**: Infrastructure as code deployment
- **Chaos Engineering**: Resilience testing

This architecture provides a solid foundation for the current requirements while maintaining flexibility for future enhancements and scaling needs.