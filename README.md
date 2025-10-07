# Hydrate Tokens CLI

An enhanced CLI tool for hydrating AO processes with configurable inputs, improved monitoring, and comprehensive error handling.

## Features

- **Configurable Process Lists**: Support for CLI arguments, configuration files, and environment variables
- **Multiple Output Formats**: Simple text, table view, and JSON output
- **Progress Tracking**: Real-time progress bars with ETA calculations and adaptive polling
- **Comprehensive Error Handling**: Detailed error messages, retry logic, and graceful degradation
- **Environment Support**: Development, staging, and production configurations
- **Structured Logging**: Multiple log levels with timestamp and context support
- **Hybrid Configuration**: CLI args > Environment vars > Config file > Defaults

## Installation

```bash
npm install
```

## Quick Start

### Basic Usage

```bash
# Using CLI arguments
node src/cli.js --processes "process1,process2,process3" --url "http://localhost:8734"

# Using environment variables
export HB_URL="http://localhost:8734"
export HB_PROCESSES="process1,process2,process3"
node src/cli.js

# Using configuration file
node src/cli.js --config config/development.json
```

### Programmatic Usage

```javascript
const { hydrateTokens } = require('./src/index');

async function main() {
  const result = await hydrateTokens({
    nodeUrl: 'http://localhost:8734',
    processes: ['process1', 'process2'],
    output: {
      format: 'json',
      logLevel: 'info'
    }
  });
  
  console.log('Hydration results:', result);
}

main();
```

## Configuration

### Configuration Precedence

The tool uses the following precedence for configuration (highest to lowest):

1. **CLI Arguments**: Command-line options override everything
2. **Environment Variables**: `HB_URL`, `HB_PROCESSES`, etc.
3. **Configuration File**: JSON or YAML files
4. **Default Values**: Built-in defaults

### Configuration Options

| Option | CLI Flag | Environment Variable | Default | Description |
|--------|------------|---------------------|---------|-------------|
| Node URL | `--url` | `HB_URL` | `http://localhost:8734` | Target AO node URL |
| Processes | `--processes` | `HB_PROCESSES` | `[]` | Comma-separated process IDs |
| Interval | `--interval` | `HB_INTERVAL` | `2000` | Polling interval (ms) |
| Format | `--format` | `HB_FORMAT` | `simple` | Output format: simple, table, json |
| Log Level | `--log-level` | `HB_LOG_LEVEL` | `info` | Log level: debug, info, warn, error |
| Environment | `--environment` | `NODE_ENV` | `development` | Environment: development, staging, production |
| Config File | `--config` | - | - | Path to configuration file |

### Configuration File Examples

#### JSON Configuration

```json
{
  "nodeUrl": "http://localhost:8734",
  "processes": ["process1", "process2", "process3"],
  "waiting": {
    "interval": 2000,
    "adaptive": true,
    "maxInterval": 10000,
    "minInterval": 500
  },
  "output": {
    "format": "simple",
    "logLevel": "info",
    "showProgress": true,
    "colors": true
  },
  "retry": {
    "maxAttempts": 3,
    "backoff": 1000
  },
  "environment": "development"
}
```

#### YAML Configuration

```yaml
nodeUrl: "http://localhost:8734"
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

environment: "development"
```

## Output Formats

### Simple Format

```
[2024-01-01 12:00:00] INFO process1 (Process 1) | 500 / 1000 | 500 remaining | 50% | ETA: 100s
[2024-01-01 12:00:02] INFO process1 (Process 1) | 750 / 1000 | 250 remaining | 75% | ETA: 50s
```

### Table Format

Shows progress bars and detailed statistics:

```
Progress Summary:
  Total Processes: 3
  Completed: 2
  Remaining: 1
  Overall Progress: 67%
  Slot Progress: 2500/3000 (83%)
  Average Rate: 2.5 slots/second
  Total Duration: 120 seconds
```

### JSON Format

```json
{
  "type": "hydration_results",
  "summary": {
    "total": 3,
    "successful": 2,
    "failed": 1,
    "duration": 120000
  },
  "results": [
    {
      "token": "process1",
      "name": "Process 1",
      "success": true,
      "target": 1000,
      "iterations": 15,
      "duration": 45000
    }
  ]
}
```

## Error Handling

The tool provides comprehensive error handling with:

- **Retry Logic**: Automatic retry with exponential backoff
- **Error Classification**: Different error types for different scenarios
- **Graceful Degradation**: Continues processing even if some processes fail
- **Detailed Error Reports**: JSON and CSV export of error logs

### Error Types

- `ConfigurationError`: Invalid configuration or missing required options
- `NetworkError`: Connection issues, timeouts, or HTTP errors
- `ValidationError`: Invalid input data or process IDs
- `ProcessError`: Process-specific errors during hydration

## Testing

Run the test suite:

```bash
# Run all tests
npm test

# Run tests with coverage
npm run test:coverage

# Run tests in watch mode
npm run test:watch
```

## Development

### Project Structure

```
hydrate-tokens-cli/
├── src/                    # Source code
│   ├── config/             # Configuration system
│   ├── utils/              # Utility modules
│   ├── hydrator.js         # Core hydration logic
│   ├── cli.js              # CLI entry point
│   └── index.js            # Programmatic API
├── config/                 # Example configuration files
├── tests/                  # Test files
├── docs/                   # Documentation
└── examples/               # Usage examples
```

### Adding New Features

1. Implement the feature in the appropriate module
2. Add comprehensive tests
3. Update documentation
4. Add configuration options if needed

### Code Style

```bash
# Run linting
npm run lint

# Fix linting issues
npm run lint:fix
```

## Deployment

### Environment Variables for Production

```bash
export NODE_ENV=production
export HB_URL="https://ao-mainnet.com"
export HB_LOG_LEVEL="info"
export HB_FORMAT="json"
```

### Docker Deployment

```dockerfile
FROM node:16-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
CMD ["node", "src/cli.js"]
```

## Troubleshooting

### Common Issues

1. **"No processes specified" error**
   - Ensure you provide processes via CLI, environment variables, or config file

2. **"Configuration validation failed" error**
   - Check that all required configuration options are provided
   - Validate URL format and process ID format

3. **Network timeouts**
   - Increase retry attempts and backoff time
   - Check node URL accessibility
   - Verify firewall settings

4. **Progress not showing**
   - Ensure `showProgress` is enabled in configuration
   - Use `table` format for progress bars
   - Check terminal compatibility

### Debug Mode

Enable debug logging to get detailed information:

```bash
node src/cli.js --log-level debug --processes "process1" --url "http://localhost:8734"
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Add tests for new functionality
4. Ensure all tests pass
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Support

For issues and questions:
- Check the troubleshooting section
- Review the error logs
- Open an issue on GitHub
- Contact the development team

## Changelog

### v2.0.0
- Complete rewrite with modular architecture
- Added comprehensive configuration system
- Implemented progress tracking with ETA
- Added structured logging with multiple formats
- Enhanced error handling and retry logic
- Added comprehensive test suite
- Added programmatic API
- Added environment-specific configurations