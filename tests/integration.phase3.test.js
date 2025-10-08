/**
 * Phase 3 integration tests - End-to-end workflow testing
 */

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

// Helper function to run CLI commands
function runCLI(args, timeout = 10000) {
  return new Promise((resolve, reject) => {
    const cliPath = path.join(__dirname, '..', 'src', 'cli.js');
    const process = spawn('node', [cliPath, ...args], {
      cwd: path.join(__dirname, '..'),
      env: { ...process.env, NODE_ENV: 'test' }
    });
    
    let stdout = '';
    let stderr = '';
    
    process.stdout.on('data', (data) => {
      stdout += data.toString();
    });
    
    process.stderr.on('data', (data) => {
      stderr += data.toString();
    });
    
    process.on('close', (code) => {
      resolve({ code, stdout, stderr });
    });
    
    process.on('error', (error) => {
      reject(error);
    });
    
    // Timeout handling
    setTimeout(() => {
      process.kill();
      reject(new Error(`CLI command timed out after ${timeout}ms`));
    }, timeout);
  });
}

describe('Phase 3 Integration Tests', () => {
  const testLogDir = path.join(__dirname, 'test-logs');
  const testConfigFile = path.join(__dirname, 'test-config.json');
  
  beforeEach(() => {
    // Create test log directory
    if (!fs.existsSync(testLogDir)) {
      fs.mkdirSync(testLogDir, { recursive: true });
    }
    
    // Create test configuration
    const testConfig = {
      nodeUrl: 'http://localhost:8734',
      processes: ['test-process-1', 'test-process-2'],
      output: {
        format: 'simple',
        logLevel: 'info',
        showProgress: false,
        colors: false
      },
      slotLogging: {
        enabled: true,
        logFile: path.join(testLogDir, 'slot-events.log'),
        format: 'json',
        includeMetrics: true
      }
    };
    
    fs.writeFileSync(testConfigFile, JSON.stringify(testConfig, null, 2));
    
    // Create some test log files
    const testLogContent = `{"timestamp":"2024-01-01T12:00:00.000Z","level":"info","message":"Test log entry","processId":"test-process-1","slot":100}
{"timestamp":"2024-01-01T12:00:01.000Z","level":"error","message":"Test error entry","processId":"test-process-2","slot":101}
{"timestamp":"2024-01-01T12:00:02.000Z","level":"warn","message":"Test warning entry","processId":"test-process-1","slot":102}`;
    
    fs.writeFileSync(path.join(testLogDir, 'app.log'), testLogContent);
  });
  
  afterEach(() => {
    // Clean up test files
    if (fs.existsSync(testLogDir)) {
      fs.rmSync(testLogDir, { recursive: true, force: true });
    }
    if (fs.existsSync(testConfigFile)) {
      fs.unlinkSync(testConfigFile);
    }
  });
  
  describe('Main CLI with slot logging', () => {
    test('should display help with new flags', async () => {
      const result = await runCLI(['--help']);
      
      expect(result.code).toBe(0);
      expect(result.stdout).toContain('Hydrate Tokens CLI');
      expect(result.stdout).toContain('--live-log');
      expect(result.stdout).toContain('Commands:');
      expect(result.stdout).toContain('tail');
      expect(result.stdout).toContain('analyze');
      expect(result.stdout).toContain('dashboard');
    });
    
    test('should handle --live-log flag in configuration', async () => {
      // Test that --live-log flag is properly parsed
      const result = await runCLI(['--config', testConfigFile, '--live-log', '--help']);
      
      expect(result.code).toBe(0);
      expect(result.stdout).toContain('Hydrate Tokens CLI');
    });
  });
  
  describe('Live tail command integration', () => {
    test('should execute tail command without errors', async () => {
      const result = await runCLI(['tail', '--dir', testLogDir, '--lines', '10', '--format', 'json'], 5000);
      
      expect(result.code).toBe(0);
      expect(result.stderr).toBe('');
    }, 10000);
    
    test('should handle tail command with filters', async () => {
      const result = await runCLI([
        'tail',
        '--dir', testLogDir,
        '--level', 'error',
        '--process', 'test-process-2',
        '--format', 'simple',
        '--lines', '5'
      ], 5000);
      
      expect(result.code).toBe(0);
    }, 10000);
  });
  
  describe('Analyze command integration', () => {
    test('should execute analyze command without errors', async () => {
      const result = await runCLI(['analyze', '--dir', testLogDir, '--output', 'summary'], 5000);
      
      expect(result.code).toBe(0);
      expect(result.stderr).toBe('');
    }, 10000);
    
    test('should handle analyze command with filters', async () => {
      const result = await runCLI([
        'analyze',
        '--dir', testLogDir,
        '--processes', 'test-process-1',
        '--slot-range', '100-105',
        '--output', 'json'
      ], 5000);
      
      expect(result.code).toBe(0);
    }, 10000);
  });
  
  describe('Dashboard command integration', () => {
    test('should execute dashboard command without errors', async () => {
      // Use a shorter timeout and kill the process quickly since dashboard runs continuously
      const result = await runCLI(['dashboard', '--dir', testLogDir, '--refresh', '500'], 3000);
      
      // Dashboard will be killed by timeout, but should start successfully
      expect(result.code).toBeNull(); // Process was killed
      expect(result.stderr).toBe('');
    }, 5000);
  });
  
  describe('Export command integration', () => {
    test('should execute export command without errors', async () => {
      const outputFile = path.join(testLogDir, 'export.json');
      const result = await runCLI([
        'export',
        '--dir', testLogDir,
        '--output', outputFile,
        '--format', 'json'
      ], 5000);
      
      expect(result.code).toBe(0);
      expect(fs.existsSync(outputFile)).toBe(true);
      
      const exportedData = JSON.parse(fs.readFileSync(outputFile, 'utf8'));
      expect(exportedData).toBeDefined();
    }, 10000);
  });
  
  describe('Configuration loading', () => {
    test('should load configuration from file with slot logging options', async () => {
      const result = await runCLI(['--config', testConfigFile, '--help']);
      
      expect(result.code).toBe(0);
      expect(result.stdout).toContain('Hydrate Tokens CLI');
    });
    
    test('should handle missing configuration file gracefully', async () => {
      const result = await runCLI(['--config', 'nonexistent.json', '--help']);
      
      // Should show warning but still display help
      expect(result.code).toBe(0);
      expect(result.stdout).toContain('Hydrate Tokens CLI');
    });
  });
  
  describe('Error handling', () => {
    test('should handle invalid command gracefully', async () => {
      const result = await runCLI(['invalid-command'], 3000);
      
      expect(result.code).toBe(1);
    }, 5000);
    
    test('should handle missing required arguments gracefully', async () => {
      const result = await runCLI(['tail'], 3000);
      
      expect(result.code).toBe(1);
    }, 5000);
  });
  
  describe('Environment variable support', () => {
    test('should respect environment variables for configuration', async () => {
      const env = {
        ...process.env,
        HB_SLOT_LOGGING: 'true',
        HB_SLOT_LOG_FILE: path.join(testLogDir, 'env-slots.log'),
        HB_SLOT_LOG_FORMAT: 'structured'
      };
      
      const result = await new Promise((resolve, reject) => {
        const cliPath = path.join(__dirname, '..', 'src', 'cli.js');
        const process = spawn('node', [cliPath, '--help'], {
          cwd: path.join(__dirname, '..'),
          env: env
        });
        
        let stdout = '';
        let stderr = '';
        
        process.stdout.on('data', (data) => {
          stdout += data.toString();
        });
        
        process.stderr.on('data', (data) => {
          stderr += data.toString();
        });
        
        process.on('close', (code) => {
          resolve({ code, stdout, stderr });
        });
        
        process.on('error', (error) => {
          reject(error);
        });
      });
      
      expect(result.code).toBe(0);
      expect(result.stdout).toContain('Hydrate Tokens CLI');
    });
  });
  
  describe('Backward compatibility', () => {
    test('should maintain existing CLI behavior', async () => {
      const result = await runCLI(['--help']);
      
      expect(result.code).toBe(0);
      expect(result.stdout).toContain('Options:');
      expect(result.stdout).toContain('--config');
      expect(result.stdout).toContain('--processes');
      expect(result.stdout).toContain('--url');
    });
    
    test('should work with existing configuration patterns', async () => {
      const configWithoutSlots = {
        nodeUrl: 'http://localhost:8734',
        processes: ['test-process'],
        output: {
          format: 'simple',
          logLevel: 'info'
        }
      };
      
      const configFile = path.join(__dirname, 'legacy-config.json');
      fs.writeFileSync(configFile, JSON.stringify(configWithoutSlots, null, 2));
      
      const result = await runCLI(['--config', configFile, '--help']);
      
      expect(result.code).toBe(0);
      
      // Clean up
      fs.unlinkSync(configFile);
    });
  });
  
  describe('Performance and resource management', () => {
    test('should handle large log files efficiently', async () => {
      // Create a larger test log file
      const largeLogContent = [];
      for (let i = 0; i < 1000; i++) {
        largeLogContent.push(`{"timestamp":"2024-01-01T12:00:00.000Z","level":"info","message":"Test log entry ${i}","processId":"test-process-${i % 10}","slot":${100 + i}}`);
      }
      
      fs.writeFileSync(path.join(testLogDir, 'large.log'), largeLogContent.join('\n'));
      
      const startTime = Date.now();
      const result = await runCLI(['analyze', '--dir', testLogDir, '--output', 'summary'], 10000);
      const endTime = Date.now();
      
      expect(result.code).toBe(0);
      expect(endTime - startTime).toBeLessThan(5000); // Should complete within 5 seconds
    }, 15000);
  });
});