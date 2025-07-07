#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const COVERAGE_DIR = path.join(__dirname, '..', 'coverage-reports');
const LATEST_DIR = path.join(COVERAGE_DIR, 'latest');
const HISTORY_DIR = path.join(COVERAGE_DIR, 'history');
const ASSETS_DIR = path.join(COVERAGE_DIR, 'assets');
const MAX_HISTORY_RUNS = 30;

function ensureDirectories() {
    [COVERAGE_DIR, LATEST_DIR, HISTORY_DIR, ASSETS_DIR].forEach(dir => {
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
    });
}

function runCoverage() {
    console.log('🔍 Running tests with coverage...\n');
    
    try {
        // Run Jest with coverage
        execSync('COVERAGE=true npm run test', {
            stdio: 'inherit',
            cwd: path.join(__dirname, '..')
        });
    } catch (error) {
        console.error('❌ Tests failed, but continuing with coverage report generation...\n');
    }
}

function archiveCurrentReport() {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const archivePath = path.join(HISTORY_DIR, timestamp);
    
    if (fs.existsSync(LATEST_DIR)) {
        console.log(`📁 Archiving previous report to: ${timestamp}`);
        
        // Create archive directory
        fs.mkdirSync(archivePath, { recursive: true });
        
        // Copy latest report to history
        copyDirectory(LATEST_DIR, archivePath);
        
        // Clean up old history entries
        cleanupHistory();
    }
}

function copyDirectory(source, destination) {
    if (!fs.existsSync(source)) return;
    
    fs.mkdirSync(destination, { recursive: true });
    
    const files = fs.readdirSync(source);
    files.forEach(file => {
        const sourcePath = path.join(source, file);
        const destPath = path.join(destination, file);
        
        if (fs.statSync(sourcePath).isDirectory()) {
            copyDirectory(sourcePath, destPath);
        } else {
            fs.copyFileSync(sourcePath, destPath);
        }
    });
}

function cleanupHistory() {
    const historyEntries = fs.readdirSync(HISTORY_DIR)
        .filter(entry => fs.statSync(path.join(HISTORY_DIR, entry)).isDirectory())
        .sort()
        .reverse();
    
    if (historyEntries.length > MAX_HISTORY_RUNS) {
        const toDelete = historyEntries.slice(MAX_HISTORY_RUNS);
        toDelete.forEach(entry => {
            const entryPath = path.join(HISTORY_DIR, entry);
            fs.rmSync(entryPath, { recursive: true, force: true });
            console.log(`🗑️  Removed old history: ${entry}`);
        });
    }
}

function generateCoverageReport() {
    console.log('\n📊 Generating coverage report...\n');
    
    // Clean latest directory
    if (fs.existsSync(LATEST_DIR)) {
        fs.rmSync(LATEST_DIR, { recursive: true, force: true });
    }
    fs.mkdirSync(LATEST_DIR, { recursive: true });
    
    // Move Jest coverage to latest
    const jestCoverageDir = path.join(__dirname, '..', 'coverage-reports', 'jest-coverage');
    if (fs.existsSync(jestCoverageDir)) {
        copyDirectory(jestCoverageDir, LATEST_DIR);
    }
}

function generateSummaryDashboard() {
    console.log('📈 Generating summary dashboard...\n');
    
    const summaryPath = path.join(LATEST_DIR, 'coverage-summary.json');
    if (!fs.existsSync(summaryPath)) {
        console.log('⚠️  No coverage summary found, skipping dashboard generation.');
        return;
    }
    
    const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
    const dashboardHtml = generateDashboardHTML(summary);
    
    fs.writeFileSync(path.join(COVERAGE_DIR, 'dashboard.html'), dashboardHtml);
}

function generateDashboardHTML(summary) {
    const total = summary.total || {};
    const timestamp = new Date().toLocaleString();
    
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Coverage Dashboard - Math Project Server</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
            background: #f5f7fa;
            color: #333;
            line-height: 1.6;
        }
        .container {
            max-width: 1200px;
            margin: 0 auto;
            padding: 20px;
        }
        .header {
            background: #fff;
            padding: 30px;
            border-radius: 10px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            margin-bottom: 30px;
        }
        h1 { color: #2c3e50; margin-bottom: 10px; }
        .timestamp { color: #7f8c8d; font-size: 14px; }
        .metrics {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
            gap: 20px;
            margin-bottom: 30px;
        }
        .metric {
            background: #fff;
            padding: 30px;
            border-radius: 10px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            text-align: center;
        }
        .metric-title {
            font-size: 14px;
            color: #7f8c8d;
            text-transform: uppercase;
            margin-bottom: 10px;
        }
        .metric-value {
            font-size: 48px;
            font-weight: bold;
            margin-bottom: 10px;
        }
        .metric-bar {
            height: 8px;
            background: #ecf0f1;
            border-radius: 4px;
            overflow: hidden;
            margin-top: 10px;
        }
        .metric-bar-fill {
            height: 100%;
            transition: width 0.3s ease;
        }
        .excellent { color: #27ae60; }
        .excellent .metric-bar-fill { background: #27ae60; }
        .good { color: #f39c12; }
        .good .metric-bar-fill { background: #f39c12; }
        .poor { color: #e74c3c; }
        .poor .metric-bar-fill { background: #e74c3c; }
        .actions {
            display: flex;
            gap: 15px;
            flex-wrap: wrap;
        }
        .btn {
            display: inline-block;
            padding: 12px 24px;
            background: #3498db;
            color: white;
            text-decoration: none;
            border-radius: 5px;
            font-weight: 500;
            transition: background 0.3s ease;
        }
        .btn:hover { background: #2980b9; }
        .btn-secondary {
            background: #95a5a6;
        }
        .btn-secondary:hover { background: #7f8c8d; }
        .history {
            background: #fff;
            padding: 30px;
            border-radius: 10px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        .history-list {
            list-style: none;
            margin-top: 20px;
        }
        .history-item {
            padding: 10px;
            border-bottom: 1px solid #ecf0f1;
        }
        .history-item:last-child { border-bottom: none; }
        .history-link {
            color: #3498db;
            text-decoration: none;
        }
        .history-link:hover { text-decoration: underline; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>📊 Coverage Dashboard</h1>
            <div class="timestamp">Generated: ${timestamp}</div>
        </div>
        
        <div class="metrics">
            ${generateMetricHTML('Lines', total.lines)}
            ${generateMetricHTML('Statements', total.statements)}
            ${generateMetricHTML('Functions', total.functions)}
            ${generateMetricHTML('Branches', total.branches)}
        </div>
        
        <div class="actions">
            <a href="latest/html/index.html" class="btn">📈 View Detailed Report</a>
            <a href="latest/lcov-report/index.html" class="btn">🔍 Browse LCOV Report</a>
            <a href="latest/coverage-summary.json" class="btn btn-secondary">💾 Download JSON</a>
        </div>
        
        <div class="history">
            <h2>📅 Recent Coverage Runs</h2>
            <ul class="history-list" id="history-list">
                <li class="history-item">Loading history...</li>
            </ul>
        </div>
    </div>
    
    <script>
        // Load history
        fetch('/coverage-reports/history/')
            .then(response => response.text())
            .then(html => {
                const parser = new DOMParser();
                const doc = parser.parseFromString(html, 'text/html');
                const links = Array.from(doc.querySelectorAll('a'))
                    .filter(a => a.href.match(/\\d{4}-\\d{2}-\\d{2}/))
                    .slice(0, 10);
                
                const historyList = document.getElementById('history-list');
                if (links.length > 0) {
                    historyList.innerHTML = links.map(link => {
                        const timestamp = link.textContent.trim();
                        return \`<li class="history-item">
                            <a href="history/\${timestamp}/html/index.html" class="history-link">
                                \${timestamp.replace(/T/, ' ').replace(/Z/, '')}
                            </a>
                        </li>\`;
                    }).join('');
                } else {
                    historyList.innerHTML = '<li class="history-item">No history available yet.</li>';
                }
            })
            .catch(() => {
                document.getElementById('history-list').innerHTML = 
                    '<li class="history-item">History not available.</li>';
            });
    </script>
</body>
</html>`;
}

function generateMetricHTML(name, metric) {
    if (!metric) return '';
    
    const percentage = metric.pct || 0;
    const covered = metric.covered || 0;
    const total = metric.total || 0;
    
    let colorClass = 'poor';
    if (percentage >= 80) colorClass = 'excellent';
    else if (percentage >= 50) colorClass = 'good';
    
    return `
        <div class="metric ${colorClass}">
            <div class="metric-title">${name}</div>
            <div class="metric-value">${percentage.toFixed(1)}%</div>
            <div>${covered} / ${total}</div>
            <div class="metric-bar">
                <div class="metric-bar-fill" style="width: ${percentage}%"></div>
            </div>
        </div>
    `;
}

function printSummary() {
    const summaryPath = path.join(LATEST_DIR, 'coverage-summary.json');
    if (!fs.existsSync(summaryPath)) {
        console.log('⚠️  No coverage summary found.');
        return;
    }
    
    const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
    const total = summary.total || {};
    
    console.log('\n📊 Coverage Summary:');
    console.log('═══════════════════════════════════════════');
    
    ['lines', 'statements', 'functions', 'branches'].forEach(metric => {
        const data = total[metric];
        if (data) {
            const percentage = data.pct || 0;
            const icon = percentage >= 80 ? '✅' : percentage >= 50 ? '⚠️ ' : '❌';
            console.log(`${icon} ${metric.padEnd(12)}: ${percentage.toFixed(2)}% (${data.covered}/${data.total})`);
        }
    });
    
    console.log('═══════════════════════════════════════════\n');
    console.log('📁 Reports saved to: coverage-reports/');
    console.log('🌐 Dashboard: coverage-reports/dashboard.html');
    console.log('📈 Detailed report: coverage-reports/latest/html/index.html');
    console.log('\n✨ Run `npm run test:coverage:open` to view in browser');
}

// Main execution
async function main() {
    console.log('🚀 Math Project Server - Coverage Report Generator\n');
    
    try {
        ensureDirectories();
        archiveCurrentReport();
        runCoverage();
        generateCoverageReport();
        generateSummaryDashboard();
        printSummary();
    } catch (error) {
        console.error('❌ Error generating coverage report:', error.message);
        process.exit(1);
    }
}

// Run if called directly
if (require.main === module) {
    main();
}

module.exports = { main };