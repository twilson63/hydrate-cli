/**
 * Performance Optimization Features for hydrate-tokens CLI
 * Provides log compression, intelligent retention policies, memory optimization,
 * disk I/O optimization, and configurable performance tuning
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { EventEmitter } = require('events');
const { Logger } = require('./logger');
const { HydrateTokensError } = require('./errors');

/**
 * Performance Optimizer for system resource management
 * @extends EventEmitter
 */
class PerformanceOptimizer extends EventEmitter {
  constructor(options = {}) {
    super();
    
    this.logger = options.logger || new Logger({ level: 'info' });
    this.logDir = options.logDir || './logs';
    this.compressionThreshold = options.compressionThreshold || 10 * 1024 * 1024; // 10MB
    this.retentionDays = options.retentionDays || 30;
    this.maxMemoryUsage = options.maxMemoryUsage || 512 * 1024 * 1024; // 512MB
    this.bufferSize = options.bufferSize || 64 * 1024; // 64KB
    this.cleanupInterval = options.cleanupInterval || 3600000; // 1 hour
    
    // Performance tracking
    this.performanceMetrics = {
      compressionStats: {
        totalCompressed: 0,
        totalSavedBytes: 0,
        averageCompressionRatio: 0,
        lastCompression: null
      },
      memoryStats: {
        peakUsage: 0,
        currentUsage: 0,
        cleanupCount: 0,
        lastCleanup: null
      },
      ioStats: {
        totalWrites: 0,
        totalBytesWritten: 0,
        bufferedWrites: 0,
        averageWriteSize: 0
      }
    };
    
    // Optimization state
    this.writeBuffers = new Map();
    this.compressionQueue = [];
    this.isCompressing = false;
    this.cleanupTimer = null;
    
    // Memory monitoring
    this.memoryMonitor = null;
    this.memoryCheckInterval = 30000; // 30 seconds
    
    this.initializeOptimizer();
  }
  
  /**
   * Initialize performance optimizer
   * @private
   */
  initializeOptimizer() {
    try {
      this.setupLogDirectory();
      this.startMemoryMonitoring();
      this.startCleanupTimer();
      
      this.logger.debug('Performance optimizer initialized', {
        logDir: this.logDir,
        compressionThreshold: this.compressionThreshold,
        retentionDays: this.retentionDays,
        maxMemoryUsage: this.maxMemoryUsage
      });
      
    } catch (error) {
      this.logger.error('Failed to initialize performance optimizer', { error: error.message });
      throw new HydrateTokensError('Optimizer initialization failed', 'OPTIMIZER_INIT_ERROR', { error: error.message });
    }
  }
  
  /**
   * Setup log directory structure
   * @private
   */
  setupLogDirectory() {
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
    
    // Create subdirectories for organized storage
    const subdirs = ['active', 'compressed', 'archived'];
    for (const subdir of subdirs) {
      const dirPath = path.join(this.logDir, subdir);
      if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
      }
    }
  }
  
  /**
   * Start memory monitoring
   * @private
   */
  startMemoryMonitoring() {
    this.memoryMonitor = setInterval(() => {
      this.checkMemoryUsage();
    }, this.memoryCheckInterval);
    
    this.logger.debug('Memory monitoring started', { interval: this.memoryCheckInterval });
  }
  
  /**
   * Check memory usage and trigger cleanup if needed
   * @private
   */
  checkMemoryUsage() {
    const memUsage = process.memoryUsage();
    const currentUsage = memUsage.heapUsed;
    
    // Update metrics
    this.performanceMetrics.memoryStats.currentUsage = currentUsage;
    
    if (currentUsage > this.performanceMetrics.memoryStats.peakUsage) {
      this.performanceMetrics.memoryStats.peakUsage = currentUsage;
    }
    
    // Trigger cleanup if memory usage is high
    if (currentUsage > this.maxMemoryUsage) {
      this.logger.warn('High memory usage detected', {
        current: this.formatBytes(currentUsage),
        threshold: this.formatBytes(this.maxMemoryUsage)
      });
      
      this.performMemoryCleanup();
    }
  }
  
  /**
   * Perform memory cleanup
   * @private
   */
  performMemoryCleanup() {
    try {
      this.logger.info('Performing memory cleanup');
      
      // Clear write buffers
      this.writeBuffers.clear();
      
      // Force garbage collection if available
      if (global.gc) {
        global.gc();
        this.logger.debug('Garbage collection triggered');
      }
      
      // Clear require cache for non-essential modules
      this.clearRequireCache();
      
      // Update metrics
      this.performanceMetrics.memoryStats.cleanupCount++;
      this.performanceMetrics.memoryStats.lastCleanup = new Date().toISOString();
      
      this.emit('memoryCleanupCompleted', {
        cleanupCount: this.performanceMetrics.memoryStats.cleanupCount,
        memoryBefore: this.performanceMetrics.memoryStats.currentUsage,
        memoryAfter: process.memoryUsage().heapUsed
      });
      
    } catch (error) {
      this.logger.error('Memory cleanup failed', { error: error.message });
    }
  }
  
  /**
   * Clear require cache for non-essential modules
   * @private
   */
  clearRequireCache() {
    const essentialModules = ['fs', 'path', 'util', 'events', 'stream'];
    
    for (const moduleId in require.cache) {
      const isEssential = essentialModules.some(essential => 
        moduleId.includes(essential) || 
        moduleId.includes('node_modules')
      );
      
      if (!isEssential && !moduleId.includes('hydrate')) {
        try {
          delete require.cache[moduleId];
        } catch (error) {
          // Ignore errors for protected modules
        }
      }
    }
  }
  
  /**
   * Start cleanup timer
   * @private
   */
  startCleanupTimer() {
    this.cleanupTimer = setInterval(() => {
      this.performScheduledCleanup();
    }, this.cleanupInterval);
    
    this.logger.debug('Cleanup timer started', { interval: this.cleanupInterval });
  }
  
  /**
   * Perform scheduled cleanup
   * @private
   */
  async performScheduledCleanup() {
    try {
      this.logger.debug('Performing scheduled cleanup');
      
      // Compress old logs
      await this.compressOldLogs();
      
      // Clean up old files
      await this.cleanupOldFiles();
      
      // Optimize write buffers
      this.optimizeWriteBuffers();
      
      this.emit('cleanupCompleted', {
        timestamp: new Date().toISOString(),
        compressionStats: { ...this.performanceMetrics.compressionStats },
        memoryStats: { ...this.performanceMetrics.memoryStats }
      });
      
    } catch (error) {
      this.logger.error('Scheduled cleanup failed', { error: error.message });
    }
  }
  
  /**
   * Compress old log files
   * @private
   */
  async compressOldLogs() {
    try {
      const activeDir = path.join(this.logDir, 'active');
      const compressedDir = path.join(this.logDir, 'compressed');
      
      if (!fs.existsSync(activeDir)) return;
      
      const files = fs.readdirSync(activeDir);
      let compressedCount = 0;
      let totalSavedBytes = 0;
      
      for (const file of files) {
        const filePath = path.join(activeDir, file);
        const stats = fs.statSync(filePath);
        
        // Skip if file is too small or already compressed
        if (stats.size < this.compressionThreshold || file.endsWith('.gz')) continue;
        
        // Skip if file is too recent (less than 1 day old)
        const fileAge = Date.now() - stats.mtime.getTime();
        if (fileAge < 24 * 60 * 60 * 1000) continue;
        
        try {
          const compressedData = await this.compressFile(filePath);
          const compressedFileName = `${file}.gz`;
          const compressedFilePath = path.join(compressedDir, compressedFileName);
          
          fs.writeFileSync(compressedFilePath, compressedData);
          fs.unlinkSync(filePath);
          
          const savedBytes = stats.size - compressedData.length;
          totalSavedBytes += savedBytes;
          compressedCount++;
          
          this.logger.debug('File compressed', {
            original: file,
            compressed: compressedFileName,
            originalSize: this.formatBytes(stats.size),
            compressedSize: this.formatBytes(compressedData.length),
            saved: this.formatBytes(savedBytes)
          });
          
        } catch (error) {
          this.logger.error('Failed to compress file', { file, error: error.message });
        }
      }
      
      // Update compression stats
      if (compressedCount > 0) {
        this.performanceMetrics.compressionStats.totalCompressed += compressedCount;
        this.performanceMetrics.compressionStats.totalSavedBytes += totalSavedBytes;
        
        const totalOriginal = this.performanceMetrics.compressionStats.totalCompressed * this.compressionThreshold;
        const totalCompressed = totalOriginal - this.performanceMetrics.compressionStats.totalSavedBytes;
        this.performanceMetrics.compressionStats.averageCompressionRatio = 
          totalCompressed / totalOriginal;
        
        this.performanceMetrics.compressionStats.lastCompression = new Date().toISOString();
        
        this.logger.info('Log compression completed', {
          filesCompressed: compressedCount,
          totalSaved: this.formatBytes(totalSavedBytes),
          averageCompressionRatio: (this.performanceMetrics.compressionStats.averageCompressionRatio * 100).toFixed(1) + '%'
        });
      }
      
    } catch (error) {
      this.logger.error('Log compression failed', { error: error.message });
    }
  }
  
  /**
   * Compress file using gzip
   * @private
   * @param {string} filePath - File path to compress
   * @returns {Promise<Buffer>} Compressed data
   */
  async compressFile(filePath) {
    return new Promise((resolve, reject) => {
      const input = fs.createReadStream(filePath);
      const chunks = [];
      
      const gzip = zlib.createGzip({
        level: zlib.constants.Z_BEST_COMPRESSION,
        windowBits: 15,
        memLevel: 9
      });
      
      gzip.on('data', (chunk) => {
        chunks.push(chunk);
      });
      
      gzip.on('end', () => {
        resolve(Buffer.concat(chunks));
      });
      
      gzip.on('error', (error) => {
        reject(error);
      });
      
      input.pipe(gzip);
    });
  }
  
  /**
   * Cleanup old files based on retention policy
   * @private
   */
  async cleanupOldFiles() {
    try {
      const directories = ['active', 'compressed', 'archived'];
      const now = Date.now();
      const retentionMs = this.retentionDays * 24 * 60 * 60 * 1000;
      let deletedCount = 0;
      
      for (const dir of directories) {
        const dirPath = path.join(this.logDir, dir);
        if (!fs.existsSync(dirPath)) continue;
        
        const files = fs.readdirSync(dirPath);
        
        for (const file of files) {
          const filePath = path.join(dirPath, file);
          const stats = fs.statSync(filePath);
          const fileAge = now - stats.mtime.getTime();
          
          if (fileAge > retentionMs) {
            try {
              fs.unlinkSync(filePath);
              deletedCount++;
              
              this.logger.debug('Old file deleted', {
                file,
                age: Math.floor(fileAge / (24 * 60 * 60 * 1000)),
                retentionDays: this.retentionDays
              });
              
            } catch (error) {
              this.logger.error('Failed to delete old file', { file, error: error.message });
            }
          }
        }
      }
      
      if (deletedCount > 0) {
        this.logger.info('Old file cleanup completed', { deletedCount, retentionDays: this.retentionDays });
      }
      
    } catch (error) {
      this.logger.error('File cleanup failed', { error: error.message });
    }
  }
  
  /**
   * Optimize write buffers
   * @private
   */
  optimizeWriteBuffers() {
    try {
      const beforeCount = this.writeBuffers.size;
      
      // Remove empty or old buffers
      for (const [key, buffer] of this.writeBuffers) {
        if (buffer.length === 0 || this.isBufferStale(key)) {
          this.writeBuffers.delete(key);
        }
      }
      
      const afterCount = this.writeBuffers.size;
      
      if (beforeCount !== afterCount) {
        this.logger.debug('Write buffers optimized', {
          before: beforeCount,
          after: afterCount,
          freed: beforeCount - afterCount
        });
      }
      
    } catch (error) {
      this.logger.error('Write buffer optimization failed', { error: error.message });
    }
  }
  
  /**
   * Check if buffer is stale
   * @private
   * @param {string} key - Buffer key
   * @returns {boolean} True if stale
   */
  isBufferStale(key) {
    // Simple staleness check - buffers older than 5 minutes are considered stale
    const bufferAge = Date.now() - (this.writeBuffers.get(key)?.lastWrite || 0);
    return bufferAge > 5 * 60 * 1000;
  }
  
  /**
   * Optimized file writing with buffering
   * @param {string} filePath - File path to write to
   * @param {string} data - Data to write
   * @param {Object} options - Write options
   * @returns {Promise<void>}
   */
  async optimizedWrite(filePath, data, options = {}) {
    try {
      const writeOptions = {
        encoding: 'utf8',
        mode: 0o644,
        flag: 'a',
        buffer: true,
        bufferSize: this.bufferSize,
        flushInterval: 5000,
        ...options
      };
      
      if (writeOptions.buffer) {
        await this.bufferedWrite(filePath, data, writeOptions);
      } else {
        await this.directWrite(filePath, data, writeOptions);
      }
      
      // Update I/O stats
      this.performanceMetrics.ioStats.totalWrites++;
      this.performanceMetrics.ioStats.totalBytesWritten += Buffer.byteLength(data, 'utf8');
      this.performanceMetrics.ioStats.averageWriteSize = 
        this.performanceMetrics.ioStats.totalBytesWritten / this.performanceMetrics.ioStats.totalWrites;
      
    } catch (error) {
      this.logger.error('Optimized write failed', { filePath, error: error.message });
      throw error;
    }
  }
  
  /**
   * Buffered write implementation
   * @private
   * @param {string} filePath - File path
   * @param {string} data - Data to write
   * @param {Object} options - Write options
   */
  async bufferedWrite(filePath, data, options) {
    if (!this.writeBuffers.has(filePath)) {
      this.writeBuffers.set(filePath, {
        data: [],
        lastWrite: Date.now(),
        flushTimer: null
      });
    }
    
    const buffer = this.writeBuffers.get(filePath);
    buffer.data.push(data);
    buffer.lastWrite = Date.now();
    
    // Set up flush timer if not already set
    if (!buffer.flushTimer && options.flushInterval > 0) {
      buffer.flushTimer = setTimeout(() => {
        this.flushBuffer(filePath);
      }, options.flushInterval);
    }
    
    // Flush if buffer is full
    const currentBufferSize = buffer.data.reduce((total, item) => total + Buffer.byteLength(item, 'utf8'), 0);
    if (currentBufferSize >= options.bufferSize) {
      await this.flushBuffer(filePath);
    }
    
    this.performanceMetrics.ioStats.bufferedWrites++;
  }
  
  /**
   * Direct write implementation
   * @private
   * @param {string} filePath - File path
   * @param {string} data - Data to write
   * @param {Object} options - Write options
   */
  async directWrite(filePath, data, options) {
    return new Promise((resolve, reject) => {
      fs.writeFile(filePath, data, { 
        encoding: options.encoding,
        mode: options.mode,
        flag: options.flag
      }, (error) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
    });
  }
  
  /**
   * Flush buffer for specific file
   * @private
   * @param {string} filePath - File path
   */
  async flushBuffer(filePath) {
    const buffer = this.writeBuffers.get(filePath);
    if (!buffer || buffer.data.length === 0) return;
    
    try {
      const data = buffer.data.join('');
      
      await this.directWrite(filePath, data, {
        encoding: 'utf8',
        mode: 0o644,
        flag: 'a'
      });
      
      // Clear buffer and timer
      buffer.data = [];
      if (buffer.flushTimer) {
        clearTimeout(buffer.flushTimer);
        buffer.flushTimer = null;
      }
      
      this.logger.debug('Buffer flushed', {
        filePath,
        dataSize: Buffer.byteLength(data, 'utf8')
      });
      
    } catch (error) {
      this.logger.error('Buffer flush failed', { filePath, error: error.message });
    }
  }
  
  /**
   * Flush all buffers
   * @returns {Promise<void>}
   */
  async flushAllBuffers() {
    const flushPromises = [];
    
    for (const filePath of this.writeBuffers.keys()) {
      flushPromises.push(this.flushBuffer(filePath));
    }
    
    await Promise.all(flushPromises);
    
    this.logger.debug('All buffers flushed', { count: flushPromises.length });
  }
  
  /**
   * Intelligent log rotation
   * @param {string} logFile - Log file path
   * @param {Object} options - Rotation options
   * @returns {Promise<string>} New log file path
   */
  async rotateLog(logFile, options = {}) {
    try {
      const rotationOptions = {
        maxSize: options.maxSize || 50 * 1024 * 1024, // 50MB
        maxFiles: options.maxFiles || 10,
        compress: options.compress !== false,
        ...options
      };
      
      const stats = fs.statSync(logFile);
      
      if (stats.size >= rotationOptions.maxSize) {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const rotatedFileName = `${path.basename(logFile, path.extname(logFile))}-${timestamp}${path.extname(logFile)}`;
        const rotatedFilePath = path.join(path.dirname(logFile), rotatedFileName);
        
        // Flush any pending writes to this file
        await this.flushBuffer(logFile);
        
        // Rename current file
        fs.renameSync(logFile, rotatedFilePath);
        
        // Compress if requested
        if (rotationOptions.compress) {
          const compressedData = await this.compressFile(rotatedFilePath);
          const compressedPath = `${rotatedFilePath}.gz`;
          fs.writeFileSync(compressedPath, compressedData);
          fs.unlinkSync(rotatedFilePath);
          
          this.logger.info('Log rotated and compressed', {
            original: logFile,
            compressed: compressedPath,
            size: this.formatBytes(stats.size)
          });
        } else {
          this.logger.info('Log rotated', {
            original: logFile,
            rotated: rotatedFilePath,
            size: this.formatBytes(stats.size)
          });
        }
        
        // Cleanup old rotated files
        await this.cleanupRotatedFiles(path.dirname(logFile), rotationOptions.maxFiles);
        
        return logFile; // Return original path for new writes
      }
      
      return logFile;
      
    } catch (error) {
      this.logger.error('Log rotation failed', { logFile, error: error.message });
      return logFile;
    }
  }
  
  /**
   * Cleanup old rotated files
   * @private
   * @param {string} directory - Directory to cleanup
   * @param {number} maxFiles - Maximum files to keep
   */
  async cleanupRotatedFiles(directory, maxFiles) {
    try {
      const files = fs.readdirSync(directory)
        .filter(file => file.includes('-') && (file.endsWith('.log') || file.endsWith('.gz')))
        .map(file => ({
          name: file,
          path: path.join(directory, file),
          mtime: fs.statSync(path.join(directory, file)).mtime
        }))
        .sort((a, b) => b.mtime - a.mtime);
      
      if (files.length > maxFiles) {
        const filesToDelete = files.slice(maxFiles);
        
        for (const file of filesToDelete) {
          try {
            fs.unlinkSync(file.path);
            this.logger.debug('Old rotated file deleted', { file: file.name });
          } catch (error) {
            this.logger.error('Failed to delete rotated file', { file: file.name, error: error.message });
          }
        }
      }
      
    } catch (error) {
      this.logger.error('Rotated files cleanup failed', { error: error.message });
    }
  }
  
  /**
   * Optimize memory usage for large datasets
   * @param {Array} data - Large dataset to optimize
   * @param {Object} options - Optimization options
   * @returns {Object} Optimized data handling
   */
  optimizeLargeDataset(data, options = {}) {
    const optimizationOptions = {
      chunkSize: options.chunkSize || 1000,
      useStreaming: options.useStreaming !== false,
      enableCompression: options.enableCompression !== false,
      memoryLimit: options.memoryLimit || this.maxMemoryUsage,
      ...options
    };
    
    const dataSize = this.estimateDataSize(data);
    
    if (dataSize > optimizationOptions.memoryLimit) {
      this.logger.warn('Large dataset detected', {
        estimatedSize: this.formatBytes(dataSize),
        memoryLimit: this.formatBytes(optimizationOptions.memoryLimit),
        recordCount: data.length
      });
      
      return {
        requiresOptimization: true,
        recommendedApproach: 'streaming',
        chunkSize: optimizationOptions.chunkSize,
        totalChunks: Math.ceil(data.length / optimizationOptions.chunkSize),
        estimatedProcessingTime: this.estimateProcessingTime(data.length, optimizationOptions.chunkSize)
      };
    }
    
    return {
      requiresOptimization: false,
      dataSize: this.formatBytes(dataSize),
      recordCount: data.length
    };
  }
  
  /**
   * Estimate data size in memory
   * @private
   * @param {Array} data - Data to estimate
   * @returns {number} Estimated size in bytes
   */
  estimateDataSize(data) {
    // Rough estimation: average object size * number of records
    const sampleSize = JSON.stringify(data.slice(0, 100)).length;
    const averageRecordSize = sampleSize / Math.min(100, data.length);
    return averageRecordSize * data.length;
  }
  
  /**
   * Estimate processing time
   * @private
   * @param {number} totalRecords - Total number of records
   * @param {number} chunkSize - Chunk size
   * @returns {number} Estimated time in milliseconds
   */
  estimateProcessingTime(totalRecords, chunkSize) {
    // Rough estimation: 1ms per record + 100ms per chunk overhead
    return totalRecords * 1 + Math.ceil(totalRecords / chunkSize) * 100;
  }
  
  /**
   * Process data in chunks to optimize memory usage
   * @param {Array} data - Large dataset
   * @param {Function} processor - Processing function
   * @param {Object} options - Processing options
   * @returns {Promise<Array>} Processed data
   */
  async processInChunks(data, processor, options = {}) {
    const processingOptions = {
      chunkSize: options.chunkSize || 1000,
      parallel: options.parallel !== false,
      maxConcurrency: options.maxConcurrency || 4,
      onProgress: options.onProgress || null,
      ...options
    };
    
    const results = [];
    const totalChunks = Math.ceil(data.length / processingOptions.chunkSize);
    
    this.logger.info('Processing large dataset in chunks', {
      totalRecords: data.length,
      chunkSize: processingOptions.chunkSize,
      totalChunks,
      parallel: processingOptions.parallel
    });
    
    for (let i = 0; i < totalChunks; i++) {
      const start = i * processingOptions.chunkSize;
      const end = Math.min(start + processingOptions.chunkSize, data.length);
      const chunk = data.slice(start, end);
      
      try {
        let chunkResults;
        
        if (processingOptions.parallel) {
          // Process chunk in parallel if processor supports it
          chunkResults = await Promise.all(chunk.map(item => processor(item)));
        } else {
          // Process chunk sequentially
          chunkResults = [];
          for (const item of chunk) {
            const result = await processor(item);
            chunkResults.push(result);
          }
        }
        
        results.push(...chunkResults);
        
        // Progress callback
        if (processingOptions.onProgress) {
          processingOptions.onProgress({
            chunk: i + 1,
            totalChunks,
            processed: end,
            total: data.length,
            percentage: (end / data.length) * 100
          });
        }
        
        // Memory check between chunks
        if (i % 10 === 0) {
          this.checkMemoryUsage();
        }
        
      } catch (error) {
        this.logger.error(`Chunk processing failed at chunk ${i + 1}`, { error: error.message });
        throw error;
      }
    }
    
    this.logger.info('Chunk processing completed', {
      totalRecords: data.length,
      totalChunks,
      results: results.length
    });
    
    return results;
  }
  
  /**
   * Format bytes to human readable format
   * @private
   * @param {number} bytes - Bytes to format
   * @returns {string} Formatted string
   */
  formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
  
  /**
   * Get performance metrics
   * @returns {Object} Performance metrics
   */
  getPerformanceMetrics() {
    return {
      timestamp: new Date().toISOString(),
      compression: { ...this.performanceMetrics.compressionStats },
      memory: { ...this.performanceMetrics.memoryStats },
      io: { ...this.performanceMetrics.ioStats },
      activeBuffers: this.writeBuffers.size,
      compressionQueue: this.compressionQueue.length
    };
  }
  
  /**
   * Get optimization recommendations
   * @param {Object} currentConfig - Current configuration
   * @returns {Array} Optimization recommendations
   */
  getOptimizationRecommendations(currentConfig = {}) {
    const recommendations = [];
    
    const metrics = this.getPerformanceMetrics();
    
    // Memory usage recommendations
    if (metrics.memory.currentUsage > this.maxMemoryUsage * 0.8) {
      recommendations.push({
        type: 'memory',
        priority: 'high',
        message: 'High memory usage detected. Consider increasing maxMemoryUsage or reducing buffer sizes.',
        currentValue: this.formatBytes(metrics.memory.currentUsage),
        recommendedValue: this.formatBytes(this.maxMemoryUsage * 1.2)
      });
    }
    
    // Compression recommendations
    if (metrics.compression.averageCompressionRatio < 0.5) {
      recommendations.push({
        type: 'compression',
        priority: 'medium',
        message: 'Low compression ratio detected. Consider adjusting compression threshold.',
        currentValue: (metrics.compression.averageCompressionRatio * 100).toFixed(1) + '%',
        recommendedValue: 'Reduce compression threshold'
      });
    }
    
    // I/O performance recommendations
    if (metrics.io.averageWriteSize < 4096) {
      recommendations.push({
        type: 'io',
        priority: 'low',
        message: 'Small average write size detected. Consider increasing buffer size for better I/O performance.',
        currentValue: this.formatBytes(metrics.io.averageWriteSize),
        recommendedValue: this.formatBytes(8192)
      });
    }
    
    return recommendations;
  }
  
  /**
   * Close optimizer and cleanup resources
   */
  async close() {
    this.logger.info('Closing performance optimizer');
    
    // Stop timers
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    
    if (this.memoryMonitor) {
      clearInterval(this.memoryMonitor);
      this.memoryMonitor = null;
    }
    
    // Flush all buffers
    await this.flushAllBuffers();
    
    // Remove event listeners
    this.removeAllListeners();
    
    this.logger.debug('Performance optimizer closed');
  }
}

module.exports = { PerformanceOptimizer };