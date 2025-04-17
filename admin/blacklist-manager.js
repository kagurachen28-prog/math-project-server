#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const readline = require('readline');

// Path to the blacklist file
const blacklistPath = path.join(__dirname, '../data/ip_blacklist.json');

// Ensure data directory exists
const dataDir = path.join(__dirname, '../data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// Initialize blacklist from file or create a new one
let blacklistedIPs = {};
try {
  if (fs.existsSync(blacklistPath)) {
    const fileData = fs.readFileSync(blacklistPath, 'utf8');
    blacklistedIPs = JSON.parse(fileData);
    console.log(`Loaded ${Object.keys(blacklistedIPs).length} blacklisted IPs`);
  } else {
    // Create empty blacklist file
    fs.writeFileSync(blacklistPath, JSON.stringify({}), 'utf8');
    console.log('Created new IP blacklist file');
    blacklistedIPs = {};
  }
} catch (error) {
  console.error('Error loading IP blacklist:', error);
  blacklistedIPs = {};
}

// Create command line interface
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// Save the blacklist to disk
const saveBlacklist = () => {
  try {
    fs.writeFileSync(blacklistPath, JSON.stringify(blacklistedIPs, null, 2), 'utf8');
    console.log('Blacklist saved successfully');
    return true;
  } catch (error) {
    console.error('Error saving IP blacklist:', error);
    return false;
  }
};

// Show help message
const showHelp = () => {
  console.log(`
IP Blacklist Manager - Admin Tool

Commands:
  list                    List all blacklisted IPs
  add <ip> [reason]       Add an IP to the blacklist
  remove <ip>             Remove an IP from the blacklist
  clear                   Clear all blacklisted IPs
  help                    Show this help message
  exit                    Exit the program
  `);
};

// List all blacklisted IPs
const listBlacklisted = () => {
  const ips = Object.keys(blacklistedIPs);
  
  if (ips.length === 0) {
    console.log('No IPs are currently blacklisted');
    return;
  }
  
  console.log(`\nCurrently blacklisted IPs (${ips.length}):`);
  console.log('-------------------------------------');
  
  ips.forEach(ip => {
    const data = blacklistedIPs[ip];
    const date = new Date(data.timestamp).toLocaleString();
    const expirationDate = data.expiration ? 
      new Date(data.expiration).toLocaleString() : 
      'Never';
    
    console.log(`IP: ${ip}`);
    console.log(`Added: ${date}`);
    console.log(`Reason: ${data.reason || 'Not specified'}`);
    console.log(`Expires: ${expirationDate}`);
    console.log(`Status: ${data.active ? 'Active' : 'Inactive'}`);
    console.log('-------------------------------------');
  });
};

// Add an IP to the blacklist
const addToBlacklist = (ip, reason = 'Manual addition') => {
  if (!ip || !ip.match(/^([0-9]{1,3}\.){3}[0-9]{1,3}$/)) {
    console.error('Error: Invalid IP address format');
    return false;
  }
  
  blacklistedIPs[ip] = {
    timestamp: Date.now(),
    reason,
    active: true,
    expiration: null // Manually added IPs don't expire by default
  };
  
  console.log(`Added ${ip} to blacklist`);
  saveBlacklist();
  return true;
};

// Remove an IP from the blacklist
const removeFromBlacklist = (ip) => {
  if (!blacklistedIPs[ip]) {
    console.error(`Error: IP ${ip} is not in the blacklist`);
    return false;
  }
  
  delete blacklistedIPs[ip];
  console.log(`Removed ${ip} from blacklist`);
  saveBlacklist();
  return true;
};

// Clear all blacklisted IPs
const clearBlacklist = () => {
  rl.question('Are you sure you want to clear all blacklisted IPs? (y/n): ', (answer) => {
    if (answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes') {
      blacklistedIPs = {};
      saveBlacklist();
      console.log('Blacklist cleared');
    } else {
      console.log('Operation cancelled');
    }
    promptCommand();
  });
};

// Process a command
const processCommand = (input) => {
  const args = input.trim().split(' ');
  const command = args[0].toLowerCase();
  
  switch (command) {
    case 'list':
      listBlacklisted();
      break;
      
    case 'add':
      if (args.length < 2) {
        console.error('Error: Missing IP address');
        console.log('Usage: add <ip> [reason]');
      } else {
        const ip = args[1];
        const reason = args.slice(2).join(' ') || 'Manual addition';
        addToBlacklist(ip, reason);
      }
      break;
      
    case 'remove':
      if (args.length < 2) {
        console.error('Error: Missing IP address');
        console.log('Usage: remove <ip>');
      } else {
        removeFromBlacklist(args[1]);
      }
      break;
      
    case 'clear':
      clearBlacklist();
      return; // Skip prompt as clearBlacklist will handle it
      
    case 'help':
      showHelp();
      break;
      
    case 'exit':
      console.log('Exiting...');
      rl.close();
      return;
      
    default:
      console.error(`Unknown command: ${command}`);
      console.log('Type "help" for available commands');
  }
  
  promptCommand();
};

// Prompt for a command
const promptCommand = () => {
  rl.question('\nEnter command (or "help"): ', (input) => {
    processCommand(input);
  });
};

// Start the CLI
console.log('IP Blacklist Manager');
console.log('===================');
showHelp();
promptCommand();

// Handle exit
rl.on('close', () => {
  console.log('Blacklist manager closed');
  process.exit(0);
}); 