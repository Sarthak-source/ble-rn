/**
 * Polyfills for React Native environment
 */

import { Buffer } from 'buffer';

// Make Buffer available globally
global.Buffer = Buffer;

// Polyfill for process if needed
if (typeof process === 'undefined') {
  global.process = require('process');
}

console.log('✅ Polyfills loaded');

