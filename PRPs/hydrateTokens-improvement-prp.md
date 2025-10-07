# Project Request Protocol (PRP): hydrateTokens.js Script Improvement

## Project Overview

The current `hydrateTokens.js` script is a hardcoded utility for hydrating AO processes with tokens. It needs to be enhanced to support configurable inputs for process lists and target node URLs, improve the waiting mode functionality, and provide better formatted output for monitoring and debugging purposes.

### Current Issues
- Hardcoded token list (empty object)
- Hardcoded HB_URL ('http://localhost:8734')
- No configuration management
- Basic console logging without structured output
- Fixed waiting intervals (2s for progress, 10s final wait)
- No error handling for configuration validation
- No support for different environments (dev, staging, prod)

## Technical Requirements

### Functional Requirements
1. **Configurable Process List**: Accept process list via CLI args, config file, or environment variables
2. **Configurable Node URL**: Support dynamic target node URL configuration
3. **Improved Waiting Mode**: Implement adaptive waiting with configurable intervals
4. **Enhanced Output Formatting**: Provide structured, readable output with progress indicators
5. **Error Handling**: Robust error handling and validation for all inputs
6. **Environment Support**: Support multiple deployment environments

### Non-Functional Requirements
1. **Maintainability**: Clean, modular code structure
2. **Testability**: Easy to test individual components
3. **Performance**: Efficient batch processing with concurrent execution
4. **Logging**: Different log levels (debug, info, error)
5. **Documentation**: Clear usage instructions and examples

## Proposed Solutions

### Solution 1: CLI Arguments with Commander.js
**Approach**: Use Commander.js library to parse CLI arguments for configuration

**Implementation**:
```javascript
import { Command } from 'commander';
const program = new Command();

program
  .option('-p, --processes <processes>', 'comma-separated process IDs')
  .option('-u, --url <url>', 'target node URL', 'http://localhost:8734')
  .option('-i, --interval <ms>', 'waiting interval in ms', '2000')
  .option('-f, --format <format>', 'output format (json|table|simple)', 'simple')
  .parse();
```

**Pros**:
- Simple and intuitive for CLI users
- No external config files needed
- Easy to integrate with shell scripts
- Built-in help and validation

**Cons**:
- Command can become very long for many processes
- No persistent configuration
- Limited to CLI usage
- Process list parsing complexity for large sets

### Solution 2: Configuration File with JSON/YAML
**Approach**: Use a configuration file (JSON or YAML) for all settings

**Implementation**:
```javascript
// config.json
{
  "nodeUrl": "http://localhost:8734",
  "processes": ["process1", "process2"],
  "waiting": {
    "interval": 2000,
    "adaptive": true,
    "maxInterval": 10000
  },
  "output": {
    "format": "table",
    "logLevel": "info"
  },
  "environments": {
    "development": { /* overrides */ },
    "production": { /* overrides */ }
  }
}
```

**Pros**:
- Persistent configuration
- Support for complex configurations
- Environment-specific settings
- Version control friendly
- Easy to share configurations

**Cons**:
- Requires file management
- Additional dependency for YAML parsing
- Less convenient for quick one-off runs
- Need to handle file path resolution

### Solution 3: Hybrid Approach with Environment Variables
**Approach**: Combine configuration file with environment variable overrides

**Implementation**:
```javascript
// Load base config
const baseConfig = JSON.parse(fs.readFileSync('config.json'));

// Apply environment overrides
const config = {
  ...baseConfig,
  nodeUrl: process.env.HB_URL || baseConfig.nodeUrl,
  processes: process.env.HB_PROCESSES ? 
    process.env.HB_PROCESSES.split(',') : baseConfig.processes,
  environment: process.env.NODE_ENV || 'development'
};
```

**Pros**:
- Maximum flexibility
- 12-factor app compliance
- Easy CI/CD integration
- Supports both file-based and env-based configs
- Can use different config files per environment

**Cons**:
- Most complex implementation
- Multiple configuration sources to manage
- Potential for configuration conflicts
- Requires careful precedence handling

## Selected Solution: Hybrid Approach (Solution 3)

**Rationale**: The hybrid approach provides the best balance of flexibility, maintainability, and deployment convenience. It supports both development workflows (file-based config) and production deployments (environment variables), while maintaining backward compatibility.

## Implementation Steps

### Phase 1: Core Configuration System
1. **Add Dependencies**
   - Install `commander` for CLI parsing
   - Install `js-yaml` for YAML config support (optional)
   - Install `chalk` for colored output
   - Install `ora` for progress indicators

2. **Create Configuration Module**
   - Implement config loader with precedence: CLI args > env vars > config file > defaults
   - Add configuration validation schema
   - Support JSON and YAML config formats
   - Implement environment-specific overrides

3. **Refactor Main Script**
   - Extract hardcoded values to configuration
   - Implement dependency injection for config
   - Add configuration validation on startup

### Phase 2: Enhanced Waiting Mode
1. **Implement Adaptive Waiting**
   - Add progress estimation based on remaining slots
   - Implement exponential backoff for polling
   - Add configurable min/max intervals
   - Support early termination conditions

2. **Add Progress Tracking**
   - Implement progress bars using `ora` or `cli-progress`
   - Add ETA calculations
   - Support parallel progress tracking for multiple processes

### Phase 3: Output Formatting Improvements
1. **Structured Logging**
   - Implement log levels (debug, info, warn, error)
   - Add timestamp and process ID to logs
   - Support different output formats (json, table, simple)

2. **Progress Visualization**
   - Create process status table
   - Add color coding for different states
   - Implement summary statistics

### Phase 4: Error Handling & Robustness
1. **Input Validation**
   - Validate process IDs format
   - Check URL accessibility before starting
   - Validate numeric ranges for intervals

2. **Error Recovery**
   - Implement retry logic for failed requests
   - Add graceful degradation for partial failures
   - Create detailed error reports

### Phase 5: Testing & Documentation
1. **Unit Tests**
   - Test configuration loading
   - Test validation logic
   - Test error handling

2. **Integration Tests**
   - Test with mock AO endpoints
   - Test configuration precedence
   - Test different output formats

3. **Documentation**
   - Create usage examples
   - Document configuration options
   - Add troubleshooting guide

## Success Criteria

### Functional Success Criteria
- ✅ Script accepts process list via CLI, config file, or environment variables
- ✅ Node URL is configurable through any of the three methods
- ✅ Waiting intervals are configurable and adaptive
- ✅ Output formatting supports at least 3 formats (simple, table, JSON)
- ✅ All configuration inputs are validated before use
- ✅ Script maintains backward compatibility with existing usage patterns

### Performance Success Criteria
- ✅ Configuration loading completes in < 100ms
- ✅ No performance degradation for existing functionality
- ✅ Parallel process execution maintains current efficiency
- ✅ Memory usage remains stable for large process lists (>100 processes)

### Quality Success Criteria
- ✅ Code coverage > 80% for new functionality
- ✅ All error conditions are handled gracefully
- ✅ No breaking changes to existing API
- ✅ Documentation is complete and accurate
- ✅ Script passes linting and type checking

### User Experience Success Criteria
- ✅ Clear error messages for invalid configuration
- ✅ Progress indicators show meaningful information
- ✅ Output is readable in both interactive and non-interactive modes
- ✅ Configuration examples are provided for common use cases
- ✅ Help command provides comprehensive usage information

## Configuration Examples

### Basic CLI Usage
```bash
# Simple usage with CLI args
node hydrateTokens.js --processes "process1,process2,process3" --url "http://localhost:8734"

# With custom intervals and output format
node hydrateTokens.js -p "process1,process2" -u "http://localhost:8734" -i 1000 -f table
```

### Configuration File Usage
```bash
# Using default config file
node hydrateTokens.js

# Using specific config file
node hydrateTokens.js --config ./production-config.json
```

### Environment Variables
```bash
# Set via environment variables
export HB_URL="http://localhost:8734"
export HB_PROCESSES="process1,process2,process3"
export HB_INTERVAL="2000"
export HB_FORMAT="table"

node hydrateTokens.js
```

## Risk Assessment

### Low Risk
- Adding new configuration options
- Improving output formatting
- Adding progress indicators

### Medium Risk
- Changing the default behavior
- Modifying error handling logic
- Refactoring core hydration logic

### High Risk
- Breaking existing CLI usage patterns
- Changing the fundamental execution flow
- Modifying the cron scheduling logic

### Mitigation Strategies
- Maintain backward compatibility during transition
- Implement feature flags for new functionality
- Provide migration guide for breaking changes
- Extensive testing before deployment

## Timeline Estimate

### Week 1: Foundation
- Configuration system implementation
- Basic validation and error handling
- Unit tests for configuration module

### Week 2: Core Features
- Enhanced waiting mode implementation
- Output formatting improvements
- Integration tests

### Week 3: Polish & Documentation
- Error handling refinement
- Performance optimization
- Documentation and examples
- Final testing and deployment preparation

**Total Estimated Time**: 3 weeks (15 working days)