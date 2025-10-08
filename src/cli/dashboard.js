/**
 * Real-time Dashboard for monitoring and visualization
 * Provides text-based dashboard with live updates and interactive controls
 */

const blessed = require('blessed');
const contrib = require('blessed-contrib');
const { EventEmitter } = require('events');
const { Logger } = require('../utils/logger');
const { ErrorHandler } = require('../utils/errors');
const { LiveTail } = require('./liveTail');

/**
 * Real-time Dashboard for monitoring
 */
class Dashboard extends EventEmitter {
  constructor(options = {}) {
    super();
    
    this.options = {
      refreshInterval: options.refreshInterval || 1000,
      logFile: options.logFile || null,
      logDir: options.logDir || './logs',
      showProgress: options.showProgress !== false,
      showErrors: options.showErrors !== false,
      showPerformance: options.showPerformance !== false,
      ...options
    };
    
    this.logger = options.logger || new Logger({
      level: options.logLevel || 'info'
    });
    
    this.errorHandler = new ErrorHandler(this.logger);
    
    // Dashboard components
    this.screen = null;
    this.widgets = {};
    this.liveTail = null;
    
    // Data storage
    this.metrics = {
      slots: { total: 0, completed: 0, failed: 0, inProgress: 0 },
      processes: new Map(),
      errors: [],
      performance: { avgDuration: 0, throughput: 0, errorRate: 0 },
      timeline: []
    };
    
    // State
    this.isRunning = false;
    this.updateTimer = null;
    this.currentView = 'overview'; // overview, processes, errors, performance
    
    // Initialize dashboard
    this.initializeDashboard();
  }
  
  /**
   * Initialize dashboard components
   */
  initializeDashboard() {
    try {
      // Create screen
      this.screen = blessed.screen({
        smartCSR: true,
        title: 'AO Hydrate Tokens Dashboard',
        dockBorders: true,
        fullUnicode: true
      });
      
      // Setup widgets
      this.setupWidgets();
      
      // Setup key bindings
      this.setupKeyBindings();
      
      // Setup live tail integration
      this.setupLiveTail();
      
      this.logger.debug('Dashboard initialized');
      
    } catch (error) {
      this.errorHandler.handle(error, { type: 'dashboard_initialization' });
      throw error;
    }
  }
  
  /**
   * Setup dashboard widgets
   */
  setupWidgets() {
    // Grid layout
    const grid = new contrib.grid({
      rows: 12,
      cols: 12,
      screen: this.screen
    });
    
    // Header
    this.widgets.header = blessed.box({
      top: 0,
      left: 0,
      width: '100%',
      height: 3,
      content: '{center}AO Hydrate Tokens - Real-time Dashboard{/center}',
      tags: true,
      border: {
        type: 'line'
      },
      style: {
        fg: 'cyan',
        border: {
          fg: 'cyan'
        }
      }
    });
    
    // Key metrics
    this.widgets.metrics = grid.set(0, 0, 3, 3, contrib.bigText, {
      label: 'Key Metrics',
      font: 'tiny',
      fg: 'white',
      bg: 'black'
    });
    
    // Progress gauge
    this.widgets.progress = grid.set(0, 3, 3, 3, contrib.gauge, {
      label: 'Overall Progress',
      stroke: 'green',
      fill: 'white'
    });
    
    // Error rate gauge
    this.widgets.errorRate = grid.set(0, 6, 3, 3, contrib.gauge, {
      label: 'Error Rate',
      stroke: 'red',
      fill: 'white',
      percent: [0]
    });
    
    // Throughput line chart
    this.widgets.throughput = grid.set(0, 9, 3, 3, contrib.line, {
      label: 'Throughput (slots/hour)',
      style: {
        line: 'yellow',
        text: 'green',
        baseline: 'black'
      },
      x: Array.from({length: 20}, (_, i) => i.toString()),
      y: Array(20).fill(0)
    });
    
    // Process table
    this.widgets.processTable = grid.set(3, 0, 4, 6, contrib.table, {
      label: 'Process Status',
      keys: true,
      fg: 'white',
      selectedFg: 'white',
      selectedBg: 'blue',
      interactive: true,
      border: {type: "line", fg: "cyan"},
      columnSpacing: 1,
      columnWidth: [20, 10, 10, 10, 10, 12]
    });
    
    // Error log
    this.widgets.errorLog = grid.set(3, 6, 4, 6, contrib.log, {
      label: 'Recent Errors',
      fg: 'red',
      selectedFg: 'white',
      selectedBg: 'red',
      bufferLength: 50,
      mouse: true,
      scrollable: true,
      alwaysScroll: true
    });
    
    // Performance metrics
    this.widgets.performance = grid.set(7, 0, 3, 6, contrib.sparkline, {
      label: 'Response Times (ms)',
      tags: true,
      style: {
        fg: 'white',
        titleFg: 'cyan'
      }
    });
    
    // Timeline chart
    this.widgets.timeline = grid.set(7, 6, 3, 6, contrib.stackedBar, {
      label: 'Activity Timeline',
      barBgColor: ['cyan', 'red', 'green'],
      barWidth: 4,
      barSpacing: 2,
      xOffset: 0,
      maxHeight: 10,
      height: '100%',
      barChar: '█',
      legend: {
        text: ['Completed', 'Failed', 'In Progress'],
        fg: ['cyan', 'red', 'green']
      }
    });
    
    // Status bar
    this.widgets.statusBar = blessed.box({
      bottom: 0,
      left: 0,
      width: '100%',
      height: 3,
      content: 'Press [q] to quit, [1-4] to switch views, [r] to refresh',
      tags: true,
      border: {
        type: 'line'
      },
      style: {
        fg: 'white',
        bg: 'blue',
        border: {
          fg: 'white'
        }
      }
    });
    
    // Add widgets to screen
    Object.values(this.widgets).forEach(widget => {
      if (widget !== this.widgets.header && widget !== this.widgets.statusBar) {
        this.screen.append(widget);
      }
    });
    
    this.screen.append(this.widgets.header);
    this.screen.append(this.widgets.statusBar);
  }
  
  /**
   * Setup key bindings
   */
  setupKeyBindings() {
    // Quit
    this.screen.key(['q', 'C-c'], () => {
      this.stop();
    });
    
    // View switching
    this.screen.key(['1'], () => {
      this.switchView('overview');
    });
    
    this.screen.key(['2'], () => {
      this.switchView('processes');
    });
    
    this.screen.key(['3'], () => {
      this.switchView('errors');
    });
    
    this.screen.key(['4'], () => {
      this.switchView('performance');
    });
    
    // Refresh
    this.screen.key(['r'], () => {
      this.refreshDashboard();
    });
    
    // Focus process table
    this.screen.key(['tab'], () => {
      this.widgets.processTable.focus();
    });
  }
  
  /**
   * Setup live tail integration
   */
  setupLiveTail() {
    this.liveTail = new LiveTail({
      logFile: this.options.logFile,
      logDir: this.options.logDir,
      format: 'json',
      follow: true,
      logger: this.logger
    });
    
    // Listen for log events
    this.liveTail.on('log', (entry) => {
      this.processLogEntry(entry);
    });
  }
  
  /**
   * Process log entry and update metrics
   */
  processLogEntry(entry) {
    try {
      // Update slot metrics
      if (entry.event === 'slot_start') {
        this.metrics.slots.total++;
        this.metrics.slots.inProgress++;
        
        // Update process metrics
        if (!this.metrics.processes.has(entry.processId)) {
          this.metrics.processes.set(entry.processId, {
            totalSlots: 0,
            completedSlots: 0,
            failedSlots: 0,
            averageDuration: 0,
            lastSlot: null
          });
        }
        
        const processMetrics = this.metrics.processes.get(entry.processId);
        processMetrics.totalSlots++;
        processMetrics.lastSlot = entry.slot;
      }
      
      else if (entry.event === 'slot_complete') {
        this.metrics.slots.completed++;
        this.metrics.slots.inProgress = Math.max(0, this.metrics.slots.inProgress - 1);
        
        // Update process metrics
        if (this.metrics.processes.has(entry.processId)) {
          const processMetrics = this.metrics.processes.get(entry.processId);
          processMetrics.completedSlots++;
          
          if (entry.duration) {
            const totalDuration = processMetrics.averageDuration * (processMetrics.completedSlots - 1) + entry.duration;
            processMetrics.averageDuration = totalDuration / processMetrics.completedSlots;
          }
        }
        
        // Update performance metrics
        if (entry.duration) {
          this.updatePerformanceMetrics(entry.duration);
        }
      }
      
      else if (entry.event === 'slot_error') {
        this.metrics.slots.failed++;
        this.metrics.slots.inProgress = Math.max(0, this.metrics.slots.inProgress - 1);
        
        // Update process metrics
        if (this.metrics.processes.has(entry.processId)) {
          this.metrics.processes.get(entry.processId).failedSlots++;
        }
        
        // Add to error log
        this.metrics.errors.push({
          timestamp: entry.timestamp,
          processId: entry.processId,
          slot: entry.slot,
          error: entry.error || 'Unknown error',
          message: entry.message || ''
        });
        
        // Keep only recent errors
        if (this.metrics.errors.length > 50) {
          this.metrics.errors = this.metrics.errors.slice(-50);
        }
      }
      
      // Update timeline
      this.updateTimeline(entry);
      
    } catch (error) {
      this.errorHandler.handle(error, { type: 'log_processing' });
    }
  }
  
  /**
   * Update performance metrics
   */
  updatePerformanceMetrics(duration) {
    // Keep last 100 response times for sparkline
    if (!this.metrics.performance.responseTimes) {
      this.metrics.performance.responseTimes = [];
    }
    
    this.metrics.performance.responseTimes.push(duration);
    if (this.metrics.performance.responseTimes.length > 100) {
      this.metrics.performance.responseTimes = this.metrics.performance.responseTimes.slice(-100);
    }
    
    // Update average duration
    const currentAvg = this.metrics.performance.avgDuration;
    const count = this.metrics.performance.responseTimes.length;
    this.metrics.performance.avgDuration = currentAvg + (duration - currentAvg) / count;
    
    // Calculate error rate
    const totalSlots = this.metrics.slots.total;
    const failedSlots = this.metrics.slots.failed;
    this.metrics.performance.errorRate = totalSlots > 0 ? (failedSlots / totalSlots) * 100 : 0;
  }
  
  /**
   * Update timeline data
   */
  updateTimeline(entry) {
    if (!this.metrics.timeline) {
      this.metrics.timeline = [];
    }
    
    const now = new Date();
    const timeKey = now.toISOString().slice(0, 16); // Minute precision
    
    let timelineEntry = this.metrics.timeline.find(t => t.time === timeKey);
    if (!timelineEntry) {
      timelineEntry = { time: timeKey, completed: 0, failed: 0, inProgress: 0 };
      this.metrics.timeline.push(timelineEntry);
      
      // Keep only last 20 entries
      if (this.metrics.timeline.length > 20) {
        this.metrics.timeline = this.metrics.timeline.slice(-20);
      }
    }
    
    if (entry.event === 'slot_complete') {
      timelineEntry.completed++;
    } else if (entry.event === 'slot_error') {
      timelineEntry.failed++;
    } else if (entry.event === 'slot_start') {
      timelineEntry.inProgress++;
    }
  }
  
  /**
   * Update dashboard display
   */
  updateDashboard() {
    try {
      // Update key metrics
      this.updateKeyMetrics();
      
      // Update progress gauge
      this.updateProgressGauge();
      
      // Update error rate gauge
      this.updateErrorRateGauge();
      
      // Update throughput chart
      this.updateThroughputChart();
      
      // Update process table
      this.updateProcessTable();
      
      // Update error log
      this.updateErrorLog();
      
      // Update performance charts
      this.updatePerformanceCharts();
      
      // Update timeline
      this.updateTimelineChart();
      
      // Render screen
      this.screen.render();
      
    } catch (error) {
      this.errorHandler.handle(error, { type: 'dashboard_update' });
    }
  }
  
  /**
   * Update key metrics display
   */
  updateKeyMetrics() {
    const metrics = this.metrics;
    const text = `Slots: ${metrics.slots.completed}/${metrics.slots.total}\n` +
                `Failed: ${metrics.slots.failed}\n` +
                `Active: ${metrics.slots.inProgress}\n` +
                `Processes: ${metrics.processes.size}`;
    
    this.widgets.metrics.setText(text);
  }
  
  /**
   * Update progress gauge
   */
  updateProgressGauge() {
    const total = this.metrics.slots.total;
    const completed = this.metrics.slots.completed;
    const progress = total > 0 ? (completed / total) * 100 : 0;
    
    this.widgets.progress.setPercent(Math.round(progress));
  }
  
  /**
   * Update error rate gauge
   */
  updateErrorRateGauge() {
    const errorRate = this.metrics.performance.errorRate;
    this.widgets.errorRate.setPercent(Math.round(errorRate));
  }
  
  /**
   * Update throughput chart
   */
  updateThroughputChart() {
    if (this.metrics.timeline.length === 0) return;
    
    const throughputData = this.metrics.timeline.map(t => t.completed);
    
    // Calculate hourly rate for last few entries
    const recentData = throughputData.slice(-5);
    const hourlyRate = recentData.reduce((sum, val) => sum + val, 0) * 12; // 5-minute buckets -> hourly
    
    this.widgets.throughput.setData([
      {
        title: 'Slots/Hour',
        x: Array.from({length: recentData.length}, (_, i) => i.toString()),
        y: recentData.map(val => val * 12) // Convert to hourly rate
      }
    ]);
  }
  
  /**
   * Update process table
   */
  updateProcessTable() {
    const data = [
      ['Process ID', 'Total', 'Completed', 'Failed', 'Success %', 'Avg Duration']
    ];
    
    this.metrics.processes.forEach((metrics, processId) => {
      const successRate = metrics.totalSlots > 0 ? 
        ((metrics.completedSlots / metrics.totalSlots) * 100).toFixed(1) : '0.0';
      
      const avgDuration = metrics.averageDuration ? 
        `${Math.round(metrics.averageDuration)}ms` : 'N/A';
      
      data.push([
        processId.substring(0, 18), // Truncate long process IDs
        metrics.totalSlots.toString(),
        metrics.completedSlots.toString(),
        metrics.failedSlots.toString(),
        successRate,
        avgDuration
      ]);
    });
    
    this.widgets.processTable.setData(data);
  }
  
  /**
   * Update error log
   */
  updateErrorLog() {
    this.widgets.errorLog.clearItems();
    
    this.metrics.errors.slice(-10).forEach(error => {
      const time = new Date(error.timestamp).toLocaleTimeString();
      const message = `${time} - ${error.processId}: ${error.error}`;
      this.widgets.errorLog.log(message);
    });
  }
  
  /**
   * Update performance charts
   */
  updatePerformanceCharts() {
    if (this.metrics.performance.responseTimes && this.metrics.performance.responseTimes.length > 0) {
      this.widgets.performance.setData(
        ['Response Times'],
        [this.metrics.performance.responseTimes]
      );
    }
  }
  
  /**
   * Update timeline chart
   */
  updateTimelineChart() {
    if (this.metrics.timeline.length === 0) return;
    
    const timeline = this.metrics.timeline.slice(-10); // Last 10 time periods
    
    const completed = timeline.map(t => t.completed);
    const failed = timeline.map(t => t.failed);
    const inProgress = timeline.map(t => t.inProgress);
    
    this.widgets.timeline.setData([
      completed,
      failed,
      inProgress
    ]);
  }
  
  /**
   * Switch dashboard view
   */
  switchView(view) {
    this.currentView = view;
    this.logger.debug(`Switched to view: ${view}`);
    
    // Update status bar to reflect current view
    const viewNames = {
      overview: 'Overview',
      processes: 'Process Details',
      errors: 'Error Analysis',
      performance: 'Performance Metrics'
    };
    
    this.widgets.statusBar.setContent(
      `View: ${viewNames[view]} | Press [q] to quit, [1-4] to switch views, [r] to refresh, [tab] to focus table`
    );
    
    this.screen.render();
  }
  
  /**
   * Refresh dashboard
   */
  refreshDashboard() {
    this.logger.debug('Manual dashboard refresh');
    this.updateDashboard();
  }
  
  /**
   * Start dashboard
   */
  async start() {
    try {
      this.isRunning = true;
      
      this.logger.info('Starting dashboard...');
      
      // Start live tail
      await this.liveTail.start();
      
      // Start update timer
      this.updateTimer = setInterval(() => {
        if (this.isRunning) {
          this.updateDashboard();
        }
      }, this.options.refreshInterval);
      
      // Initial render
      this.screen.render();
      
      this.logger.info('Dashboard started successfully');
      
    } catch (error) {
      this.errorHandler.handle(error, { type: 'startup' });
      throw error;
    }
  }
  
  /**
   * Stop dashboard
   */
  stop(exitProcess = true) {
    this.logger.info('Stopping dashboard...');
    this.isRunning = false;
    
    if (this.updateTimer) {
      clearInterval(this.updateTimer);
      this.updateTimer = null;
    }
    
    if (this.liveTail) {
      this.liveTail.stop();
    }
    
    if (this.screen) {
      this.screen.destroy();
    }
    
    if (exitProcess) {
      process.exit(0);
    }
  }
}

module.exports = { Dashboard };