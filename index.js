// Root index.js - Entry point for the application
// This file serves as a simple entry point that loads the actual application from src/index.js

// Import the main application from the src directory
const app = require('./src/index');

// The app is automatically started in src/index.js when not in test mode
console.log('Application started from root entry point. All production code is now in the src directory.');
