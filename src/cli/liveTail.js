/**
 * Live Tail CLI Tool for real-time log monitoring and analysis
 * Implements file watching, filtering, and multiple output formats
 */

const fs = require('fs');
const path = require('path');
const chokidar = require('chokidar');
const { EventEmitter } = require('events');
const { Logger } = require('../utils/logger');
const { ErrorHandler, ValidationError } = require('../utils/errors');

/**
 * Live Tail CLI Tool for real-time log monitoring
 */
class LiveTail extends EventEmitter {
  constructor(options = {}) {
    super();
    
    this.options = {
      logFile: options.logFile || null,
      logDir: options.logDir || './logs',
      format: options.format || 'simple', // simple, detailed, json
      follow: options.follow !== false,
      tailLines: options.tailLines || 100,
      refreshInterval: options.refreshInterval || 1000,
      colors: options.colors !== false,
      showStats: options.showStats !== false,
      ...options
    };
    
    this.logger = options.logger || new Logger({
      level: options.logLevel || 'info',
      colors: this.options.colors
    });
    
    this.errorHandler = new ErrorHandler(this.logger);
    
    // State management
    this.watcher = null;
    this.logBuffer = [];
    this.filters = new Map();
    this.stats = {
      totalLines: 0,
      errorLines: 0,
      warningLines: 0,
      infoLines: 0,
      debugLines: 0,
      startTime: Date.now()
    };
    
    // Filtering state
    this.activeFilters = {
      processId: null,
      slotRange: null,
      errorTypes: [],
      searchTerm: null,
      level: null
    };
    
    this.isRunning = false;
    this.updateTimer = null;
  }
  
  /**
   * Initialize the live tail
   */
  async initialize() {
    try {
      this.logger.info('Initializing live tail...');
      
      // Validate log source
      if (this.options.logFile) {
        if (!fs.existsSync(this.options.logFile)) {
          throw new ValidationError(`Log file not found: ${this.options.logFile}`);
        }
      } else if (this.options.logDir) {
        if (!fs.existsSync(this.options.logDir)) {
          fs.mkdirSync(this.options.logDir, { recursive: true });
        }
      }
      
      // Setup file watching
      await this.setupFileWatching();
      
      // Load initial log data
      await this.loadInitialLogs();
      
      this.logger.info('Live tail initialized successfully');
      
    } catch (error) {
      this.errorHandler.handle(error, { type: 'initialization' });
      throw error;
    }
  }
  
  /**
   * Setup file watching using chokidar
   */
  async setupFileWatching() {
    const watchPath = this.options.logFile || this.options.logDir;
    
    this.watcher = chokidar.watch(watchPath, {
      persistent: true,
      ignoreInitial: false,
      followSymlinks: false,
      ignorePermissionErrors: true,
      interval: 100,
      binaryInterval: 300,
      disableGlobbing: false,
      enableBinaryInterval: true,
      usePolling: false,
      awaitWriteFinish: {
        stabilityThreshold: 200,
        pollInterval: 100
      }
    });
    
    // Set up event handlers
    this.watcher
      .on('add', (path) => this.handleFileAdd(path))
      .on('change', (path) => this.handleFileChange(path))
      .on('unlink', (path) => this.handleFileRemove(path))
      .on('error', (error) => this.handleWatcherError(error));
    
    this.logger.debug(`File watching setup for: ${watchPath}`);
  }
  
  /**
   * Handle file addition
   */
  handleFileAdd(filePath) {
    this.logger.debug(`New log file detected: ${filePath}`);
    this.processLogFile(filePath);
  }
  
  /**
   * Handle file changes
   */
  handleFileChange(filePath) {
    this.logger.debug(`Log file changed: ${filePath}`);
    this.processLogFile(filePath, true);
  }
  
  /**
   * Handle file removal
   */
  handleFileRemove(filePath) {
    this.logger.debug(`Log file removed: ${filePath}`);
    // Remove from buffer if needed
    this.logBuffer = this.logBuffer.filter(entry => entry.file !== filePath);
  }
  
  /**
   * Handle watcher errors
   */
  handleWatcherError(error) {
    this.errorHandler.handle(error, { type: 'file_watcher' });
  }
  
  /**
   * Process a log file
   */
  async processLogFile(filePath, isUpdate = false) {
    try {
      const stats = fs.statSync(filePath);
      const content = fs.readFileSync(filePath, 'utf8');
      const lines = content.split('\n').filter(line => line.trim());
      
      if (isUpdate) {
        // For updates, only process new lines
        const existingEntry = this.logBuffer.find(entry => entry.file === filePath);
        const lastLineCount = existingEntry ? existingEntry.lines.length : 0;
        const newLines = lines.slice(lastLineCount);
        
        if (newLines.length > 0) {
          this.processLogLines(newLines, filePath);
        }
      } else {
        // For new files, process all lines (or last N lines if tailLines is set)
        const linesToProcess = this.options.tailLines ? 
          lines.slice(-this.options.tailLines) : lines;
        
        this.processLogLines(linesToProcess, filePath);
      }
      
    } catch (error) {
      this.errorHandler.handle(error, { type: 'file_processing', file: filePath });
    }
  }
  
  /**
   * Process log lines
   */
  processLogLines(lines, filePath) {
    lines.forEach(line => {
      try {
        const parsedLine = this.parseLogLine(line, filePath);
        if (parsedLine) {
          this.logBuffer.push(parsedLine);
          this.updateStats(parsedLine);
          this.emit('log', parsedLine);
        }
      } catch (error) {
        this.logger.debug(`Failed to parse log line: ${line}`);
      }
    });
    
    // Keep buffer size manageable
    if (this.logBuffer.length > 10000) {
      this.logBuffer = this.logBuffer.slice(-5000);
    }
  }
  
  /**
   * Parse a log line
   */
  parseLogLine(line, filePath) {
    try {
      // Try to parse as JSON first
      if (line.startsWith('{')) {
        const parsed = JSON.parse(line);
        return {
          ...parsed,
          file: filePath,
          raw: line,
          timestamp: parsed.timestamp || new Date().toISOString()
        };
      }
      
      // Parse structured log format
      // Example: "2024-01-01T12:00:00.000Z [INFO] Process: slot_start slot: 123"
      const match = line.match(/^(\S+)\s+\[(\w+)\]\s+(.+)$/);
      if (match) {
        const [, timestamp, level, message] = match;
        return {
          timestamp,
          level: level.toLowerCase(),
          message: message.trim(),
          file: filePath,
          raw: line
        };
      }
      
      // Fallback: treat as plain text
      return {
        timestamp: new Date().toISOString(),
        level: 'info',
        message: line.trim(),
        file: filePath,
        raw: line
      };
      
    } catch (error) {
      return null;
    }
  }
  
  /**
   * Update statistics
   */
  updateStats(parsedLine) {
    this.stats.totalLines++;
    
    switch (parsedLine.level) {
      case 'error':
        this.stats.errorLines++;
        break;
      case 'warn':
      case 'warning':
        this.stats.warningLines++;
        break;
      case 'info':
        this.stats.infoLines++;
        break;
      case 'debug':
        this.stats.debugLines++;
        break;
    }
  }
  
  /**
   * Load initial logs
   */
  async loadInitialLogs() {
    if (this.options.logFile) {
      await this.processLogFile(this.options.logFile);
    } else if (this.options.logDir) {
      const logFiles = this.getLogFiles();
      for (const file of logFiles) {
        await this.processLogFile(file);
      }
    }
  }
  
  /**
   * Get log files from directory
   */
  getLogFiles() {
    try {
      const files = fs.readdirSync(this.options.logDir);
      return files
        .filter(file => file.endsWith('.log') || file.endsWith('.json'))
        .map(file => path.join(this.options.logDir, file))
        .sort((a, b) => {
          const statA = fs.statSync(a);
          const statB = fs.statSync(b);
          return statB.mtime - statA.mtime; // Most recent first
        });
    } catch (error) {
      this.errorHandler.handle(error, { type: 'directory_reading' });
      return [];
    }
  }
  
  /**
   * Set filter
   */
  setFilter(type, value) {
    this.activeFilters[type] = value;
    this.logger.debug(`Filter set: ${type} = ${value}`);
  }
  
  /**
   * Clear filter
   */
  clearFilter(type) {
    this.activeFilters[type] = null;
    this.logger.debug(`Filter cleared: ${type}`);
  }
  
  /**
   * Clear all filters
   */
  clearAllFilters() {
    this.activeFilters = {
      processId: null,
      slotRange: null,
      errorTypes: [],
      searchTerm: null,
      level: null
    };
    this.logger.debug('All filters cleared');
  }
  
  /**
   * Apply filters to log entries
   */
  applyFilters(entries) {
    return entries.filter(entry => {
      // Process ID filter
      if (this.activeFilters.processId && 
          entry.processId !== this.activeFilters.processId) {
        return false;
      }
      
      // Slot range filter
      if (this.activeFilters.slotRange && entry.slot) {
        const [min, max] = this.activeFilters.slotRange;
        if (entry.slot < min || entry.slot > max) {
          return false;
        }
      }
      
      // Error types filter
      if (this.activeFilters.errorTypes.length > 0 && 
          !this.activeFilters.errorTypes.includes(entry.errorType)) {
        return false;
      }
      
      // Search term filter
      if (this.activeFilters.searchTerm && 
          !entry.message.toLowerCase().includes(this.activeFilters.searchTerm.toLowerCase())) {
        return false;
      }
      
      // Level filter
      if (this.activeFilters.level && entry.level !== this.activeFilters.level) {
        return false;
      }
      
      return true;
    });
  }
  
  /**
   * Get filtered log entries
   */
  getFilteredEntries() {
    return this.applyFilters(this.logBuffer);
  }
  
  /**
   * Display logs in specified format
   */
  displayLogs() {
    const filteredEntries = this.getFilteredEntries();
    
    switch (this.options.format) {
      case 'json':
        this.displayJsonFormat(filteredEntries);
        break;
      case 'detailed':
        this.displayDetailedFormat(filteredEntries);
        break;
      case 'simple':
      default:
        this.displaySimpleFormat(filteredEntries);
        break;
    }
    
    if (this.options.showStats) {
      this.displayStats();
    }
  }
  
  /**
   * Display simple format
   */
  displaySimpleFormat(entries) {
    console.clear();
    console.log('=== Live Log Tail ===');
    console.log(`Showing ${entries.length} entries (filtered from ${this.logBuffer.length})`);
    console.log('');
    
    entries.slice(-50).forEach(entry => {
      const time = new Date(entry.timestamp).toLocaleTimeString();
      const level = entry.level.toUpperCase().padEnd(5);
      const message = entry.message || entry.event || 'Unknown event';
      
      console.log(`${time} [${level}] ${message}`);
    });
  }
  
  /**
   * Display detailed format
   */
  displayDetailedFormat(entries) {
    console.clear();
    console.log('=== Live Log Tail (Detailed) ===');
    console.log(`Showing ${entries.length} entries (filtered from ${this.logBuffer.length})`);
    console.log('');
    
    entries.slice(-20).forEach(entry => {
      console.log('---');
      console.log(`Time: ${entry.timestamp}`);
      console.log(`Level: ${entry.level}`);
      console.log(`Event: ${entry.event || 'N/A'}`);
      console.log(`Process: ${entry.processId || 'N/A'}`);
      console.log(`Slot: ${entry.slot || 'N/A'}`);
      console.log(`Message: ${entry.message || 'N/A'}`);
      
      if (entry.error) {
        console.log(`Error: ${entry.error}`);
      }
      
      if (entry.duration) {
        console.log(`Duration: ${entry.duration}ms`);
      }
    });
  }
  
  /**
   * Display JSON format
   */
  displayJsonFormat(entries) {
    const output = {
      timestamp: new Date().toISOString(),
      stats: this.stats,
      filters: this.activeFilters,
      entries: entries.slice(-20)
    };
    
    console.log(JSON.stringify(output, null, 2));
  }
  
  /**
   * Display statistics
   */
  displayStats() {
    console.log('');
    console.log('=== Statistics ===');
    console.log(`Total lines: ${this.stats.totalLines}`);
    console.log(`Errors: ${this.stats.errorLines}`);
    console.log(`Warnings: ${this.stats.warningLines}`);
    console.log(`Info: ${this.stats.infoLines}`);
    console.log(`Debug: ${this.stats.debugLines}`);
    console.log(`Uptime: ${Math.round((Date.now() - this.stats.startTime) / 1000)}s`);
  }
  
  /**
   * Start live tail
   */
  async start() {
    try {
      await this.initialize();
      this.isRunning = true;
      
      this.logger.info('Live tail started. Press Ctrl+C to stop.');
      
      // Start display update timer
      this.updateTimer = setInterval(() => {
        if (this.isRunning) {
          this.displayLogs();
        }
      }, this.options.refreshInterval);
      
      // Handle graceful shutdown
      process.on('SIGINT', () => this.stop());
      process.on('SIGTERM', () => this.stop());
      
    } catch (error) {
      this.errorHandler.handle(error, { type: 'startup' });
      throw error;
    }
  }
  
  /**
   * Stop live tail
   */
  stop(exitProcess = true) {
    this.logger.info('Stopping live tail...');
    this.isRunning = false;
    
    if (this.updateTimer) {
      clearInterval(this.updateTimer);
      this.updateTimer = null;
    }
    
    if (this.watcher) {
      this.watcher.close();
      this.watcher = null;
    }
    
    this.emit('stop');
    
    if (exitProcess) {
      process.exit(0);
    }
  }
  
  /**
   * Export current data
   */
  exportData(format = 'json') {
    const data = {
      timestamp: new Date().toISOString(),
      stats: this.stats,
      filters: this.activeFilters,
      entries: this.getFilteredEntries()
    };
    
    switch (format) {
      case 'json':
        return JSON.stringify(data, null, 2);
      
      case 'csv':
        return this.convertToCsv(data.entries);
      
      default:
        throw new Error(`Unsupported export format: ${format}`);
    }
  }
  
  /**
   * Convert entries to CSV
   */
  convertToCsv(entries) {
    if (entries.length === 0) return '';
    
    const headers = Object.keys(entries[0]).filter(key => key !== 'raw');
    const csv = [headers.join(',')];
    
    entries.forEach(entry => {
      const row = headers.map(header => {
        const value = entry[header];
        return typeof value === 'string' && value.includes(',') ? 
          `"${value.replace(/"/g, '""')}"` : value;
      });
      csv.push(row.join(','));
    });
    
    return csv.join('\n');
  }
}

module.exports = { LiveTail };