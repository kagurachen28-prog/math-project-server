#!/usr/bin/env node

/**
 * This script clears the IP blacklist completely.
 * Run this if you find legitimate users are getting blocked.
 */

const fs = require('fs');
const path = require('path');

// Path to the blacklist file
const blacklistPath = path.join(__dirname, '../data/ip_blacklist.json');

// Check if blacklist file exists
if (fs.existsSync(blacklistPath)) {
  console.log('Blacklist file found. Clearing all entries...');
  
  // Write an empty object to the file
  fs.writeFileSync(blacklistPath, JSON.stringify({}, null, 2), 'utf8');
  
  console.log('Blacklist successfully cleared!');
} else {
  console.log('No blacklist file found. Creating empty blacklist...');
  
  // Create data directory if it doesn't exist
  const dataDir = path.join(__dirname, '../data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  
  // Create an empty blacklist file
  fs.writeFileSync(blacklistPath, JSON.stringify({}, null, 2), 'utf8');
  
  console.log('Empty blacklist file created.');
}

console.log('All IP restrictions have been removed.');
console.log('Users should now be able to access the system normally.'); 