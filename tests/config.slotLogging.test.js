/**
 * Tests for slot logging configuration options
 */

const fs = require('fs');
const { loadConfiguration, parseProcesses } = require('../src/config');

describe('Slot Logging Configuration', () => {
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

  describe('Default slot logging configuration', () => {
    test('should have slot logging disabled by default', () => {
      process.argv = ['node', 'script.js'];
      
      const config = loadConfiguration();
      expect(config.slotLogging).toBeDefined();
      expect(config.slotLogging.enabled).toBe(false);
      expect(config.slotLogging.logFile).toBeNull();
      expect(config.slotLogging.format).toBe('json');
      expect(config.slotLogging.includeMetrics).toBe(true);
    });
  });

  describe('CLI slot logging options', () => {
    test('should enable slot logging with --live-log flag', () => {
      process.argv = [
        'node', 'script.js',
        '--live-log'
      ];
      
      const config = loadConfiguration();
      expect(config.slotLogging.enabled).toBe(true);
    });
    
    test('should not enable slot logging without --live-log flag', () => {
      process.argv = ['node', 'script.js'];
      
      const config = loadConfiguration();
      expect(config.slotLogging.enabled).toBe(false);
    });
  });

  describe('Environment variable slot logging options', () => {
    test('should enable slot logging with HB_SLOT_LOGGING=true', () => {
      process.env.HB_SLOT_LOGGING = 'true';
      process.argv = ['node', 'script.js'];
      
      const config = loadConfiguration();
      expect(config.slotLogging.enabled).toBe(true);
    });
    
    test('should disable slot logging with HB_SLOT_LOGGING=false', () => {
      process.env.HB_SLOT_LOGGING = 'false';
      process.argv = ['node', 'script.js'];
      
      const config = loadConfiguration();
      expect(config.slotLogging.enabled).toBe(false);
    });
    
    test('should set slot log file with HB_SLOT_LOG_FILE', () => {
      process.env.HB_SLOT_LOG_FILE = '/logs/slot-events.log';
      process.argv = ['node', 'script.js'];
      
      const config = loadConfiguration();
      expect(config.slotLogging.logFile).toBe('/logs/slot-events.log');
    });
    
    test('should set slot log format with HB_SLOT_LOG_FORMAT', () => {
      process.env.HB_SLOT_LOG_FORMAT = 'structured';
      process.argv = ['node', 'script.js'];
      
      const config = loadConfiguration();
      expect(config.slotLogging.format).toBe('structured');
    });
  });

  describe('File-based slot logging configuration', () => {
    test('should load slot logging config from JSON file', () => {
      const configContent = {
        nodeUrl: 'https://test.com',
        processes: ['proc1'],
        slotLogging: {
          enabled: true,
          logFile: '/logs/slots.log',
          format: 'structured',
          includeMetrics: false
        }
      };
      
      fs.writeFileSync('config.json', JSON.stringify(configContent));
      process.argv = ['node', 'script.js', '--config', 'config.json'];
      
      const config = loadConfiguration();
      expect(config.slotLogging.enabled).toBe(true);
      expect(config.slotLogging.logFile).toBe('/logs/slots.log');
      expect(config.slotLogging.format).toBe('structured');
      expect(config.slotLogging.includeMetrics).toBe(false);
    });
    
    test('should load slot logging config from YAML file', () => {
      const yamlContent = `
nodeUrl: https://yaml-test.com
processes:
  - yaml1
slotLogging:
  enabled: true
  logFile: /logs/yaml-slots.log
  format: json
  includeMetrics: true
      `;
      
      fs.writeFileSync('config.yaml', yamlContent);
      process.argv = ['node', 'script.js', '--config', 'config.yaml'];
      
      const config = loadConfiguration();
      expect(config.slotLogging.enabled).toBe(true);
      expect(config.slotLogging.logFile).toBe('/logs/yaml-slots.log');
      expect(config.slotLogging.format).toBe('json');
      expect(config.slotLogging.includeMetrics).toBe(true);
    });
  });

  describe('Configuration precedence', () => {
    test('should follow precedence: CLI > env > file > defaults for slot logging', () => {
      // Create config file with slot logging disabled
      const fileConfig = {
        nodeUrl: 'https://file-url.com',
        processes: ['file1'],
        slotLogging: {
          enabled: false,
          logFile: '/logs/file-slots.log'
        }
      };
      fs.writeFileSync('config.json', JSON.stringify(fileConfig));
      
      // Set environment variable to enable slot logging
      process.env.HB_SLOT_LOGGING = 'false';
      
      // Set CLI flag to enable slot logging (should take precedence)
      process.argv = [
        'node', 'script.js',
        '--config', 'config.json',
        '--live-log'
      ];
      
      const config = loadConfiguration();
      
      // CLI flag should take precedence over env and file
      expect(config.slotLogging.enabled).toBe(true);
      expect(config.slotLogging.logFile).toBe('/logs/file-slots.log'); // From file config
    });
    
    test('should merge slot logging configurations correctly', () => {
      // Create config file with some slot logging settings
      const fileConfig = {
        nodeUrl: 'https://file-url.com',
        processes: ['file1'],
        slotLogging: {
          logFile: '/logs/file-slots.log',
          format: 'structured'
        }
      };
      fs.writeFileSync('config.json', JSON.stringify(fileConfig));
      
      // Set environment variable for enabled status
      process.env.HB_SLOT_LOGGING = 'true';
      
      process.argv = ['node', 'script.js', '--config', 'config.json'];
      
      const config = loadConfiguration();
      
      // Should merge all sources
      expect(config.slotLogging.enabled).toBe(true); // From env
      expect(config.slotLogging.logFile).toBe('/logs/file-slots.log'); // From file
      expect(config.slotLogging.format).toBe('structured'); // From file
      expect(config.slotLogging.includeMetrics).toBe(true); // From defaults
    });
  });

  describe('Slot logging validation', () => {
    test('should validate slot logging format', () => {
      const configContent = {
        nodeUrl: 'https://test.com',
        processes: ['proc1'],
        slotLogging: {
          enabled: true,
          format: 'invalid-format'
        }
      };
      
      fs.writeFileSync('config.json', JSON.stringify(configContent));
      process.argv = ['node', 'script.js', '--config', 'config.json'];
      
      expect(() => loadConfiguration()).toThrow('slotLogging.format must be one of: json, structured');
    });
    
    test('should accept valid slot logging formats', () => {
      const configContent = {
        nodeUrl: 'https://test.com',
        processes: ['proc1'],
        slotLogging: {
          enabled: true,
          format: 'json'
        }
      };
      
      fs.writeFileSync('config.json', JSON.stringify(configContent));
      process.argv = ['node', 'script.js', '--config', 'config.json'];
      
      const config = loadConfiguration();
      expect(config.slotLogging.format).toBe('json');
    });
  });

  describe('Backward compatibility', () => {
    test('should work without slot logging configuration', () => {
      const configContent = {
        nodeUrl: 'https://test.com',
        processes: ['proc1'],
        output: {
          format: 'simple',
          logLevel: 'info'
        }
      };
      
      fs.writeFileSync('config.json', JSON.stringify(configContent));
      process.argv = ['node', 'script.js', '--config', 'config.json'];
      
      const config = loadConfiguration();
      expect(config.slotLogging).toBeDefined();
      expect(config.slotLogging.enabled).toBe(false);
      expect(config.nodeUrl).toBe('https://test.com');
      expect(config.processes).toEqual(['proc1']);
    });
    
    test('should maintain existing configuration behavior', () => {
      process.argv = [
        'node', 'script.js',
        '--url', 'https://cli-url.com',
        '--processes', 'cli1,cli2',
        '--interval', '3000',
        '--format', 'table'
      ];
      
      const config = loadConfiguration();
      
      // Existing config should work as before
      expect(config.nodeUrl).toBe('https://cli-url.com');
      expect(config.processes).toEqual(['cli1', 'cli2']);
      expect(config.waiting.interval).toBe(3000);
      expect(config.output.format).toBe('table');
      
      // Slot logging should use defaults
      expect(config.slotLogging.enabled).toBe(false);
      expect(config.slotLogging.format).toBe('json');
    });
  });

  describe('Edge cases', () => {
    test('should handle empty slot logging object in config file', () => {
      const configContent = {
        nodeUrl: 'https://test.com',
        processes: ['proc1'],
        slotLogging: {}
      };
      
      fs.writeFileSync('config.json', JSON.stringify(configContent));
      process.argv = ['node', 'script.js', '--config', 'config.json'];
      
      const config = loadConfiguration();
      expect(config.slotLogging).toBeDefined();
      expect(config.slotLogging.enabled).toBe(false); // Default value
      expect(config.slotLogging.format).toBe('json'); // Default value
    });
    
    test('should handle null slot logging values', () => {
      const configContent = {
        nodeUrl: 'https://test.com',
        processes: ['proc1'],
        slotLogging: {
          enabled: null,
          logFile: null,
          format: null
        }
      };
      
      fs.writeFileSync('config.json', JSON.stringify(configContent));
      process.argv = ['node', 'script.js', '--config', 'config.json'];
      
      const config = loadConfiguration();
      expect(config.slotLogging.enabled).toBe(false); // Should use default
      expect(config.slotLogging.logFile).toBeNull();
      expect(config.slotLogging.format).toBe('json'); // Should use default
    });
    
    test('should handle boolean string values in environment variables', () => {
      process.env.HB_SLOT_LOGGING = 'TRUE';
      process.argv = ['node', 'script.js'];
      
      const config = loadConfiguration();
      expect(config.slotLogging.enabled).toBe(true);
    });
  });
});