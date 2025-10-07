const fs = require('fs');
const path = require('path');
const { loadConfiguration, parseProcesses } = require('../src/config');

describe('Configuration System', () => {
  const originalEnv = process.env;
  const originalArgv = process.argv;

  beforeEach(() => {
    // Reset environment and argv
    process.env = { ...originalEnv };
    process.argv = [...originalArgv];
    
    // Remove any existing config files
    ['config.json', 'config.yaml', 'config.yml'].forEach(file => {
      if (fs.existsSync(file)) {
        fs.unlinkSync(file);
      }
    });
  });

  afterEach(() => {
    process.env = originalEnv;
    process.argv = originalArgv;
  });

  describe('parseProcesses', () => {
    test('should parse comma-separated string', () => {
      const result = parseProcesses('process1,process2,process3');
      expect(result).toEqual(['process1', 'process2', 'process3']);
    });

    test('should handle array input', () => {
      const result = parseProcesses(['process1', 'process2']);
      expect(result).toEqual(['process1', 'process2']);
    });

    test('should handle empty input', () => {
      expect(parseProcesses(null)).toEqual([]);
      expect(parseProcesses(undefined)).toEqual([]);
      expect(parseProcesses('')).toEqual([]);
    });

    test('should trim whitespace', () => {
      const result = parseProcesses(' process1 , process2 , process3 ');
      expect(result).toEqual(['process1', 'process2', 'process3']);
    });

    test('should filter empty strings', () => {
      const result = parseProcesses('process1,,process2,,');
      expect(result).toEqual(['process1', 'process2']);
    });
  });

  describe('loadConfiguration', () => {
    test('should load default configuration', () => {
      // Mock process.argv to avoid CLI arguments
      process.argv = ['node', 'script.js'];
      
      const config = loadConfiguration();
      expect(config.nodeUrl).toBe('http://localhost:8734');
      expect(config.processes).toEqual([]);
      expect(config.waiting.interval).toBe(2000);
      expect(config.output.format).toBe('simple');
    });

    test('should override with environment variables', () => {
      process.env.HB_URL = 'https://custom-url.com';
      process.env.HB_PROCESSES = 'proc1,proc2';
      process.env.HB_INTERVAL = '5000';
      process.env.HB_FORMAT = 'json';
      
      const config = loadConfiguration();
      expect(config.nodeUrl).toBe('https://custom-url.com');
      expect(config.processes).toEqual(['proc1', 'proc2']);
      expect(config.waiting.interval).toBe(5000);
      expect(config.output.format).toBe('json');
    });

    test('should override with CLI arguments', () => {
      // Mock process.argv with CLI arguments
      process.argv = [
        'node', 'script.js',
        '--url', 'https://cli-url.com',
        '--processes', 'cli1,cli2',
        '--interval', '3000',
        '--format', 'table'
      ];
      
      const config = loadConfiguration();
      expect(config.nodeUrl).toBe('https://cli-url.com');
      expect(config.processes).toEqual(['cli1', 'cli2']);
      expect(config.waiting.interval).toBe(3000);
      expect(config.output.format).toBe('table');
    });

    test('should load configuration from file', () => {
      const configContent = {
        nodeUrl: 'https://file-url.com',
        processes: ['file1', 'file2'],
        waiting: { interval: 4000 },
        output: { format: 'json' }
      };
      
      fs.writeFileSync('config.json', JSON.stringify(configContent));
      
      const config = loadConfiguration();
      expect(config.nodeUrl).toBe('https://file-url.com');
      expect(config.processes).toEqual(['file1', 'file2']);
      expect(config.waiting.interval).toBe(4000);
      expect(config.output.format).toBe('json');
    });

    test('should follow precedence: CLI > env > file > defaults', () => {
      // Create config file
      const fileConfig = {
        nodeUrl: 'https://file-url.com',
        processes: ['file1'],
        waiting: { interval: 4000 }
      };
      fs.writeFileSync('config.json', JSON.stringify(fileConfig));
      
      // Set environment variables
      process.env.HB_URL = 'https://env-url.com';
      process.env.HB_PROCESSES = 'env1,env2';
      
      // Set CLI arguments
      process.argv = [
        'node', 'script.js',
        '--url', 'https://cli-url.com',
        '--processes', 'cli1'
      ];
      
      const config = loadConfiguration();
      
      // CLI should take precedence
      expect(config.nodeUrl).toBe('https://cli-url.com');
      expect(config.processes).toEqual(['cli1']);
      // File config should be used for other values
      expect(config.waiting.interval).toBe(4000);
    });

    test('should validate configuration', () => {
      process.argv = ['node', 'script.js', '--url', 'invalid-url'];
      
      expect(() => loadConfiguration()).toThrow('Configuration validation failed');
    });

    test('should handle missing processes', () => {
      process.argv = ['node', 'script.js'];
      
      const config = loadConfiguration();
      expect(config.processes).toEqual([]);
    });

    test('should handle YAML config files', () => {
      const yamlContent = `
nodeUrl: https://yaml-url.com
processes:
  - yaml1
  - yaml2
waiting:
  interval: 6000
output:
  format: table
      `;
      
      fs.writeFileSync('config.yaml', yamlContent);
      process.argv = ['node', 'script.js', '--config', 'config.yaml'];
      
      const config = loadConfiguration();
      expect(config.nodeUrl).toBe('https://yaml-url.com');
      expect(config.processes).toEqual(['yaml1', 'yaml2']);
      expect(config.waiting.interval).toBe(6000);
      expect(config.output.format).toBe('table');
    });
  });
});