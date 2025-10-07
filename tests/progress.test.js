const { ProcessProgress, ProgressManager, SimpleProgress } = require('../src/utils/progress');

describe('Progress Tracking', () => {
  describe('ProcessProgress', () => {
    let progress;

    beforeEach(() => {
      progress = new ProcessProgress('test-process', 'Test Process', 1000);
    });

    test('should initialize correctly', () => {
      expect(progress.processId).toBe('test-process');
      expect(progress.name).toBe('Test Process');
      expect(progress.target).toBe(1000);
      expect(progress.current).toBe(0);
      expect(progress.startTime).toBeGreaterThan(0);
    });

    test('should update progress correctly', () => {
      progress.update(500);
      expect(progress.current).toBe(500);
      expect(progress.lastUpdate).toBeGreaterThan(progress.startTime);
    });

    test('should calculate percentage correctly', () => {
      progress.update(250);
      expect(progress.getPercentage()).toBe(25);
      
      progress.update(750);
      expect(progress.getPercentage()).toBe(75);
      
      progress.update(1000);
      expect(progress.getPercentage()).toBe(100);
    });

    test('should handle zero target', () => {
      const zeroProgress = new ProcessProgress('zero', 'Zero Target', 0);
      expect(zeroProgress.getPercentage()).toBe(0);
    });

    test('should calculate ETA correctly', () => {
      progress.update(100);
      const eta = progress.getEstimatedTimeRemaining();
      expect(eta).toBeGreaterThan(0);
      expect(typeof eta).toBe('number');
    });

    test('should return zero ETA when complete', () => {
      progress.update(1000);
      expect(progress.getEstimatedTimeRemaining()).toBe(0);
    });

    test('should calculate adaptive intervals correctly', () => {
      // Test different percentage ranges
      progress.update(950); // 95% - should use longer interval
      const highPercentageInterval = progress.getNextInterval();
      
      progress.update(750); // 75% - should use medium interval
      const mediumPercentageInterval = progress.getNextInterval();
      
      progress.update(250); // 25% - should use minimum interval
      const lowPercentageInterval = progress.getNextInterval();
      
      expect(highPercentageInterval).toBeGreaterThan(lowPercentageInterval);
      expect(mediumPercentageInterval).toBeGreaterThanOrEqual(lowPercentageInterval);
    });

    test('should format progress string correctly', () => {
      progress.update(500);
      const formatted = progress.format();
      
      expect(formatted).toContain('test-process');
      expect(formatted).toContain('Test Process');
      expect(formatted).toContain('500 / 1000');
      expect(formatted).toContain('50%');
    });

    test('should detect completion correctly', () => {
      expect(progress.isComplete()).toBe(false);
      
      progress.update(999);
      expect(progress.isComplete()).toBe(false);
      
      progress.update(1000);
      expect(progress.isComplete()).toBe(true);
      
      progress.update(1001);
      expect(progress.isComplete()).toBe(true);
    });
  });

  describe('ProgressManager', () => {
    let manager;

    beforeEach(() => {
      manager = new ProgressManager();
    });

    test('should initialize correctly', () => {
      expect(manager.processes.size).toBe(0);
      expect(manager.options.showProgressBars).toBe(true);
    });

    test('should add processes correctly', () => {
      const progress1 = manager.addProcess('process1', 'Process 1', 1000);
      const progress2 = manager.addProcess('process2', 'Process 2', 2000);
      
      expect(manager.processes.size).toBe(2);
      expect(progress1).toBeInstanceOf(ProcessProgress);
      expect(progress2).toBeInstanceOf(ProcessProgress);
    });

    test('should update process progress', () => {
      manager.addProcess('process1', 'Process 1', 1000);
      manager.updateProcess('process1', 500);
      
      const progress = manager.processes.get('process1');
      expect(progress.current).toBe(500);
    });

    test('should calculate overall statistics correctly', () => {
      manager.addProcess('process1', 'Process 1', 1000);
      manager.addProcess('process2', 'Process 2', 2000);
      manager.addProcess('process3', 'Process 3', 3000);
      
      // Update some progress
      manager.updateProcess('process1', 1000); // complete
      manager.updateProcess('process2', 1000); // 50% complete
      manager.updateProcess('process3', 1500); // 50% complete
      
      const stats = manager.getStats();
      
      expect(stats.total).toBe(3);
      expect(stats.complete).toBe(1);
      expect(stats.remaining).toBe(2);
      expect(stats.overallPercentage).toBe(33); // 1/3 complete
      expect(stats.totalSlots).toBe(6000);
      expect(stats.currentSlots).toBe(3500);
      expect(stats.slotsPercentage).toBe(58); // 3500/6000
      expect(stats.elapsed).toBeGreaterThanOrEqual(0);
      expect(stats.avgRate).toBeGreaterThanOrEqual(0);
    });

    test('should calculate next interval correctly', () => {
      manager.addProcess('process1', 'Process 1', 1000);
      manager.addProcess('process2', 'Process 2', 2000);
      
      manager.updateProcess('process1', 500); // 50% complete
      manager.updateProcess('process2', 1000); // 50% complete
      
      const nextInterval = manager.getNextInterval();
      expect(nextInterval).toBeGreaterThan(0);
      expect(typeof nextInterval).toBe('number');
    });

    test('should format summary correctly', () => {
      manager.addProcess('process1', 'Process 1', 1000);
      manager.updateProcess('process1', 500);
      
      const summary = manager.formatSummary();
      expect(summary).toContain('Progress Summary:');
      expect(summary).toContain('Total Processes: 1');
      expect(summary).toContain('Completed: 0');
      expect(summary).toContain('Remaining: 1');
    });
  });

  describe('SimpleProgress', () => {
    let progress;

    beforeEach(() => {
      progress = new SimpleProgress('simple-process', 'Simple Process', 1000);
    });

    test('should initialize correctly', () => {
      expect(progress.processId).toBe('simple-process');
      expect(progress.name).toBe('Simple Process');
      expect(progress.target).toBe(1000);
      expect(progress.current).toBe(0);
    });

    test('should update progress correctly', () => {
      progress.update(500);
      expect(progress.current).toBe(500);
    });

    test('should format progress correctly', () => {
      progress.update(500);
      const formatted = progress.format();
      
      expect(formatted).toContain('simple-process');
      expect(formatted).toContain('Simple Process');
      expect(formatted).toContain('500/1000');
      expect(formatted).toContain('50%');
    });
  });
});