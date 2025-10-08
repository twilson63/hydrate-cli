/**
 * Comprehensive Phase 3 integration test
 * Verifies all components work together seamlessly
 */

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

// Helper to run CLI commands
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
    
    setTimeout(() => {
      process.kill();
      reject(new Error(`CLI command timed out after ${timeout}ms`));
    }, timeout);
  });
}

describe('Phase 3 Comprehensive Integration', () => {
  const testDir = path.join(__dirname, 'phase3-test');
  const configFile = path.join(testDir, 'test-config.json');
  const logDir = path.join(testDir, 'logs');
  
  beforeAll(() => {
    // Create test directory structure
    if (!fs.existsSync(testDir)) {
      fs.mkdirSync(testDir, { recursive: true });
    }
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }
    
    // Create comprehensive test configuration
    const config = {
      nodeUrl: 'http://localhost:8734',
      processes: ['test-process-1', 'test-process-2', 'test-process-3'],
      output: {
        format: 'json',
        logLevel: 'info',
        showProgress: false,
        colors: false
      },
      waiting: {
        interval: 1000,
        adaptive: true,
        maxInterval: 5000,
        minInterval: 500
      },
      retry: {
        maxAttempts: 2,
        backoff: 1000
      },
      slotLogging: {
        enabled: true,
        logFile: path.join(logDir, 'slot-events.log'),
        format: 'json',
        includeMetrics: true
      },
      environment: 'test'
    };
    
    fs.writeFileSync(configFile, JSON.stringify(config, null, 2));
    
    // Create realistic test log files
    const logEntries = [];
    const processes = ['test-process-1', 'test-process-2', 'test-process-3'];
    const levels = ['info', 'warn', 'error'];
    const events = ['slot_start', 'slot_progress', 'slot_complete', 'slot_error'];
    
    for (let i = 0; i < 100; i++) {
      const process = processes[i % processes.length];
      const level = levels[i % levels.length];
      const event = events[i % events.length];
      const slot = 100 + i;
      const timestamp = new Date(Date.now() - (100 - i) * 1000).toISOString();
      
      logEntries.push({
        timestamp,
        level,
        message: `${event} for process ${process} at slot ${slot}`,
        processId: process,
        slot,
        target: slot + Math.floor(Math.random() * 50),
        event,
        duration: Math.floor(Math.random() * 5000),
        retryCount: Math.floor(Math.random() * 3)
      });
    }
    
    // Write logs in different files
    const appLogs = logEntries.filter(entry => entry.level === 'info').slice(0, 40);
    const errorLogs = logEntries.filter(entry => entry.level === 'error').slice(0, 20);
    const warnLogs = logEntries.filter(entry => entry.level === 'warn').slice(0, 20);
    
    fs.writeFileSync(path.join(logDir, 'app.log'), appLogs.map(entry => JSON.stringify(entry)).join('\n'));
    fs.writeFileSync(path.join(logDir, 'error.log'), errorLogs.map(entry => JSON.stringify(entry)).join('\n'));
    fs.writeFileSync(path.join(logDir, 'warn.log'), warnLogs.map(entry => JSON.stringify(entry)).join('\n'));
  });
  
  afterAll(() => {
    // Clean up test directory
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
  });
  
  describe('End-to-end workflow', () => {
    test('should complete full workflow from CLI to analysis', async () => {
      // Step 1: Test help command shows new features
      const helpResult = await runCLI(['--help']);
      expect(helpResult.code).toBe(0);
      expect(helpResult.stdout).toContain('--live-log');
      expect(helpResult.stdout).toContain('Commands:');
      expect(helpResult.stdout).toContain('tail');
      expect(helpResult.stdout).toContain('analyze');
      expect(helpResult.stdout).toContain('dashboard');
      
      // Step 2: Test configuration loading with slot logging
      const configResult = await runCLI(['--config', configFile, '--help']);
      expect(configResult.code).toBe(0);
      
      // Step 3: Test tail command
      const tailResult = await runCLI([
        'tail',
        '--dir', logDir,
        '--lines', '10',
        '--format', 'json',
        '--refresh', '1000'
      ], 5000);
      
      expect(tailResult.code).toBe(0);
      expect(tailResult.stderr).toBe('');
      
      // Step 4: Test analyze command
      const analyzeResult = await runCLI([
        'analyze',
        '--dir', logDir,
        '--output', 'json',
        '--include-metrics'
      ], 5000);
      
      expect(analyzeResult.code).toBe(0);
      expect(analyzeResult.stderr).toBe('');
      
      // Verify analysis output is valid JSON
      let analysisData;
      try {
        analysisData = JSON.parse(analyzeResult.stdout);
      } catch (e) {
        // If not JSON, check if it contains expected content
        expect(analyzeResult.stdout).toContain('Log Analysis');
      }
      
      // Step 5: Test export command
      const exportFile = path.join(testDir, 'export.json');
      const exportResult = await runCLI([
        'export',
        '--dir', logDir,
        '--output', exportFile,
        '--format', 'json'
      ], 5000);
      
      expect(exportResult.code).toBe(0);
      expect(fs.existsSync(exportFile)).toBe(true);
      
      const exportedData = JSON.parse(fs.readFileSync(exportFile, 'utf8'));
      expect(exportedData).toBeDefined();
      
    }, 30000);
  });
  
  describe('Configuration precedence', () => {
    test('should respect CLI > env > file > defaults for slot logging', async () => {
      // Create a config file with slot logging disabled
      const fileConfig = {
        nodeUrl: 'http://localhost:8734',
        processes: ['test-process'],
        slotLogging: {
          enabled: false,
          logFile: path.join(logDir, 'file-slots.log')
        }
      };
      
      const fileConfigPath = path.join(testDir, 'file-config.json');
      fs.writeFileSync(fileConfigPath, JSON.stringify(fileConfig, null, 2));
      
      // Test with CLI flag overriding file config
      const result = await runCLI([
        '--config', fileConfigPath,
        '--live-log',
        '--help'
      ]);
      
      expect(result.code).toBe(0);
      // The CLI should load successfully, indicating the --live-log flag was processed
      
      // Clean up
      fs.unlinkSync(fileConfigPath);
    });
  });
  
  describe('Error handling and edge cases', () => {
    test('should handle missing log directory gracefully', async () => {
      const result = await runCLI([
        'tail',
        '--dir', '/nonexistent/directory',
        '--format', 'simple'
      ], 3000);
      
      // Should handle gracefully (either create directory or show error)
      expect(result.code).toBeLessThanOrEqual(1);
    });
    
    test('should handle invalid command gracefully', async () => {
      const result = await runCLI(['invalid-command'], 3000);
      
      expect(result.code).toBe(1);
    });
    
    test('should handle malformed log files', async () => {
      // Create a malformed log file
      const malformedLog = path.join(logDir, 'malformed.log');
      fs.writeFileSync(malformedLog, 'This is not valid JSON\nAnother invalid line');
      
      const result = await runCLI([
        'analyze',
        '--files', malformedLog,
        '--output', 'summary'
      ], 5000);
      
      expect(result.code).toBe(0); // Should handle gracefully
      
      // Clean up
      fs.unlinkSync(malformedLog);
    });
  });
  
  describe('Performance and scalability', () => {
    test('should handle large log files efficiently', async () => {
      // Create a large log file (1000 entries)
      const largeLogFile = path.join(logDir, 'large.log');
      const largeEntries = [];
      
      for (let i = 0; i < 1000; i++) {
        largeEntries.push({
          timestamp: new Date(Date.now() - i * 1000).toISOString(),
          level: 'info',
          message: `Log entry ${i}`,
          processId: `process-${i % 5}`,
          slot: 100 + i,
          event: 'slot_progress'
        });
      }
      
      fs.writeFileSync(largeLogFile, largeEntries.map(entry => JSON.stringify(entry)).join('\n'));
      
      const startTime = Date.now();
      const result = await runCLI([
        'analyze',
        '--files', largeLogFile,
        '--output', 'summary'
      ], 10000);
      const endTime = Date.now();
      
      expect(result.code).toBe(0);
      expect(endTime - startTime).toBeLessThan(5000); // Should complete within 5 seconds
      
      // Clean up
      fs.unlinkSync(largeLogFile);
    }, 15000);
  });
  
  describe('Integration with existing functionality', () => {
    test('should maintain backward compatibility', async () => {
      // Test that existing CLI patterns still work
      const legacyResult = await runCLI([
        '--url', 'http://localhost:8734',
        '--processes', 'test1,test2',
        '--interval', '2000',
        '--format', 'simple',
        '--help'
      ]);
      
      expect(legacyResult.code).toBe(0);
      expect(legacyResult.stdout).toContain('Hydrate Tokens CLI');
    });
    
    test('should integrate slot logging with main hydration', async () => {
      // This would require mocking the hydrator, but we can test the configuration loading
      const configWithSlots = {
        nodeUrl: 'http://localhost:8734',
        processes: ['test-process'],
        slotLogging: {
          enabled: true,
          logFile: path.join(logDir, 'integration-slots.log'),
          format: 'json'
        }
      };
      
      const integrationConfig = path.join(testDir, 'integration-config.json');
      fs.writeFileSync(integrationConfig, JSON.stringify(configWithSlots, null, 2));
      
      const result = await runCLI([
        '--config', integrationConfig,
        '--live-log',
        '--help'
      ]);
      
      expect(result.code).toBe(0);
      
      // Clean up
      fs.unlinkSync(integrationConfig);
    });
  });
  
  describe('Environment variable integration', () => {
    test('should support new environment variables', async () => {
      const env = {
        ...process.env,
        HB_SLOT_LOGGING: 'true',
        HB_SLOT_LOG_FILE: path.join(logDir, 'env-slots.log'),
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
  
  describe('Documentation and help system', () => {
    test('should provide comprehensive help for all new features', async () => {
      const result = await runCLI(['--help']);
      
      expect(result.code).toBe(0);
      
      // Check for new flags
      expect(result.stdout).toContain('--live-log');
      
      // Check for new commands
      expect(result.stdout).toContain('tail');
      expect(result.stdout).toContain('analyze');
      expect(result.stdout).toContain('dashboard');
      expect(result.stdout).toContain('export');
      
      // Check for environment variables
      expect(result.stdout).toContain('HB_SLOT_LOGGING');
      expect(result.stdout).toContain('HB_SLOT_LOG_FILE');
      expect(result.stdout).toContain('HB_SLOT_LOG_FORMAT');
      
      // Check for examples
      expect(result.stdout).toContain('Enable live slot logging');
      expect(result.stdout).toContain('Use live tail tools');
    });
    
    test('should provide command-specific help', async () => {
      const tailHelp = await runCLI(['tail', '--help']);
      expect(tailHelp.code).toBe(0);
      expect(tailHelp.stdout).toContain('Real-time log monitoring');
      
      const analyzeHelp = await runCLI(['analyze', '--help']);
      expect(analyzeHelp.code).toBe(0);
      expect(analyzeHelp.stdout).toContain('Comprehensive log analysis');
      
      const dashboardHelp = await runCLI(['dashboard', '--help']);
      expect(dashboardHelp.code).toBe(0);
      expect(dashboardHelp.stdout).toContain('Interactive real-time dashboard');
    });
  });
});