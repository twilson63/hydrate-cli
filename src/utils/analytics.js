/**
 * Enhanced Analytics Engine for hydrate-tokens CLI
 * Provides predictive ETA calculations, performance trend analysis, bottleneck identification,
 * comparative analysis, and statistical analysis with confidence intervals
 */

const { EventEmitter } = require('events');
const fs = require('fs');
const path = require('path');
const { Logger } = require('./logger');
const { HydrateTokensError } = require('./errors');

/**
 * Enhanced Analytics Engine for performance analysis and prediction
 * @extends EventEmitter
 */
class AnalyticsEngine extends EventEmitter {
  constructor(options = {}) {
    super();
    
    this.logger = options.logger || new Logger({ level: 'info' });
    this.dataDir = options.dataDir || './analytics-data';
    this.historicalDataLimit = options.historicalDataLimit || 10000;
    this.confidenceLevel = options.confidenceLevel || 0.95;
    this.trendAnalysisWindow = options.trendAnalysisWindow || 100;
    this.predictionAccuracyThreshold = options.predictionAccuracyThreshold || 0.8;
    
    // Data storage
    this.historicalData = [];
    this.processProfiles = new Map();
    this.performanceTrends = new Map();
    this.bottlenecks = new Map();
    this.predictions = new Map();
    
    // Statistical models
    this.regressionModels = new Map();
    this.timeSeriesModels = new Map();
    
    // Performance tracking
    this.analysisMetrics = {
      totalAnalyses: 0,
      successfulPredictions: 0,
      failedPredictions: 0,
      averageAccuracy: 0,
      lastAnalysis: null
    };
    
    this.initializeDataStorage();
  }
  
  /**
   * Initialize data storage directory
   * @private
   */
  initializeDataStorage() {
    try {
      if (!fs.existsSync(this.dataDir)) {
        fs.mkdirSync(this.dataDir, { recursive: true });
      }
      
      this.loadHistoricalData();
      this.logger.debug('Analytics engine initialized', { dataDir: this.dataDir });
    } catch (error) {
      this.logger.error('Failed to initialize analytics data storage', { error: error.message });
      throw new HydrateTokensError('Analytics initialization failed', 'ANALYTICS_INIT_ERROR', { error: error.message });
    }
  }
  
  /**
   * Load historical data from disk
   * @private
   */
  loadHistoricalData() {
    try {
      const dataFile = path.join(this.dataDir, 'historical-data.json');
      if (fs.existsSync(dataFile)) {
        const data = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
        this.historicalData = data.slice(-this.historicalDataLimit);
        this.logger.debug(`Loaded ${this.historicalData.length} historical data points`);
      }
    } catch (error) {
      this.logger.warn('Failed to load historical data', { error: error.message });
    }
  }
  
  /**
   * Save historical data to disk
   * @private
   */
  saveHistoricalData() {
    try {
      const dataFile = path.join(this.dataDir, 'historical-data.json');
      const dataToSave = this.historicalData.slice(-this.historicalDataLimit);
      fs.writeFileSync(dataFile, JSON.stringify(dataToSave, null, 2));
      this.logger.debug(`Saved ${dataToSave.length} historical data points`);
    } catch (error) {
      this.logger.error('Failed to save historical data', { error: error.message });
    }
  }
  
  /**
   * Record a new data point for analysis
   * @param {Object} data - Data point to record
   * @param {string} data.processId - Process ID
   * @param {number} data.slot - Slot number
   * @param {number} data.duration - Duration in milliseconds
   * @param {string} data.status - Status (success, failed, retry)
   * @param {Object} data.metadata - Additional metadata
   */
  recordDataPoint(data) {
    try {
      const dataPoint = {
        timestamp: new Date().toISOString(),
        processId: data.processId,
        slot: data.slot,
        duration: data.duration,
        status: data.status,
        metadata: data.metadata || {},
        environment: data.environment || 'unknown',
        version: data.version || '1.0.0'
      };
      
      this.historicalData.push(dataPoint);
      
      // Update process profile
      this.updateProcessProfile(dataPoint);
      
      // Update performance trends
      this.updatePerformanceTrends(dataPoint);
      
      // Check for bottlenecks
      this.analyzeBottlenecks(dataPoint);
      
      // Trim historical data if needed
      if (this.historicalData.length > this.historicalDataLimit) {
        this.historicalData = this.historicalData.slice(-this.historicalDataLimit);
      }
      
      // Save data periodically
      if (this.historicalData.length % 100 === 0) {
        this.saveHistoricalData();
      }
      
      this.emit('dataRecorded', dataPoint);
      
    } catch (error) {
      this.logger.error('Failed to record data point', { error: error.message, data });
    }
  }
  
  /**
   * Update process profile with new data
   * @private
   * @param {Object} dataPoint - Data point to analyze
   */
  updateProcessProfile(dataPoint) {
    const { processId, duration, status } = dataPoint;
    
    if (!this.processProfiles.has(processId)) {
      this.processProfiles.set(processId, {
        totalSlots: 0,
        completedSlots: 0,
        failedSlots: 0,
        totalDuration: 0,
        averageDuration: 0,
        durationHistory: [],
        successRate: 0,
        lastUpdated: null,
        performanceScore: 0
      });
    }
    
    const profile = this.processProfiles.get(processId);
    profile.totalSlots++;
    profile.lastUpdated = dataPoint.timestamp;
    
    if (status === 'success') {
      profile.completedSlots++;
      profile.totalDuration += duration;
      profile.durationHistory.push(duration);
      
      // Keep only recent history
      if (profile.durationHistory.length > this.trendAnalysisWindow) {
        profile.durationHistory = profile.durationHistory.slice(-this.trendAnalysisWindow);
      }
      
      // Update average duration
      profile.averageDuration = profile.totalDuration / profile.completedSlots;
    } else if (status === 'failed') {
      profile.failedSlots++;
    }
    
    // Update success rate
    profile.successRate = profile.totalSlots > 0 ? (profile.completedSlots / profile.totalSlots) * 100 : 0;
    
    // Calculate performance score (0-100)
    profile.performanceScore = this.calculatePerformanceScore(profile);
  }
  
  /**
   * Calculate performance score for a process profile
   * @private
   * @param {Object} profile - Process profile
   * @returns {number} Performance score (0-100)
   */
  calculatePerformanceScore(profile) {
    const { successRate, averageDuration, durationHistory } = profile;
    
    // Base score from success rate (60% weight)
    let score = successRate * 0.6;
    
    // Duration consistency bonus (20% weight)
    if (durationHistory.length >= 10) {
      const consistency = this.calculateDurationConsistency(durationHistory);
      score += consistency * 20;
    }
    
    // Speed bonus (20% weight) - faster is better
    if (averageDuration > 0) {
      const speedScore = Math.max(0, 100 - (averageDuration / 100)); // Normalize duration
      score += Math.min(20, speedScore * 0.2);
    }
    
    return Math.min(100, Math.max(0, score));
  }
  
  /**
   * Calculate duration consistency score
   * @private
   * @param {Array} durations - Array of duration values
   * @returns {number} Consistency score (0-1)
   */
  calculateDurationConsistency(durations) {
    if (durations.length < 2) return 0;
    
    const mean = durations.reduce((sum, val) => sum + val, 0) / durations.length;
    const variance = durations.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / durations.length;
    const stdDev = Math.sqrt(variance);
    
    // Coefficient of variation (lower is more consistent)
    const cv = stdDev / mean;
    
    // Convert to consistency score (0-1, where 1 is perfectly consistent)
    return Math.max(0, 1 - Math.min(1, cv));
  }
  
  /**
   * Update performance trends
   * @private
   * @param {Object} dataPoint - Data point to analyze
   */
  updatePerformanceTrends(dataPoint) {
    const { processId, timestamp, duration } = dataPoint;
    
    if (!this.performanceTrends.has(processId)) {
      this.performanceTrends.set(processId, {
        data: [],
        trend: 'stable',
        slope: 0,
        correlation: 0,
        lastAnalyzed: null
      });
    }
    
    const trend = this.performanceTrends.get(processId);
    trend.data.push({
      timestamp: new Date(timestamp).getTime(),
      duration: duration,
      date: timestamp
    });
    
    // Keep only recent data for trend analysis
    if (trend.data.length > this.trendAnalysisWindow) {
      trend.data = trend.data.slice(-this.trendAnalysisWindow);
    }
    
    // Perform trend analysis if we have enough data
    if (trend.data.length >= 10) {
      this.performTrendAnalysis(processId);
    }
  }
  
  /**
   * Perform trend analysis for a process
   * @private
   * @param {string} processId - Process ID to analyze
   */
  performTrendAnalysis(processId) {
    const trend = this.performanceTrends.get(processId);
    if (!trend || trend.data.length < 10) return;
    
    try {
      // Simple linear regression
      const result = this.linearRegression(trend.data);
      trend.slope = result.slope;
      trend.correlation = result.correlation;
      
      // Determine trend direction
      if (Math.abs(trend.correlation) < 0.3) {
        trend.trend = 'stable';
      } else if (trend.slope > 0.1) {
        trend.trend = 'degrading';
      } else if (trend.slope < -0.1) {
        trend.trend = 'improving';
      } else {
        trend.trend = 'stable';
      }
      
      trend.lastAnalyzed = new Date().toISOString();
      
    } catch (error) {
      this.logger.error('Trend analysis failed', { processId, error: error.message });
    }
  }
  
  /**
   * Simple linear regression calculation
   * @private
   * @param {Array} data - Data points with x (timestamp) and y (duration) values
   * @returns {Object} Regression results
   */
  linearRegression(data) {
    const n = data.length;
    const sumX = data.reduce((sum, point) => sum + point.timestamp, 0);
    const sumY = data.reduce((sum, point) => sum + point.duration, 0);
    const sumXY = data.reduce((sum, point) => sum + point.timestamp * point.duration, 0);
    const sumXX = data.reduce((sum, point) => sum + point.timestamp * point.timestamp, 0);
    const sumYY = data.reduce((sum, point) => sum + point.duration * point.duration, 0);
    
    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;
    
    // Calculate correlation coefficient
    const numerator = n * sumXY - sumX * sumY;
    const denominator = Math.sqrt((n * sumXX - sumX * sumX) * (n * sumYY - sumY * sumY));
    const correlation = denominator === 0 ? 0 : numerator / denominator;
    
    return { slope, intercept, correlation };
  }
  
  /**
   * Analyze bottlenecks in the system
   * @private
   * @param {Object} dataPoint - Data point to analyze
   */
  analyzeBottlenecks(dataPoint) {
    const { processId, duration, status, timestamp } = dataPoint;
    
    // Only analyze successful completions for bottleneck detection
    if (status !== 'success') return;
    
    const processProfile = this.processProfiles.get(processId);
    if (!processProfile || processProfile.durationHistory.length < 5) return;
    
    // Calculate current duration relative to historical average
    const relativeDuration = duration / processProfile.averageDuration;
    
    // Detect potential bottleneck (duration > 150% of average)
    if (relativeDuration > 1.5) {
      const bottleneck = {
        processId,
        timestamp,
        duration,
        averageDuration: processProfile.averageDuration,
        severity: this.calculateBottleneckSeverity(relativeDuration),
        type: this.classifyBottleneckType(duration, processProfile),
        detectedAt: new Date().toISOString()
      };
      
      this.bottlenecks.set(`${processId}-${timestamp}`, bottleneck);
      this.emit('bottleneckDetected', bottleneck);
      
      this.logger.warn('Bottleneck detected', {
        processId,
        duration,
        averageDuration: processProfile.averageDuration,
        severity: bottleneck.severity,
        type: bottleneck.type
      });
    }
  }
  
  /**
   * Calculate bottleneck severity
   * @private
   * @param {number} relativeDuration - Duration relative to average
   * @returns {string} Severity level
   */
  calculateBottleneckSeverity(relativeDuration) {
    if (relativeDuration > 3) return 'critical';
    if (relativeDuration > 2) return 'high';
    if (relativeDuration > 1.5) return 'medium';
    return 'low';
  }
  
  /**
   * Classify bottleneck type
   * @private
   * @param {number} duration - Current duration
   * @param {Object} profile - Process profile
   * @returns {string} Bottleneck type
   */
  classifyBottleneckType(duration, profile) {
    // Simple classification based on duration patterns
    if (duration > 10000) return 'long_running';
    if (profile.failedSlots > profile.completedSlots) return 'error_prone';
    if (duration > profile.averageDuration * 2) return 'performance_degradation';
    return 'unknown';
  }
  
  /**
   * Predict ETA for a process
   * @param {string} processId - Process ID
   * @param {number} currentSlot - Current slot
   * @param {number} targetSlot - Target slot
   * @param {Object} options - Prediction options
   * @returns {Object} Prediction results
   */
  predictETA(processId, currentSlot, targetSlot, options = {}) {
    try {
      const profile = this.processProfiles.get(processId);
      if (!profile || profile.completedSlots === 0) {
        return {
          success: false,
          error: 'Insufficient data for prediction',
          confidence: 0
        };
      }
      
      const remainingSlots = targetSlot - currentSlot;
      if (remainingSlots <= 0) {
        return {
          success: true,
          eta: 0,
          confidence: 1,
          message: 'Target already reached'
        };
      }
      
      // Calculate base ETA
      const baseETA = remainingSlots * profile.averageDuration;
      
      // Apply trend adjustment
      const trend = this.performanceTrends.get(processId);
      let trendAdjustment = 1;
      
      if (trend && trend.trend === 'degrading' && trend.slope > 0) {
        // If performance is degrading, increase ETA
        trendAdjustment = 1 + (trend.slope * 0.1);
      } else if (trend && trend.trend === 'improving' && trend.slope < 0) {
        // If performance is improving, decrease ETA
        trendAdjustment = Math.max(0.8, 1 + (trend.slope * 0.05));
      }
      
      // Apply confidence adjustment based on data quality
      const confidence = this.calculatePredictionConfidence(profile, trend);
      const confidenceAdjustment = confidence < 0.7 ? 1.2 : 1;
      
      const adjustedETA = baseETA * trendAdjustment * confidenceAdjustment;
      
      const prediction = {
        success: true,
        eta: Math.round(adjustedETA),
        baseETA: Math.round(baseETA),
        remainingSlots,
        averageDurationPerSlot: profile.averageDuration,
        confidence: Math.round(confidence * 100) / 100,
        trend: trend ? trend.trend : 'unknown',
        trendCorrelation: trend ? trend.correlation : 0,
        predictedAt: new Date().toISOString()
      };
      
      // Store prediction for accuracy tracking
      const predictionKey = `${processId}-${currentSlot}-${targetSlot}`;
      this.predictions.set(predictionKey, {
        ...prediction,
        actualDuration: null,
        accuracy: null
      });
      
      this.analysisMetrics.totalAnalyses++;
      this.analysisMetrics.lastAnalysis = new Date().toISOString();
      
      return prediction;
      
    } catch (error) {
      this.logger.error('ETA prediction failed', { processId, error: error.message });
      return {
        success: false,
        error: error.message,
        confidence: 0
      };
    }
  }
  
  /**
   * Calculate prediction confidence
   * @private
   * @param {Object} profile - Process profile
   * @param {Object} trend - Performance trend
   * @returns {number} Confidence score (0-1)
   */
  calculatePredictionConfidence(profile, trend) {
    let confidence = 0.5; // Base confidence
    
    // Data quantity factor (30% weight)
    const dataQuantityScore = Math.min(1, profile.completedSlots / 50);
    confidence += dataQuantityScore * 0.3;
    
    // Consistency factor (40% weight)
    if (profile.durationHistory.length >= 10) {
      const consistency = this.calculateDurationConsistency(profile.durationHistory);
      confidence += consistency * 0.4;
    }
    
    // Trend reliability factor (30% weight)
    if (trend && trend.data.length >= 20 && Math.abs(trend.correlation) > 0.5) {
      confidence += 0.3;
    }
    
    return Math.min(1, confidence);
  }
  
  /**
   * Validate prediction accuracy when actual completion occurs
   * @param {string} processId - Process ID
   * @param {number} slot - Slot number
   * @param {number} actualDuration - Actual duration
   */
  validatePrediction(processId, slot, actualDuration) {
    // Find matching prediction
    for (const [key, prediction] of this.predictions) {
      if (key.startsWith(`${processId}-${slot}`) && !prediction.actualDuration) {
        prediction.actualDuration = actualDuration;
        
        // Calculate accuracy
        const accuracy = 1 - Math.abs(prediction.eta - actualDuration) / Math.max(prediction.eta, actualDuration);
        prediction.accuracy = Math.max(0, accuracy);
        
        // Update metrics
        if (prediction.accuracy >= this.predictionAccuracyThreshold) {
          this.analysisMetrics.successfulPredictions++;
        } else {
          this.analysisMetrics.failedPredictions++;
        }
        
        // Update average accuracy
        const total = this.analysisMetrics.successfulPredictions + this.analysisMetrics.failedPredictions;
        this.analysisMetrics.averageAccuracy = (this.analysisMetrics.successfulPredictions / total) * 100;
        
        this.emit('predictionValidated', prediction);
        break;
      }
    }
  }
  
  /**
   * Generate comprehensive analytics report
   * @param {Object} options - Report options
   * @returns {Object} Analytics report
   */
  generateReport(options = {}) {
    const {
      includePredictions = true,
      includeTrends = true,
      includeBottlenecks = true,
      includeProcessProfiles = true,
      timeRange = null
    } = options;
    
    const report = {
      timestamp: new Date().toISOString(),
      summary: {
        totalDataPoints: this.historicalData.length,
        totalProcesses: this.processProfiles.size,
        analysisMetrics: { ...this.analysisMetrics }
      }
    };
    
    // Filter data by time range if specified
    let filteredData = this.historicalData;
    if (timeRange) {
      const startTime = new Date(timeRange.start).getTime();
      const endTime = new Date(timeRange.end).getTime();
      filteredData = this.historicalData.filter(dp => {
        const dpTime = new Date(dp.timestamp).getTime();
        return dpTime >= startTime && dpTime <= endTime;
      });
    }
    
    if (includeProcessProfiles) {
      report.processProfiles = this.generateProcessProfilesReport();
    }
    
    if (includeTrends) {
      report.trends = this.generateTrendsReport();
    }
    
    if (includeBottlenecks) {
      report.bottlenecks = this.generateBottlenecksReport();
    }
    
    if (includePredictions) {
      report.predictions = this.generatePredictionsReport();
    }
    
    // Statistical analysis
    report.statistics = this.generateStatisticalReport(filteredData);
    
    return report;
  }
  
  /**
   * Generate process profiles report
   * @private
   * @returns {Object} Process profiles report
   */
  generateProcessProfilesReport() {
    const profiles = {};
    
    for (const [processId, profile] of this.processProfiles) {
      profiles[processId] = {
        totalSlots: profile.totalSlots,
        completedSlots: profile.completedSlots,
        failedSlots: profile.failedSlots,
        successRate: profile.successRate,
        averageDuration: profile.averageDuration,
        performanceScore: profile.performanceScore,
        lastUpdated: profile.lastUpdated
      };
    }
    
    return profiles;
  }
  
  /**
   * Generate trends report
   * @private
   * @returns {Object} Trends report
   */
  generateTrendsReport() {
    const trends = {};
    
    for (const [processId, trend] of this.performanceTrends) {
      trends[processId] = {
        trend: trend.trend,
        slope: trend.slope,
        correlation: trend.correlation,
        dataPoints: trend.data.length,
        lastAnalyzed: trend.lastAnalyzed
      };
    }
    
    return trends;
  }
  
  /**
   * Generate bottlenecks report
   * @private
   * @returns {Object} Bottlenecks report
   */
  generateBottlenecksReport() {
    const bottlenecks = Array.from(this.bottlenecks.values())
      .sort((a, b) => new Date(b.detectedAt) - new Date(a.detectedAt))
      .slice(-20); // Last 20 bottlenecks
    
    return {
      totalBottlenecks: this.bottlenecks.size,
      recentBottlenecks: bottlenecks,
      bottleneckSummary: this.summarizeBottlenecks()
    };
  }
  
  /**
   * Summarize bottlenecks by type and severity
   * @private
   * @returns {Object} Bottleneck summary
   */
  summarizeBottlenecks() {
    const summary = {
      byType: {},
      bySeverity: {},
      byProcess: {}
    };
    
    for (const bottleneck of this.bottlenecks.values()) {
      // By type
      summary.byType[bottleneck.type] = (summary.byType[bottleneck.type] || 0) + 1;
      
      // By severity
      summary.bySeverity[bottleneck.severity] = (summary.bySeverity[bottleneck.severity] || 0) + 1;
      
      // By process
      summary.byProcess[bottleneck.processId] = (summary.byProcess[bottleneck.processId] || 0) + 1;
    }
    
    return summary;
  }
  
  /**
   * Generate predictions report
   * @private
   * @returns {Object} Predictions report
   */
  generatePredictionsReport() {
    const activePredictions = Array.from(this.predictions.values())
      .filter(p => !p.actualDuration)
      .slice(-10);
    
    const validatedPredictions = Array.from(this.predictions.values())
      .filter(p => p.actualDuration)
      .slice(-20);
    
    return {
      activePredictions,
      validatedPredictions,
      predictionAccuracy: this.analysisMetrics.averageAccuracy,
      totalPredictions: this.predictions.size
    };
  }
  
  /**
   * Generate statistical report
   * @private
   * @param {Array} data - Data to analyze
   * @returns {Object} Statistical report
   */
  generateStatisticalReport(data) {
    if (data.length === 0) {
      return { message: 'No data available for statistical analysis' };
    }
    
    const durations = data.filter(dp => dp.status === 'success').map(dp => dp.duration);
    
    if (durations.length === 0) {
      return { message: 'No successful completions available for analysis' };
    }
    
    // Basic statistics
    const sorted = durations.sort((a, b) => a - b);
    const n = sorted.length;
    const mean = sorted.reduce((sum, val) => sum + val, 0) / n;
    const median = n % 2 === 0 ? (sorted[n/2 - 1] + sorted[n/2]) / 2 : sorted[Math.floor(n/2)];
    
    // Variance and standard deviation
    const variance = sorted.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / n;
    const stdDev = Math.sqrt(variance);
    
    // Confidence intervals
    const confidenceInterval = this.calculateConfidenceInterval(sorted, this.confidenceLevel);
    
    // Percentiles
    const percentiles = {
      p50: median,
      p75: this.percentile(sorted, 0.75),
      p90: this.percentile(sorted, 0.90),
      p95: this.percentile(sorted, 0.95),
      p99: this.percentile(sorted, 0.99)
    };
    
    return {
      sampleSize: n,
      mean: Math.round(mean * 100) / 100,
      median,
      standardDeviation: Math.round(stdDev * 100) / 100,
      min: sorted[0],
      max: sorted[n - 1],
      confidenceInterval,
      percentiles,
      coefficientOfVariation: Math.round((stdDev / mean) * 1000) / 1000
    };
  }
  
  /**
   * Calculate confidence interval
   * @private
   * @param {Array} sortedData - Sorted data array
   * @param {number} confidence - Confidence level (0-1)
   * @returns {Object} Confidence interval
   */
  calculateConfidenceInterval(sortedData, confidence) {
    const n = sortedData.length;
    const alpha = 1 - confidence;
    const tValue = this.approximateTValue(alpha, n - 1);
    const mean = sortedData.reduce((sum, val) => sum + val, 0) / n;
    const stdDev = Math.sqrt(sortedData.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / n);
    const marginOfError = tValue * (stdDev / Math.sqrt(n));
    
    return {
      level: confidence,
      lower: Math.round((mean - marginOfError) * 100) / 100,
      upper: Math.round((mean + marginOfError) * 100) / 100,
      marginOfError: Math.round(marginOfError * 100) / 100
    };
  }
  
  /**
   * Approximate t-value for confidence interval calculation
   * @private
   * @param {number} alpha - Significance level
   * @param {number} df - Degrees of freedom
   * @returns {number} Approximate t-value
   */
  approximateTValue(alpha, df) {
    // Common t-values for 95% confidence
    const commonValues = {
      1: 12.706, 2: 4.303, 3: 3.182, 4: 2.776, 5: 2.571,
      10: 2.228, 20: 2.086, 30: 2.042, 40: 2.021, 50: 2.009,
      100: 1.984, 1000: 1.962
    };
    
    if (commonValues[df]) return commonValues[df];
    if (df > 1000) return 1.96; // Approximate normal distribution
    
    // Interpolate between known values
    const keys = Object.keys(commonValues).map(Number).sort((a, b) => a - b);
    for (let i = 0; i < keys.length - 1; i++) {
      if (df >= keys[i] && df <= keys[i + 1]) {
        const t1 = commonValues[keys[i]];
        const t2 = commonValues[keys[i + 1]];
        const ratio = (df - keys[i]) / (keys[i + 1] - keys[i]);
        return t1 + (t2 - t1) * ratio;
      }
    }
    
    return 2.0; // Default fallback
  }
  
  /**
   * Calculate percentile
   * @private
   * @param {Array} sortedData - Sorted data array
   * @param {number} p - Percentile (0-1)
   * @returns {number} Percentile value
   */
  percentile(sortedData, p) {
    if (sortedData.length === 0) return 0;
    
    const index = (sortedData.length - 1) * p;
    const lower = Math.floor(index);
    const upper = Math.ceil(index);
    
    if (lower === upper) {
      return sortedData[lower];
    }
    
    const weight = index - lower;
    return sortedData[lower] * (1 - weight) + sortedData[upper] * weight;
  }
  
  /**
   * Compare performance between different time periods or processes
   * @param {Object} options - Comparison options
   * @returns {Object} Comparison results
   */
  comparePerformance(options = {}) {
    const {
      processIds = null,
      timeRanges = null,
      metrics = ['duration', 'successRate', 'throughput']
    } = options;
    
    const comparison = {
      timestamp: new Date().toISOString(),
      comparisonType: processIds ? 'process' : 'time',
      results: {}
    };
    
    if (processIds && processIds.length >= 2) {
      comparison.results = this.compareProcesses(processIds, metrics);
    } else if (timeRanges && timeRanges.length >= 2) {
      comparison.results = this.compareTimeRanges(timeRanges, metrics);
    } else {
      return {
        error: 'Insufficient comparison parameters',
        required: 'At least 2 processIds or timeRanges must be provided'
      };
    }
    
    return comparison;
  }
  
  /**
   * Compare processes
   * @private
   * @param {Array} processIds - Process IDs to compare
   * @param {Array} metrics - Metrics to compare
   * @returns {Object} Process comparison results
   */
  compareProcesses(processIds, metrics) {
    const results = {};
    
    for (const processId of processIds) {
      const profile = this.processProfiles.get(processId);
      if (!profile) continue;
      
      results[processId] = {};
      
      if (metrics.includes('duration')) {
        results[processId].duration = {
          average: profile.averageDuration,
          history: profile.durationHistory.slice(-10)
        };
      }
      
      if (metrics.includes('successRate')) {
        results[processId].successRate = profile.successRate;
      }
      
      if (metrics.includes('throughput')) {
        results[processId].throughput = profile.completedSlots > 0 ? 
          (profile.completedSlots / (profile.totalSlots / profile.completedSlots)) : 0;
      }
    }
    
    // Add comparison insights
    results.insights = this.generateProcessInsights(results);
    
    return results;
  }
  
  /**
   * Compare time ranges
   * @private
   * @param {Array} timeRanges - Time ranges to compare
   * @param {Array} metrics - Metrics to compare
   * @returns {Object} Time range comparison results
   */
  compareTimeRanges(timeRanges, metrics) {
    const results = {};
    
    for (let i = 0; i < timeRanges.length; i++) {
      const timeRange = timeRanges[i];
      const rangeKey = `range_${i + 1}`;
      
      const filteredData = this.historicalData.filter(dp => {
        const dpTime = new Date(dp.timestamp).getTime();
        const startTime = new Date(timeRange.start).getTime();
        const endTime = new Date(timeRange.end).getTime();
        return dpTime >= startTime && dpTime <= endTime;
      });
      
      if (filteredData.length === 0) continue;
      
      results[rangeKey] = {};
      
      if (metrics.includes('duration')) {
        const successfulData = filteredData.filter(dp => dp.status === 'success');
        const durations = successfulData.map(dp => dp.duration);
        
        if (durations.length > 0) {
          results[rangeKey].duration = {
            mean: durations.reduce((sum, val) => sum + val, 0) / durations.length,
            median: this.percentile(durations.sort((a, b) => a - b), 0.5),
            sampleSize: durations.length
          };
        }
      }
      
      if (metrics.includes('successRate')) {
        const total = filteredData.length;
        const successful = filteredData.filter(dp => dp.status === 'success').length;
        results[rangeKey].successRate = total > 0 ? (successful / total) * 100 : 0;
      }
      
      if (metrics.includes('throughput')) {
        const successful = filteredData.filter(dp => dp.status === 'success').length;
        const timeSpan = new Date(timeRange.end) - new Date(timeRange.start);
        results[rangeKey].throughput = timeSpan > 0 ? (successful / (timeSpan / 3600000)) : 0; // per hour
      }
    }
    
    return results;
  }
  
  /**
   * Generate process insights
   * @private
   * @param {Object} comparisonResults - Process comparison results
   * @returns {Array} Insights array
   */
  generateProcessInsights(comparisonResults) {
    const insights = [];
    const processes = Object.keys(comparisonResults).filter(key => !key.includes('insights'));
    
    if (processes.length < 2) return insights;
    
    // Find fastest and slowest processes
    let fastestProcess = null;
    let slowestProcess = null;
    let fastestDuration = Infinity;
    let slowestDuration = 0;
    
    for (const processId of processes) {
      const duration = comparisonResults[processId].duration?.average;
      if (duration && duration < fastestDuration) {
        fastestDuration = duration;
        fastestProcess = processId;
      }
      if (duration && duration > slowestDuration) {
        slowestDuration = duration;
        slowestProcess = processId;
      }
    }
    
    if (fastestProcess && slowestProcess && fastestProcess !== slowestProcess) {
      const improvement = ((slowestDuration - fastestDuration) / slowestDuration * 100).toFixed(1);
      insights.push(`${slowestProcess} is ${improvement}% slower than ${fastestProcess}`);
    }
    
    // Find best and worst success rates
    let bestSuccessRate = 0;
    let worstSuccessRate = 100;
    let bestProcess = null;
    let worstProcess = null;
    
    for (const processId of processes) {
      const successRate = comparisonResults[processId].successRate;
      if (successRate > bestSuccessRate) {
        bestSuccessRate = successRate;
        bestProcess = processId;
      }
      if (successRate < worstSuccessRate) {
        worstSuccessRate = successRate;
        worstProcess = processId;
      }
    }
    
    if (bestProcess && worstProcess && bestProcess !== worstProcess) {
      insights.push(`${bestProcess} has ${(bestSuccessRate - worstSuccessRate).toFixed(1)}% higher success rate than ${worstProcess}`);
    }
    
    return insights;
  }
  
  /**
   * Export analytics data
   * @param {string} format - Export format (json, csv)
   * @param {Object} options - Export options
   * @returns {string} Exported data
   */
  exportData(format = 'json', options = {}) {
    const {
      includeHistorical = true,
      includeProfiles = true,
      includePredictions = true,
      includeBottlenecks = true
    } = options;
    
    const exportData = {
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      summary: {
        totalDataPoints: this.historicalData.length,
        totalProcesses: this.processProfiles.size,
        analysisMetrics: { ...this.analysisMetrics }
      }
    };
    
    if (includeHistorical) {
      exportData.historicalData = this.historicalData;
    }
    
    if (includeProfiles) {
      exportData.processProfiles = Object.fromEntries(this.processProfiles);
    }
    
    if (includePredictions) {
      exportData.predictions = Array.from(this.predictions.values()).slice(-100);
    }
    
    if (includeBottlenecks) {
      exportData.bottlenecks = Array.from(this.bottlenecks.values()).slice(-100);
    }
    
    if (format === 'json') {
      return JSON.stringify(exportData, null, 2);
    } else if (format === 'csv') {
      return this.convertToCSV(exportData);
    } else {
      throw new Error(`Unsupported export format: ${format}`);
    }
  }
  
  /**
   * Convert data to CSV format
   * @private
   * @param {Object} data - Data to convert
   * @returns {string} CSV formatted data
   */
  convertToCSV(data) {
    if (!data.historicalData || data.historicalData.length === 0) {
      return 'No historical data available';
    }
    
    const headers = ['timestamp', 'processId', 'slot', 'duration', 'status', 'environment'];
    const rows = data.historicalData.map(dp => [
      dp.timestamp,
      dp.processId,
      dp.slot,
      dp.duration,
      dp.status,
      dp.environment
    ]);
    
    return [headers, ...rows].map(row => row.join(',')).join('\n');
  }
  
  /**
   * Reset analytics data
   * @param {Object} options - Reset options
   */
  reset(options = {}) {
    const {
      keepHistorical = false,
      keepProfiles = false,
      keepPredictions = false
    } = options;
    
    if (!keepHistorical) {
      this.historicalData = [];
    }
    
    if (!keepProfiles) {
      this.processProfiles.clear();
    }
    
    if (!keepPredictions) {
      this.predictions.clear();
    }
    
    this.bottlenecks.clear();
    this.performanceTrends.clear();
    
    // Reset metrics
    this.analysisMetrics = {
      totalAnalyses: 0,
      successfulPredictions: 0,
      failedPredictions: 0,
      averageAccuracy: 0,
      lastAnalysis: null
    };
    
    this.logger.info('Analytics engine reset', { options });
  }
  
  /**
   * Get analytics engine status
   * @returns {Object} Status information
   */
  getStatus() {
    return {
      timestamp: new Date().toISOString(),
      dataPoints: this.historicalData.length,
      processes: this.processProfiles.size,
      predictions: this.predictions.size,
      bottlenecks: this.bottlenecks.size,
      metrics: { ...this.analysisMetrics },
      dataDir: this.dataDir,
      isReady: this.historicalData.length > 0
    };
  }
  
  /**
   * Close analytics engine and cleanup resources
   */
  close() {
    this.saveHistoricalData();
    this.removeAllListeners();
    this.logger.debug('Analytics engine closed');
  }
}

module.exports = { AnalyticsEngine };