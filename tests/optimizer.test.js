/**
 * Unit tests for Performance Optimizer
 */

const { PerformanceOptimizer } = require('../../src/utils/optimizer');
const fs = require('fs');
const path = require('path');

describe('PerformanceOptimizer', () => {
  let optimizer;
  const testLogDir = './test-logs';
  
  beforeEach(() => {
    // Clean up test directory
    if (fs.existsSync(testLogDir)) {
      fs.rmSync(testLogDir, { recursive: true, force: true });
    }
    
    optimizer = new PerformanceOptimizer({
      logDir: testLogDir,
      compressionThreshold: 1024, // 1KB for testing
      retentionDays: 7,
      maxMemoryUsage: 10 * 1024 * 1024, // 10MB for testing
      bufferSize: 512,
      cleanupInterval: 60000 // 1 minute for testing
    });
  });
  
  afterEach(() => {
    if (optimizer) {
      optimizer.close();
    }
    
    // Clean up test directory
    if (fs.existsSync(testLogDir)) {
      fs.rmSync(testLogDir, { recursive: true, force: true });
    }
  });
  
  describe('Initialization', () => {
    test('should initialize with default options', () => {
      expect(optimizer).toBeDefined();
      expect(optimizer.logDir).toBe(testLogDir);
      expect(optimizer.compressionThreshold).toBe(1024);
      expect(optimizer.retentionDays).toBe(7);
      expect(optimizer.maxMemoryUsage).toBe(10 * 1024 * 1024);
    });
    
    test('should create log directory structure', () => {
      expect(fs.existsSync(testLogDir)).toBe(true);
      expect(fs.existsSync(path.join(testLogDir, 'active'))).toBe(true);
      expect(fs.existsSync(path.join(testLogDir, 'compressed'))).toBe(true);
      expect(fs.existsSync(path.join(testLogDir, 'archived'))).toBe(true);
    });
    
    test('should start memory monitoring', () => {
      expect(optimizer.memoryMonitor).toBeDefined();
      expect(optimizer.memoryCheckInterval).toBe(30000);
    });
    
    test('should start cleanup timer', () => {
      expect(optimizer.cleanupTimer).toBeDefined();
      expect(optimizer.cleanupInterval).toBe(60000);
    });
  });
  
  describe('Memory Management', () => {
    test('should check memory usage', () => {
      const initialMetrics = optimizer.getPerformanceMetrics();
      const initialUsage = initialMetrics.memory.currentUsage;
      
      optimizer.checkMemoryUsage();
      
      const updatedMetrics = optimizer.getPerformanceMetrics();
      expect(updatedMetrics.memory.currentUsage).toBeGreaterThanOrEqual(0);
      expect(updatedMetrics.memory.peakUsage).toBeGreaterThanOrEqual(updatedMetrics.memory.currentUsage);
    });
    
    test('should perform memory cleanup when needed', () => {
      // Simulate high memory usage
      optimizer.maxMemoryUsage = 1000; // Very low threshold
      
      const cleanupSpy = jest.spyOn(optimizer, 'performMemoryCleanup');
      
      optimizer.checkMemoryUsage();
      
      expect(cleanupSpy).toHaveBeenCalled();
      
      cleanupSpy.mockRestore();
    });
    
    test('should perform memory cleanup', () => {
      const initialCleanupCount = optimizer.performanceMetrics.memoryStats.cleanupCount;
      
      optimizer.performMemoryCleanup();
      
      expect(optimizer.performanceMetrics.memoryStats.cleanupCount).toBe(initialCleanupCount + 1);
      expect(optimizer.performanceMetrics.memoryStats.lastCleanup).toBeDefined();
    });
    
    test('should clear require cache for non-essential modules', () => {
      // Load a test module
      const testModulePath = require.resolve('path');
      expect(require.cache[testModulePath]).toBeDefined();
      
      optimizer.clearRequireCache();
      
      // Essential modules should still be cached
      expect(require.cache[testModulePath]).toBeDefined();
    });
  });
  
  describe('Log Compression', () => {
    test('should compress files that exceed threshold', async () => {
      // Create a large log file
      const activeDir = path.join(testLogDir, 'active');
      const logFile = path.join(activeDir, 'test.log');
      
      const largeContent = 'x'.repeat(2000); // 2KB, exceeds 1KB threshold
      fs.writeFileSync(logFile, largeContent);
      
      // Set file modification time to old date (more than 1 day ago)
      const oldDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      fs.utimesSync(logFile, oldDate, oldDate);
      
      await optimizer.compressOldLogs();
      
      expect(fs.existsSync(logFile)).toBe(false); // Original should be removed
      
      const compressedFile = path.join(testLogDir, 'compressed', 'test.log.gz');
      expect(fs.existsSync(compressedFile)).toBe(true);
      
      const compressedStats = fs.statSync(compressedFile);
      expect(compressedStats.size).toBeLessThan(largeContent.length); // Should be compressed
    });
    
    test('should not compress recent files', async () => {
      const activeDir = path.join(testLogDir, 'active');
      const logFile = path.join(activeDir, 'recent.log');
      
      const content = 'x'.repeat(2000);
      fs.writeFileSync(logFile, content);
      
      // File is recent (default modification time)
      await optimizer.compressOldLogs();
      
      expect(fs.existsSync(logFile)).toBe(true); // Should not be compressed
      expect(fs.existsSync(path.join(testLogDir, 'compressed', 'recent.log.gz'))).toBe(false);
    });
    
    test('should not compress small files', async () => {
      const activeDir = path.join(testLogDir, 'active');
      const logFile = path.join(activeDir, 'small.log');
      
      const smallContent = 'small content'; // Less than 1KB
      fs.writeFileSync(logFile, smallContent);
      
      // Set file modification time to old date
      const oldDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      fs.utimesSync(logFile, oldDate, oldDate);
      
      await optimizer.compressOldLogs();
      
      expect(fs.existsSync(logFile)).toBe(true); // Should not be compressed
    });
    
    test('should update compression statistics', async () => {
      const activeDir = path.join(testLogDir, 'active');
      const logFile = path.join(activeDir, 'test.log');
      
      const content = 'x'.repeat(2000);
      fs.writeFileSync(logFile, content);
      
      const oldDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      fs.utimesSync(logFile, oldDate, oldDate);
      
      await optimizer.compressOldLogs();
      
      const metrics = optimizer.getPerformanceMetrics();
      expect(metrics.compression.totalCompressed).toBe(1);
      expect(metrics.compression.totalSavedBytes).toBeGreaterThan(0);
      expect(metrics.compression.lastCompression).toBeDefined();
    });
  });
  
  describe('File Cleanup', () => {
    test('should cleanup old files based on retention policy', async () => {
      const activeDir = path.join(testLogDir, 'active');
      const oldFile = path.join(activeDir, 'old.log');
      
      fs.writeFileSync(oldFile, 'old content');
      
      // Set file modification time to old date (older than retention days)
      const oldDate = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000); // 10 days ago
      fs.utimesSync(oldFile, oldDate, oldDate);
      
      await optimizer.cleanupOldFiles();
      
      expect(fs.existsSync(oldFile)).toBe(false);
    });
    
    test('should not cleanup recent files', async () => {
      const activeDir = path.join(testLogDir, 'active');
      const recentFile = path.join(activeDir, 'recent.log');
      
      fs.writeFileSync(recentFile, 'recent content');
      
      await optimizer.cleanupOldFiles();
      
      expect(fs.existsSync(recentFile)).toBe(true);
    });
    
    test('should handle cleanup errors gracefully', async () => {
      const activeDir = path.join(testLogDir, 'active');
      const protectedFile = path.join(activeDir, 'protected.log');
      
      fs.writeFileSync(protectedFile, 'protected content');
      
      // Set file modification time to old date
      const oldDate = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
      fs.utimesSync(protectedFile, oldDate, oldDate);
      
      // Make file read-only to simulate permission error
      fs.chmodSync(protectedFile, 0o444);
      
      // Should not throw error
      await expect(optimizer.cleanupOldFiles()).resolves.not.toThrow();
      
      // Restore permissions for cleanup
      fs.chmodSync(protectedFile, 0o644);
    });
  });
  
  describe('Optimized Writing', () => {
    test('should perform optimized write with buffering', async () => {
      const testFile = path.join(testLogDir, 'test.log');
      const testData = 'Test log line\n';
      
      await optimizer.optimizedWrite(testFile, testData, { buffer: true });
      
      // Buffer should be created
      expect(optimizer.writeBuffers.has(testFile)).toBe(true);
      
      // Flush buffer to ensure data is written
      await optimizer.flushBuffer(testFile);
      
      expect(fs.existsSync(testFile)).toBe(true);
      expect(fs.readFileSync(testFile, 'utf8')).toBe(testData);
    });
    
    test('should perform direct write without buffering', async () => {
      const testFile = path.join(testLogDir, 'direct.log');
      const testData = 'Direct write test\n';
      
      await optimizer.optimizedWrite(testFile, testData, { buffer: false });
      
      expect(optimizer.writeBuffers.has(testFile)).toBe(false);
      expect(fs.existsSync(testFile)).toBe(true);
      expect(fs.readFileSync(testFile, 'utf8')).toBe(testData);
    });
    
    test('should auto-flush buffer when full', async () => {
      const testFile = path.join(testLogDir, 'autoflush.log');
      optimizer.bufferSize = 100; // Small buffer for testing
      
      const largeData = 'x'.repeat(150) + '\n'; // Larger than buffer size
      
      await optimizer.optimizedWrite(testFile, largeData, { buffer: true });
      
      // Should have flushed automatically
      expect(fs.existsSync(testFile)).toBe(true);
      expect(fs.readFileSync(testFile, 'utf8')).toBe(largeData);
    });
    
    test('should flush all buffers', async () => {
      const file1 = path.join(testLogDir, 'buffer1.log');
      const file2 = path.join(testLogDir, 'buffer2.log');
      
      await optimizer.optimizedWrite(file1, 'Data 1\n', { buffer: true });
      await optimizer.optimizedWrite(file2, 'Data 2\n', { buffer: true });
      
      expect(fs.existsSync(file1)).toBe(false);
      expect(fs.existsSync(file2)).toBe(false);
      
      await optimizer.flushAllBuffers();
      
      expect(fs.existsSync(file1)).toBe(true);
      expect(fs.existsSync(file2)).toBe(true);
      expect(fs.readFileSync(file1, 'utf8')).toBe('Data 1\n');
      expect(fs.readFileSync(file2, 'utf8')).toBe('Data 2\n');
    });
    
    test('should update I/O statistics', async () => {
      const initialMetrics = optimizer.getPerformanceMetrics();
      const initialWrites = initialMetrics.io.totalWrites;
      
      await optimizer.optimizedWrite(path.join(testLogDir, 'stats.log'), 'Test data\n');
      
      const updatedMetrics = optimizer.getPerformanceMetrics();
      expect(updatedMetrics.io.totalWrites).toBe(initialWrites + 1);
      expect(updatedMetrics.io.totalBytesWritten).toBeGreaterThan(0);
      expect(updatedMetrics.io.averageWriteSize).toBeGreaterThan(0);
    });
  });
  
  describe('Log Rotation', () => {
    test('should rotate log file when size exceeds threshold', async () => {
      const testFile = path.join(testLogDir, 'rotate-test.log');
      const largeContent = 'x'.repeat(2000); // Large content
      
      fs.writeFileSync(testFile, largeContent);
      
      const newFilePath = await optimizer.rotateLog(testFile, {
        maxSize: 1000, // Small threshold for testing
        compress: false
      });
      
      expect(newFilePath).toBe(testFile); // Should return original path
      
      // Original file should be empty (rotated)
      expect(fs.readFileSync(testFile, 'utf8')).toBe('');
      
      // Rotated file should exist
      const rotatedFiles = fs.readdirSync(testLogDir).filter(f => f.includes('rotate-test') && f !== 'rotate-test.log');
      expect(rotatedFiles.length).toBeGreaterThan(0);
    });
    
    test('should compress rotated log file when requested', async () => {
      const testFile = path.join(testLogDir, 'compress-rotate.log');
      const content = 'x'.repeat(2000);
      
      fs.writeFileSync(testFile, content);
      
      await optimizer.rotateLog(testFile, {
        maxSize: 1000,
        compress: true
      });
      
      // Compressed file should exist
      const compressedFiles = fs.readdirSync(testLogDir).filter(f => f.endsWith('.gz'));
      expect(compressedFiles.length).toBeGreaterThan(0);
    });
    
    test('should not rotate file below size threshold', async () => {
      const testFile = path.join(testLogDir, 'no-rotate.log');
      const smallContent = 'small content';
      
      fs.writeFileSync(testFile, smallContent);
      
      const newFilePath = await optimizer.rotateLog(testFile, {
        maxSize: 10000 // Large threshold
      });
      
      expect(newFilePath).toBe(testFile);
      
      // File should not be rotated
      const rotatedFiles = fs.readdirSync(testLogDir).filter(f => f.includes('no-rotate') && f !== 'no-rotate.log');
      expect(rotatedFiles.length).toBe(0);
    });
  });
  
  describe('Large Dataset Optimization', () => {
    test('should detect large datasets requiring optimization', () => {
      const largeDataset = new Array(10000).fill(null).map((_, i) => ({
        id: i,
        data: 'x'.repeat(1000), // Large objects
        timestamp: new Date().toISOString()
      }));
      
      const optimization = optimizer.optimizeLargeDataset(largeDataset, {
        memoryLimit: 1024 * 1024 // 1MB limit
      });
      
      expect(optimization.requiresOptimization).toBe(true);
      expect(optimization.recommendedApproach).toBe('streaming');
      expect(optimization.chunkSize).toBeDefined();
      expect(optimization.totalChunks).toBeGreaterThan(1);
    });
    
    test('should handle small datasets without optimization', () => {
      const smallDataset = [
        { id: 1, data: 'small' },
        { id: 2, data: 'data' }
      ];
      
      const optimization = optimizer.optimizeLargeDataset(smallDataset);
      
      expect(optimization.requiresOptimization).toBe(false);
      expect(optimization.dataSize).toBeDefined();
      expect(optimization.recordCount).toBe(2);
    });
    
    test('should process data in chunks', async () => {
      const testData = new Array(100).fill(null).map((_, i) => ({
        id: i,
        value: i * 2
      }));
      
      const processor = jest.fn((item) => ({
        ...item,
        processed: true,
        result: item.value * 2
      }));
      
      const progressCallback = jest.fn();
      
      const results = await optimizer.processInChunks(testData, processor, {
        chunkSize: 10,
        onProgress: progressCallback
      });
      
      expect(results).toHaveLength(100);
      expect(processor).toHaveBeenCalledTimes(100);
      expect(progressCallback).toHaveBeenCalled();
      
      // Verify all items were processed
      results.forEach((result, index) => {
        expect(result.processed).toBe(true);
        expect(result.result).toBe(index * 4); // value * 2 * 2
      });
    });
    
    test('should handle chunk processing errors', async () => {
      const testData = new Array(20).fill(null).map((_, i) => ({
        id: i,
        shouldFail: i === 10 // Make one item fail
      }));
      
      const processor = jest.fn((item) => {
        if (item.shouldFail) {
          throw new Error('Processing failed');
        }
        return { ...item, processed: true };
      });
      
      await expect(
        optimizer.processInChunks(testData, processor, { chunkSize: 5 })
      ).rejects.toThrow('Processing failed');
    });
  });
  
  describe('Performance Metrics', () => {
    test('should return comprehensive performance metrics', () => {
      const metrics = optimizer.getPerformanceMetrics();
      
      expect(metrics.timestamp).toBeDefined();
      expect(metrics.compression).toBeDefined();
      expect(metrics.memory).toBeDefined();
      expect(metrics.io).toBeDefined();
      expect(metrics.activeBuffers).toBeDefined();
      expect(metrics.compressionQueue).toBeDefined();
      
      expect(metrics.compression).toHaveProperty('totalCompressed');
      expect(metrics.compression).toHaveProperty('totalSavedBytes');
      expect(metrics.compression).toHaveProperty('averageCompressionRatio');
      
      expect(metrics.memory).toHaveProperty('peakUsage');
      expect(metrics.memory).toHaveProperty('currentUsage');
      expect(metrics.memory).toHaveProperty('cleanupCount');
      
      expect(metrics.io).toHaveProperty('totalWrites');
      expect(metrics.io).toHaveProperty('totalBytesWritten');
      expect(metrics.io).toHaveProperty('bufferedWrites');
    });
    
    test('should provide optimization recommendations', () => {
      const recommendations = optimizer.getOptimizationRecommendations();
      
      expect(Array.isArray(recommendations)).toBe(true);
      
      recommendations.forEach(rec => {
        expect(rec).toHaveProperty('type');
        expect(rec).toHaveProperty('priority');
        expect(rec).toHaveProperty('message');
        expect(rec).toHaveProperty('currentValue');
        expect(rec).toHaveProperty('recommendedValue');
      });
    });
  });
  
  describe('Buffer Management', () => {
    test('should optimize write buffers', () => {
      // Add some buffers
      optimizer.writeBuffers.set('test1', { data: [], lastWrite: Date.now() - 10000 });
      optimizer.writeBuffers.set('test2', { data: ['data'], lastWrite: Date.now() });
      optimizer.writeBuffers.set('test3', { data: [], lastWrite: Date.now() - 400000 }); // Stale
      
      const initialCount = optimizer.writeBuffers.size;
      
      optimizer.optimizeWriteBuffers();
      
      const finalCount = optimizer.writeBuffers.size;
      expect(finalCount).toBeLessThan(initialCount);
    });
    
    test('should identify stale buffers correctly', () => {
      const staleBuffer = { data: [], lastWrite: Date.now() - 400000 };
      const freshBuffer = { data: [], lastWrite: Date.now() };
      
      optimizer.writeBuffers.set('stale', staleBuffer);
      optimizer.writeBuffers.set('fresh', freshBuffer);
      
      expect(optimizer.isBufferStale('stale')).toBe(true);
      expect(optimizer.isBufferStale('fresh')).toBe(false);
    });
  });
  
  describe('Utility Functions', () => {
    test('should format bytes correctly', () => {
      expect(optimizer.formatBytes(0)).toBe('0 Bytes');
      expect(optimizer.formatBytes(512)).toBe('512 Bytes');
      expect(optimizer.formatBytes(1024)).toBe('1 KB');
      expect(optimizer.formatBytes(1536)).toBe('1.5 KB');
      expect(optimizer.formatBytes(1024 * 1024)).toBe('1 MB');
      expect(optimizer.formatBytes(1024 * 1024 * 1024)).toBe('1 GB');
    });
    
    test('should estimate data size', () => {
      const smallData = [{ id: 1, name: 'test' }];
      const largeData = new Array(100).fill(null).map((_, i) => ({
        id: i,
        data: 'x'.repeat(100),
        nested: { value: i * 2 }
      }));
      
      const smallSize = optimizer.estimateDataSize(smallData);
      const largeSize = optimizer.estimateDataSize(largeData);
      
      expect(smallSize).toBeGreaterThan(0);
      expect(largeSize).toBeGreaterThan(smallSize);
    });
    
    test('should estimate processing time', () => {
      const time1 = optimizer.estimateProcessingTime(1000, 100);
      const time2 = optimizer.estimateProcessingTime(5000, 500);
      
      expect(time1).toBeGreaterThan(0);
      expect(time2).toBeGreaterThan(time1);
    });
  });
  
  describe('Scheduled Cleanup', () => {
    test('should perform scheduled cleanup', async () => {
      const cleanupSpy = jest.spyOn(optimizer, 'compressOldLogs');
      const fileCleanupSpy = jest.spyOn(optimizer, 'cleanupOldFiles');
      const bufferSpy = jest.spyOn(optimizer, 'optimizeWriteBuffers');
      
      await optimizer.performScheduledCleanup();
      
      expect(cleanupSpy).toHaveBeenCalled();
      expect(fileCleanupSpy).toHaveBeenCalled();
      expect(bufferSpy).toHaveBeenCalled();
      
      cleanupSpy.mockRestore();
      fileCleanupSpy.mockRestore();
      bufferSpy.mockRestore();
    });
    
    test('should emit cleanup completed event', (done) => {
      optimizer.on('cleanupCompleted', (stats) => {
        expect(stats.timestamp).toBeDefined();
        expect(stats.compressionStats).toBeDefined();
        expect(stats.memoryStats).toBeDefined();
        done();
      });
      
      optimizer.performScheduledCleanup();
    });
  });
  
  describe('Error Handling', () => {
    test('should handle compression errors gracefully', async () => {
      const testFile = path.join(testLogDir, 'error-test.log');
      fs.writeFileSync(testFile, 'test content');
      
      // Make file unreadable to simulate error
      fs.chmodSync(testFile, 0o000);
      
      await expect(optimizer.compressFile(testFile)).rejects.toThrow();
      
      // Restore permissions
      fs.chmodSync(testFile, 0o644);
    });
    
    test('should handle write errors gracefully', async () => {
      const testFile = '/invalid/path/file.log';
      
      await expect(
        optimizer.optimizedWrite(testFile, 'test data')
      ).rejects.toThrow();
    });
    
    test('should handle buffer flush errors gracefully', async () => {
      const testFile = '/invalid/path/buffer.log';
      
      optimizer.writeBuffers.set(testFile, {
        data: ['test data'],
        lastWrite: Date.now(),
        flushTimer: null
      });
      
      // Should not throw
      await optimizer.flushBuffer(testFile);
    });
  });
  
  describe('Cleanup and Resource Management', () => {
    test('should close properly and cleanup resources', async () => {
      // Add some buffers
      await optimizer.optimizedWrite(path.join(testLogDir, 'cleanup.log'), 'test data', { buffer: true });
      
      const flushSpy = jest.spyOn(optimizer, 'flushAllBuffers');
      
      await optimizer.close();
      
      expect(flushSpy).toHaveBeenCalled();
      expect(optimizer.cleanupTimer).toBeNull();
      expect(optimizer.memoryMonitor).toBeNull();
      
      flushSpy.mockRestore();
    });
  });
});