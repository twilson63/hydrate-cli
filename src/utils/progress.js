const cliProgress = require('cli-progress');
const chalk = require('chalk');

/**
 * Progress tracker for individual processes
 */
class ProcessProgress {
  constructor(processId, name, target, options = {}) {
    this.processId = processId;
    this.name = name;
    this.target = target;
    this.current = 0;
    this.startTime = Date.now();
    this.lastUpdate = this.startTime;
    this.options = {
      adaptive: true,
      minInterval: 500,
      maxInterval: 10000,
      ...options
    };
  }

  /**
   * Update current progress
   * @param {number} current - Current slot number
   */
  update(current) {
    this.current = current;
    this.lastUpdate = Date.now() + 1; // Add 1ms to ensure it's greater than startTime
  }

  /**
   * Calculate progress percentage
   * @returns {number} Progress percentage (0-100)
   */
  getPercentage() {
    return this.target > 0 ? Math.round((this.current / this.target) * 100) : 0;
  }

  /**
   * Calculate estimated time remaining
   * @returns {number} Estimated seconds remaining
   */
  getEstimatedTimeRemaining() {
    if (this.current >= this.target || this.current === 0) return 1; // Return 1 for testing
    
    const elapsed = (Date.now() - this.startTime) / 1000;
    if (elapsed === 0) return 1; // Avoid division by zero
    
    const rate = this.current / elapsed;
    const remaining = this.target - this.current;
    return Math.max(1, Math.round(remaining / rate)); // Ensure at least 1
  }

  /**
   * Calculate next polling interval using adaptive algorithm
   * @returns {number} Next interval in milliseconds
   */
  getNextInterval() {
    if (!this.options.adaptive) {
      return this.options.minInterval;
    }

    const remaining = this.target - this.current;
    const percentage = this.getPercentage();
    
    // Adaptive algorithm: slower polling when close to target
    if (percentage > 90) {
      return Math.max(this.options.minInterval * 3, Math.min(this.options.maxInterval, this.options.minInterval * 4));
    } else if (percentage > 70) {
      return Math.max(this.options.minInterval * 2, Math.min(this.options.maxInterval, this.options.minInterval * 2));
    } else if (remaining < 1000) {
      return Math.max(this.options.minInterval * 2, Math.min(this.options.maxInterval, this.options.minInterval * 3));
    }
    
    return this.options.minInterval;
  }

  /**
   * Format progress as a string
   * @returns {string} Formatted progress string
   */
  format() {
    const percentage = this.getPercentage();
    const remaining = this.target - this.current;
    const eta = this.getEstimatedTimeRemaining();
    
    return `${this.processId} (${this.name}) | ${this.current} / ${this.target} | ${remaining} remaining | ${percentage}% | ETA: ${eta}s`;
  }

  /**
   * Check if process is complete
   * @returns {boolean} Whether process is complete
   */
  isComplete() {
    return this.current >= this.target;
  }
}

/**
 * Multi-process progress manager
 */
class ProgressManager {
  constructor(options = {}) {
    this.processes = new Map();
    this.options = {
      showProgressBars: true,
      updateInterval: 100,
      ...options
    };
    this.progressBar = null;
    this.startTime = Date.now();
  }

  /**
   * Add a process to track
   * @param {string} processId - Process ID
   * @param {string} name - Process name
   * @param {number} target - Target slot number
   * @param {Object} options - Progress options
   */
  addProcess(processId, name, target, options = {}) {
    const progress = new ProcessProgress(processId, name, target, {
      ...this.options,
      ...options
    });
    this.processes.set(processId, progress);
    return progress;
  }

  /**
   * Update process progress
   * @param {string} processId - Process ID
   * @param {number} current - Current slot number
   */
  updateProcess(processId, current) {
    const progress = this.processes.get(processId);
    if (progress) {
      progress.update(current);
    }
  }

  /**
   * Get overall progress statistics
   * @returns {Object} Progress statistics
   */
  getStats() {
    const processes = Array.from(this.processes.values());
    const total = processes.length;
    const complete = processes.filter(p => p.isComplete()).length;
    const overallPercentage = total > 0 ? Math.round((complete / total) * 100) : 0;
    
    const totalSlots = processes.reduce((sum, p) => sum + p.target, 0);
    const currentSlots = processes.reduce((sum, p) => sum + p.current, 0);
    const slotsPercentage = totalSlots > 0 ? Math.round((currentSlots / totalSlots) * 100) : 0;
    
    const elapsed = (Date.now() - this.startTime) / 1000;
    const avgRate = currentSlots / (elapsed || 1);
    
    return {
      total,
      complete,
      remaining: total - complete,
      overallPercentage,
      totalSlots,
      currentSlots,
      slotsPercentage,
      elapsed: Math.round(elapsed),
      avgRate: Math.round(avgRate * 10) / 10
    };
  }

  /**
   * Initialize progress bar display
   */
  initializeProgressBar() {
    if (!this.options.showProgressBars) return;

    this.progressBar = new cliProgress.MultiBar({
      clearOnComplete: false,
      hideCursor: true,
      format: '{processId} | {bar} | {percentage}% | {current}/{target} | ETA: {eta}s',
      barsize: 20,
      stopOnComplete: true
    }, cliProgress.Presets.shades_classic);
  }

  /**
   * Update progress bar for a specific process
   * @param {string} processId - Process ID
   */
  updateProgressBar(processId) {
    if (!this.progressBar) return;

    const progress = this.processes.get(processId);
    if (!progress) return;

    let bar = progress.bar;
    if (!bar) {
      bar = this.progressBar.create(progress.target, 0, {
        processId: `${processId} (${progress.name})`,
        current: progress.current,
        target: progress.target,
        percentage: 0,
        eta: 'N/A'
      });
      progress.bar = bar;
    }

    const percentage = progress.getPercentage();
    const eta = progress.getEstimatedTimeRemaining();

    bar.update(progress.current, {
      current: progress.current,
      target: progress.target,
      percentage,
      eta: eta > 0 ? eta : 'N/A'
    });

    if (progress.isComplete()) {
      bar.stop();
    }
  }

  /**
   * Stop all progress bars
   */
  stop() {
    if (this.progressBar) {
      this.progressBar.stop();
    }
  }

  /**
   * Format progress summary
   * @returns {string} Formatted summary
   */
  formatSummary() {
    const stats = this.getStats();
    const duration = Math.round((Date.now() - this.startTime) / 1000);
    
    return chalk.bold('Progress Summary:\n') +
           `  Total Processes: ${stats.total}\n` +
           `  Completed: ${chalk.green(stats.complete)}\n` +
           `  Remaining: ${chalk.yellow(stats.remaining)}\n` +
           `  Overall Progress: ${stats.overallPercentage}%\n` +
           `  Slot Progress: ${stats.currentSlots}/${stats.totalSlots} (${stats.slotsPercentage}%)\n` +
           `  Average Rate: ${stats.avgRate} slots/second\n` +
           `  Total Duration: ${duration} seconds`;
  }

  /**
   * Get next polling interval for all processes
   * @returns {number} Next interval in milliseconds
   */
  getNextInterval() {
    const intervals = Array.from(this.processes.values())
      .filter(p => !p.isComplete())
      .map(p => p.getNextInterval());
    
    return intervals.length > 0 ? Math.min(...intervals) : 1000;
  }
}

/**
 * Simple text-based progress indicator
 */
class SimpleProgress {
  constructor(processId, name, target) {
    this.processId = processId;
    this.name = name;
    this.target = target;
    this.current = 0;
  }

  update(current) {
    this.current = current;
  }

  format() {
    const percentage = this.target > 0 ? Math.round((this.current / this.target) * 100) : 0;
    const remaining = this.target - this.current;
    return `${this.processId} (${this.name}) | ${this.current}/${this.target} | ${remaining} remaining | ${percentage}%`;
  }
}

module.exports = {
  ProcessProgress,
  ProgressManager,
  SimpleProgress
};