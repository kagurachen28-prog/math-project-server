/**
 * Scheduled Validation Analysis
 * 
 * This script is intended to be run as a scheduled task (cron job)
 * to perform periodic analysis of validation errors and performance.
 */

const fs = require('fs');
const path = require('path');
const { ValidationAnalyzer } = require('./validationAnalyzer');

// Configuration
const config = {
  // Schedule settings
  schedules: {
    daily: { enabled: true, hour: 1, minute: 0 }, // 1:00 AM
    weekly: { enabled: true, day: 1, hour: 2, minute: 0 } // Monday at 2:00 AM
  },
  
  // Notification settings
  notifications: {
    enabled: process.env.NODE_ENV === 'production',
    errorThreshold: 100, // Send notification if more than 100 errors in 24 hours
    performanceThreshold: 200 // Send notification if any schema averages over 200ms
  },
  
  // Report settings
  report: {
    outputDir: path.join(__dirname, '../../../data/logs/validation/reports'),
    keepReports: 30, // Number of days to keep reports
    generateHtml: true
  }
};

/**
 * Run the validation analysis
 */
async function runScheduledAnalysis() {
  console.log(`Running scheduled validation analysis at ${new Date().toISOString()}`);
  
  const analyzer = new ValidationAnalyzer({
    outputDir: config.report.outputDir,
    performanceThreshold: config.notifications.performanceThreshold
  });
  
  try {
    const result = await analyzer.runAnalysis();
    
    if (result.success) {
      console.log(`Validation analysis completed successfully. Report saved to: ${result.reportPath}`);
      
      // Clean up old reports
      await cleanupOldReports();
      
      // Check if notifications should be sent
      if (config.notifications.enabled) {
        await checkNotificationTriggers(result.reportPath);
      }
    } else {
      console.error('Validation analysis failed:', result.error);
    }
  } catch (err) {
    console.error('Error in scheduled validation analysis:', err);
  } finally {
    analyzer.close();
  }
}

/**
 * Clean up old validation reports
 */
async function cleanupOldReports() {
  const reportsDir = config.report.outputDir;
  const retentionDays = config.report.keepReports;
  
  if (!fs.existsSync(reportsDir)) {
    return;
  }
  
  const files = fs.readdirSync(reportsDir);
  const now = new Date();
  let deletedCount = 0;
  
  for (const file of files) {
    const filePath = path.join(reportsDir, file);
    const stats = fs.statSync(filePath);
    const fileAge = Math.floor((now - stats.mtime) / (1000 * 60 * 60 * 24)); // Age in days
    
    if (fileAge > retentionDays) {
      fs.unlinkSync(filePath);
      deletedCount++;
    }
  }
  
  if (deletedCount > 0) {
    console.log(`Cleaned up ${deletedCount} old validation reports`);
  }
}

/**
 * Check if notification thresholds have been exceeded
 */
async function checkNotificationTriggers(reportPath) {
  try {
    // Read report data
    const reportData = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
    
    // Check error threshold
    const last24HoursErrors = reportData.errorSummary['24 hours'].total_errors || 0;
    if (last24HoursErrors > config.notifications.errorThreshold) {
      sendNotification({
        type: 'error_threshold',
        message: `High validation error rate: ${last24HoursErrors} errors in the last 24 hours`,
        details: {
          totalErrors: last24HoursErrors,
          topErrorSchemas: reportData.topErrorSchemas.slice(0, 3)
        }
      });
    }
    
    // Check performance threshold
    const slowSchemas = reportData.slowestSchemas.filter(schema => 
      schema.avg_duration > config.notifications.performanceThreshold
    );
    
    if (slowSchemas.length > 0) {
      sendNotification({
        type: 'performance_threshold',
        message: `Slow validation performance detected in ${slowSchemas.length} schemas`,
        details: {
          slowSchemas: slowSchemas.map(s => ({
            schema: s.schema_name,
            operation: s.operation,
            avgDuration: Math.round(s.avg_duration)
          }))
        }
      });
    }
  } catch (err) {
    console.error('Error checking notification triggers:', err);
  }
}

/**
 * Send a notification about validation issues
 * In a production environment, this would integrate with your
 * notification system (email, Slack, etc.)
 */
function sendNotification(notification) {
  // Log the notification
  console.log('NOTIFICATION:', notification.message);
  console.log('Details:', JSON.stringify(notification.details, null, 2));
  
  // In a production environment, this would:
  // 1. Send an email to administrators
  // 2. Post to a Slack channel
  // 3. Create a ticket in your issue tracking system
  // 4. Trigger an alert in your monitoring dashboard
  
  // Example email code (commented out)
  /*
  const nodemailer = require('nodemailer');
  const transporter = nodemailer.createTransport({
    // Configure your email service
  });
  
  transporter.sendMail({
    from: 'validation-monitor@example.com',
    to: 'admin@example.com',
    subject: `Validation Alert: ${notification.message}`,
    text: JSON.stringify(notification.details, null, 2),
    html: generateNotificationHtml(notification)
  });
  */
  
  // Log to alerts file
  const alertsLog = path.join(config.report.outputDir, 'validation_alerts.log');
  fs.appendFileSync(
    alertsLog, 
    `${new Date().toISOString()} - ${notification.type}: ${notification.message}\n`
  );
}

/**
 * Check if it's time to run a scheduled analysis
 */
function shouldRunNow() {
  const now = new Date();
  
  // Check daily schedule
  if (config.schedules.daily.enabled) {
    const daily = config.schedules.daily;
    if (now.getHours() === daily.hour && now.getMinutes() === daily.minute) {
      return 'daily';
    }
  }
  
  // Check weekly schedule
  if (config.schedules.weekly.enabled) {
    const weekly = config.schedules.weekly;
    if (
      now.getDay() === weekly.day &&
      now.getHours() === weekly.hour && 
      now.getMinutes() === weekly.minute
    ) {
      return 'weekly';
    }
  }
  
  return false;
}

/**
 * Main scheduler function
 * When run directly, performs a one-time analysis
 * When imported as a module, this function can be called periodically
 */
async function main() {
  // If run directly, perform analysis right away
  if (require.main === module) {
    await runScheduledAnalysis();
    return;
  }
  
  // Otherwise, check schedule
  const schedule = shouldRunNow();
  if (schedule) {
    console.log(`Running ${schedule} scheduled validation analysis`);
    await runScheduledAnalysis();
  }
}

// If this script is run directly, perform analysis
if (require.main === module) {
  main().catch(err => {
    console.error('Error running scheduled analysis:', err);
    process.exit(1);
  });
}

module.exports = {
  runScheduledAnalysis,
  scheduleAnalysis: main
};