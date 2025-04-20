/**
 * @deprecated This file is deprecated. Please use seed_main.js instead.
 * 
 * Example usage:
 * - To seed all tables: node seed/seed_main.js
 * - To seed specific tables: node seed/seed_main.js knowledge,problems
 * - To see all options: node seed/seed_main.js --help
 */

console.log('\x1b[33m%s\x1b[0m', 'DEPRECATED: This seed file is deprecated and will be removed in a future version.');
console.log('\x1b[33m%s\x1b[0m', 'Please use the new seed_main.js file instead:');
console.log('\x1b[36m%s\x1b[0m', '  node seed/seed_main.js [options] [tables]');
console.log('\x1b[36m%s\x1b[0m', '  To see all options: node seed/seed_main.js --help');
console.log();

// For backward compatibility, run the seed_main.js with all tables
require('./seed_main');