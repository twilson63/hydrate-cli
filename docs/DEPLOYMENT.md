# Deployment Guide

This guide covers various deployment strategies for the hydrate-tokens CLI tool across different environments and platforms.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Local Development](#local-development)
- [Production Deployment](#production-deployment)
- [Docker Deployment](#docker-deployment)
- [Kubernetes Deployment](#kubernetes-deployment)
- [CI/CD Integration](#cicd-integration)
- [Monitoring and Logging](#monitoring-and-logging)
- [Security Considerations](#security-considerations)
- [Performance Optimization](#performance-optimization)
- [Troubleshooting](#troubleshooting)

## Prerequisites

### System Requirements

- **Node.js**: Version 14.0.0 or higher
- **Memory**: Minimum 512MB RAM (1GB recommended for large process lists)
- **Storage**: 100MB for application files
- **Network**: Stable internet connection with access to AO network

### Dependencies

```bash
# Install production dependencies only
npm ci --only=production

# Verify installation
node src/cli.js --help
```

## Local Development

### Quick Setup

```bash
# Clone repository
git clone <repository-url>
cd hydrate-tokens-cli

# Install dependencies
npm install

# Run tests
npm test

# Test CLI
node src/cli.js --processes "test-process" --url "http://localhost:8734"
```

### Development Configuration

Create a `config/development.json` file:

```json
{
  "nodeUrl": "http://localhost:8734",
  "processes": ["dev-process-1", "dev-process-2"],
  "output": {
    "format": "simple",
    "logLevel": "debug",
    "showProgress": true,
    "colors": true
  },
  "waiting": {
    "interval": 1000,
    "adaptive": true
  }
}
```

## Production Deployment

### Environment Setup

1. **Create production user** (Linux):
```bash
sudo useradd -r -s /bin/false hydrator
sudo mkdir -p /opt/hydrate-tokens
sudo chown hydrator:hydrator /opt/hydrate-tokens
```

2. **Install application**:
```bash
# Copy application files
sudo cp -r * /opt/hydrate-tokens/
sudo chown -R hydrator:hydrator /opt/hydrate-tokens

# Install dependencies
sudo -u hydrator bash -c "cd /opt/hydrate-tokens && npm ci --only=production"
```

3. **Create production configuration** (`/opt/hydrate-tokens/config/production.json`):
```json
{
  "nodeUrl": "https://ao-mainnet.com",
  "processes": [],
  "output": {
    "format": "json",
    "logLevel": "info",
    "showProgress": false,
    "colors": false
  },
  "waiting": {
    "interval": 5000,
    "adaptive": true,
    "maxInterval": 30000
  },
  "retry": {
    "maxAttempts": 5,
    "backoff": 2000
  },
  "environment": "production"
}
```

### Systemd Service

Create `/etc/systemd/system/hydrate-tokens.service`:

```ini
[Unit]
Description=Hydrate Tokens CLI Service
After=network.target

[Service]
Type=oneshot
User=hydrator
Group=hydrator
WorkingDirectory=/opt/hydrate-tokens
Environment=NODE_ENV=production
Environment=HB_LOG_LEVEL=info
Environment=HB_FORMAT=json
ExecStart=/usr/bin/node src/cli.js --config config/production.json
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
```

Enable and start service:
```bash
sudo systemctl daemon-reload
sudo systemctl enable hydrate-tokens
sudo systemctl start hydrate-tokens
```

### Cron Job Setup

For scheduled execution, create `/etc/cron.d/hydrate-tokens`:

```bash
# Run every hour
0 * * * * hydrator cd /opt/hydrate-tokens && /usr/bin/node src/cli.js --config config/production.json --processes "$HB_PROCESSES" >> /var/log/hydrate-tokens.log 2>&1
```

## Docker Deployment

### Basic Dockerfile

```dockerfile
FROM node:16-alpine

# Create app directory
WORKDIR /usr/src/app

# Create non-root user
RUN addgroup -g 1001 -S hydrator && \
    adduser -S hydrator -u 1001

# Copy package files
COPY package*.json ./

# Install production dependencies
RUN npm ci --only=production && npm cache clean --force

# Copy application code
COPY . .

# Change ownership
RUN chown -R hydrator:hydrator /usr/src/app

# Switch to non-root user
USER hydrator

# Expose health check endpoint (if implemented)
EXPOSE 8080

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "console.log('Health check passed')" || exit 1

# Default command
CMD ["node", "src/cli.js"]
```

### Docker Compose

Create `docker-compose.yml`:

```yaml
version: '3.8'

services:
  hydrate-tokens:
    build: .
    environment:
      - NODE_ENV=production
      - HB_URL=https://ao-mainnet.com
      - HB_PROCESSES=${HB_PROCESSES}
      - HB_LOG_LEVEL=info
      - HB_FORMAT=json
    volumes:
      - ./logs:/usr/src/app/logs
      - ./config:/usr/src/app/config:ro
    restart: unless-stopped
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"
```

### Docker Run

```bash
# Build image
docker build -t hydrate-tokens:latest .

# Run container
docker run -d \
  --name hydrate-tokens \
  -e NODE_ENV=production \
  -e HB_URL=https://ao-mainnet.com \
  -e HB_PROCESSES="process1,process2" \
  -e HB_LOG_LEVEL=info \
  -v $(pwd)/config:/usr/src/app/config:ro \
  -v $(pwd)/logs:/usr/src/app/logs \
  hydrate-tokens:latest
```

## Kubernetes Deployment

### Deployment Manifest

Create `k8s-deployment.yaml`:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: hydrate-tokens
  labels:
    app: hydrate-tokens
spec:
  replicas: 1
  selector:
    matchLabels:
      app: hydrate-tokens
  template:
    metadata:
      labels:
        app: hydrate-tokens
    spec:
      securityContext:
        runAsNonRoot: true
        runAsUser: 1001
        fsGroup: 1001
      containers:
      - name: hydrate-tokens
        image: hydrate-tokens:latest
        imagePullPolicy: Always
        env:
        - name: NODE_ENV
          value: "production"
        - name: HB_URL
          valueFrom:
            secretKeyRef:
              name: hydrate-tokens-secrets
              key: node-url
        - name: HB_PROCESSES
          valueFrom:
            configMapKeyRef:
              name: hydrate-tokens-config
              key: processes
        - name: HB_LOG_LEVEL
          value: "info"
        - name: HB_FORMAT
          value: "json"
        resources:
          requests:
            memory: "256Mi"
            cpu: "250m"
          limits:
            memory: "512Mi"
            cpu: "500m"
        volumeMounts:
        - name: config
          mountPath: /usr/src/app/config
          readOnly: true
        - name: logs
          mountPath: /usr/src/app/logs
        livenessProbe:
          exec:
            command:
            - node
            - -e
            - "console.log('alive')"
          initialDelaySeconds: 30
          periodSeconds: 60
      volumes:
      - name: config
        configMap:
          name: hydrate-tokens-config
      - name: logs
        emptyDir: {}
      restartPolicy: Always
---
apiVersion: v1
kind: ConfigMap
metadata:
  name: hydrate-tokens-config
data:
  production.json: |
    {
      "nodeUrl": "https://ao-mainnet.com",
      "processes": [],
      "output": {
        "format": "json",
        "logLevel": "info"
      },
      "waiting": {
        "interval": 5000,
        "adaptive": true
      },
      "retry": {
        "maxAttempts": 5,
        "backoff": 2000
      },
      "environment": "production"
    }
  processes: "process1,process2,process3"
---
apiVersion: v1
kind: Secret
metadata:
  name: hydrate-tokens-secrets
type: Opaque
data:
  node-url: aHR0cHM6Ly9hby1tYWlubmV0LmNvbQ==  # base64 encoded
```

### CronJob for Scheduled Execution

Create `k8s-cronjob.yaml`:

```yaml
apiVersion: batch/v1
kind: CronJob
metadata:
  name: hydrate-tokens-cron
spec:
  schedule: "0 */6 * * *"  # Every 6 hours
  jobTemplate:
    spec:
      template:
        spec:
          securityContext:
            runAsNonRoot: true
            runAsUser: 1001
          containers:
          - name: hydrate-tokens
            image: hydrate-tokens:latest
            env:
            - name: NODE_ENV
              value: "production"
            - name: HB_URL
              valueFrom:
                secretKeyRef:
                  name: hydrate-tokens-secrets
                  key: node-url
            - name: HB_PROCESSES
              valueFrom:
                configMapKeyRef:
                  name: hydrate-tokens-config
                  key: processes
            resources:
              requests:
                memory: "256Mi"
                cpu: "250m"
              limits:
                memory: "512Mi"
                cpu: "500m"
            volumeMounts:
            - name: config
              mountPath: /usr/src/app/config
              readOnly: true
            - name: logs
              mountPath: /usr/src/app/logs
          volumes:
          - name: config
            configMap:
              name: hydrate-tokens-config
          - name: logs
            emptyDir: {}
          restartPolicy: OnFailure
```

## CI/CD Integration

### GitHub Actions

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy Hydrate Tokens

on:
  push:
    branches: [main]
  schedule:
    - cron: '0 */6 * * *'  # Every 6 hours

jobs:
  deploy:
    runs-on: ubuntu-latest
    
    steps:
    - uses: actions/checkout@v3
    
    - name: Setup Node.js
      uses: actions/setup-node@v3
      with:
        node-version: '16'
        cache: 'npm'
    
    - name: Install dependencies
      run: npm ci --only=production
    
    - name: Run tests
      run: npm test
    
    - name: Hydrate tokens
      env:
        HB_URL: ${{ secrets.NODE_URL }}
        HB_PROCESSES: ${{ secrets.PROCESS_LIST }}
        HB_LOG_LEVEL: info
        HB_FORMAT: json
      run: |
        node src/cli.js --config config/production.json >> hydration-results.json
    
    - name: Upload results
      uses: actions/upload-artifact@v3
      with:
        name: hydration-results
        path: hydration-results.json
    
    - name: Notify on failure
      if: failure()
      uses: actions/github-script@v6
      with:
        script: |
          github.rest.issues.createComment({
            issue_number: context.issue.number,
            owner: context.repo.owner,
            repo: context.repo.repo,
            body: '❌ Hydration failed. Check the logs for details.'
          });
```

### Jenkins Pipeline

Create `Jenkinsfile`:

```groovy
pipeline {
    agent any
    
    environment {
        NODE_URL = credentials('node-url')
        PROCESS_LIST = credentials('process-list')
    }
    
    triggers {
        cron('H */6 * * *')  // Every 6 hours
    }
    
    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }
        
        stage('Install Dependencies') {
            steps {
                sh 'npm ci --only=production'
            }
        }
        
        stage('Run Tests') {
            steps {
                sh 'npm test'
            }
        }
        
        stage('Hydrate Tokens') {
            steps {
                sh '''
                    node src/cli.js \
                        --config config/production.json \
                        --url "${NODE_URL}" \
                        --processes "${PROCESS_LIST}" \
                        --format json \
                        --log-level info > hydration-results.json
                '''
            }
        }
        
        stage('Archive Results') {
            steps {
                archiveArtifacts artifacts: 'hydration-results.json', fingerprint: true
            }
        }
    }
    
    post {
        failure {
            emailext (
                subject: "❌ Hydration Failed: ${env.JOB_NAME} - ${env.BUILD_NUMBER}",
                body: "The hydration process failed. Check the logs for details.",
                to: "${env.CHANGE_AUTHOR_EMAIL}"
            )
        }
        
        success {
            emailext (
                subject: "✅ Hydration Successful: ${env.JOB_NAME} - ${env.BUILD_NUMBER}",
                body: "The hydration process completed successfully.",
                to: "${env.CHANGE_AUTHOR_EMAIL}"
            )
        }
    }
}
```

## Monitoring and Logging

### Log Aggregation

Configure centralized logging:

```javascript
// Add to your configuration
{
  "output": {
    "format": "json",
    "logLevel": "info"
  },
  "logging": {
    "aggregate": true,
    "endpoint": "https://logs.example.com",
    "apiKey": "${LOGS_API_KEY}"
  }
}
```

### Metrics Collection

Export metrics for monitoring systems:

```bash
# Prometheus metrics endpoint (if implemented)
curl http://localhost:8080/metrics

# Health check
curl http://localhost:8080/health
```

### Alerting

Set up alerts for:
- High error rates
- Long execution times
- Failed processes
- Resource exhaustion

## Security Considerations

### Environment Variables

Store sensitive data in environment variables:

```bash
# Never commit these to version control
export HB_URL="https://ao-mainnet.com"
export HB_PROCESSES="process1,process2,process3"
export API_KEY="your-secret-api-key"
```

### Network Security

- Use HTTPS for all external communications
- Implement proper SSL/TLS certificate validation
- Use VPN or private networks when possible
- Implement rate limiting and request throttling

### Access Control

- Run with minimal required privileges
- Use dedicated service accounts
- Implement proper authentication and authorization
- Regular security audits and updates

## Performance Optimization

### Resource Management

```javascript
// Optimize memory usage
{
  "performance": {
    "maxConcurrentProcesses": 5,
    "memoryLimit": "512MB",
    "timeout": 300000
  }
}
```

### Caching Strategy

- Cache frequently accessed data
- Implement intelligent retry mechanisms
- Use connection pooling where applicable
- Optimize polling intervals

### Scaling

- Horizontal scaling with multiple instances
- Load balancing across multiple nodes
- Database connection optimization
- Resource monitoring and auto-scaling

## Troubleshooting

### Common Issues

1. **High Memory Usage**
   - Reduce concurrent processes
   - Implement process cleanup
   - Monitor memory leaks

2. **Network Timeouts**
   - Increase timeout values
   - Implement exponential backoff
   - Check network connectivity

3. **Authentication Failures**
   - Verify API keys and credentials
   - Check token expiration
   - Review access permissions

### Debug Mode

Enable detailed logging:

```bash
export HB_LOG_LEVEL=debug
export HB_FORMAT=json
node src/cli.js --config config/production.json
```

### Performance Profiling

```bash
# CPU profiling
node --prof src/cli.js --config config/production.json

# Memory profiling
node --inspect src/cli.js --config config/production.json
```

### Health Checks

Implement health check endpoints:

```bash
# Basic health check
curl -f http://localhost:8080/health || exit 1

# Detailed status
curl http://localhost:8080/status
```

## Support and Maintenance

### Regular Maintenance

- Update dependencies regularly
- Monitor system performance
- Review and update configurations
- Backup critical data

### Documentation Updates

- Keep deployment documentation current
- Update configuration examples
- Document any custom modifications
- Maintain troubleshooting guides

### Community Support

- Monitor GitHub issues
- Participate in community discussions
- Contribute improvements back
- Share deployment experiences