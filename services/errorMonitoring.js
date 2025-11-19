/**
 * Error Monitoring Service
 * Unified error tracking with Sentry + Firebase Crashlytics
 */

import { Platform } from 'react-native';

// Optional imports - will be null if packages not installed
let Sentry = null;
let crashlytics = null;

try {
  Sentry = require('@sentry/react-native');
} catch (e) {
  console.log('Sentry not installed - error monitoring disabled');
}

try {
  crashlytics = require('@react-native-firebase/crashlytics').default;
} catch (e) {
  console.log('Crashlytics not installed - crash reporting disabled');
}

// Configuration
const SENTRY_DSN = 'YOUR_SENTRY_DSN_HERE'; // Replace with your Sentry DSN
const ENABLE_SENTRY = false; // Enable after setting up Sentry
const ENABLE_CRASHLYTICS = false; // Firebase Crashlytics - disabled until package installed

/**
 * Initialize error monitoring services
 */
export const initializeErrorMonitoring = () => {
  // Initialize Sentry (for cross-platform error tracking)
  if (ENABLE_SENTRY && Sentry && SENTRY_DSN && SENTRY_DSN !== 'YOUR_SENTRY_DSN_HERE') {
    try {
      Sentry.init({
        dsn: SENTRY_DSN,
        environment: __DEV__ ? 'development' : 'production',
        enableAutoSessionTracking: true,
        sessionTrackingIntervalMillis: 30000,
        tracesSampleRate: 1.0, // Adjust in production (0.1 = 10%)
        beforeSend(event, hint) {
          // Don't send errors in development
          if (__DEV__) {
            console.log('Sentry would send:', event);
            return null;
          }
          return event;
        },
      });
      console.log('✅ Sentry initialized');
    } catch (error) {
      console.log('⚠️ Sentry initialization failed:', error.message);
    }
  }

  // Initialize Firebase Crashlytics (for native crashes)
  if (ENABLE_CRASHLYTICS && crashlytics) {
    try {
      // Enable crashlytics collection
      crashlytics().setCrashlyticsCollectionEnabled(true);
      console.log('✅ Firebase Crashlytics initialized');
    } catch (error) {
      console.log('⚠️ Crashlytics not available:', error.message);
    }
  }
};

/**
 * Log error to monitoring services
 * @param {Error} error - Error object
 * @param {Object} context - Additional context
 */
export const logError = (error, context = {}) => {
  console.error('❌ Error:', error, context);

  // Log to Sentry
  if (ENABLE_SENTRY && Sentry && Sentry.getCurrentHub && Sentry.getCurrentHub().getClient()) {
    Sentry.captureException(error, {
      tags: {
        platform: Platform.OS,
        ...context.tags,
      },
      extra: context,
    });
  }

  // Log to Crashlytics
  if (ENABLE_CRASHLYTICS && crashlytics) {
    try {
      crashlytics().recordError(error);
      if (context) {
        crashlytics().log(JSON.stringify(context));
      }
    } catch (e) {
      console.log('Failed to log to Crashlytics:', e);
    }
  }
};

/**
 * Log a message/event
 * @param {string} message - Message to log
 * @param {Object} data - Additional data
 */
export const logEvent = (message, data = {}) => {
  console.log('📊 Event:', message, data);

  // Breadcrumb in Sentry
  if (ENABLE_SENTRY && Sentry && Sentry.getCurrentHub && Sentry.getCurrentHub().getClient()) {
    Sentry.addBreadcrumb({
      message,
      data,
      level: 'info',
    });
  }

  // Log to Crashlytics
  if (ENABLE_CRASHLYTICS) {
    try {
      crashlytics().log(`${message}: ${JSON.stringify(data)}`);
    } catch (e) {
      // Silent fail
    }
  }
};

/**
 * Set user context for error tracking
 * @param {string} userId - User ID
 * @param {Object} userData - Additional user data
 */
export const setUserContext = (userId, userData = {}) => {
  // Sentry user context
  if (ENABLE_SENTRY && Sentry.getCurrentHub().getClient()) {
    Sentry.setUser({
      id: userId,
      email: userData.email,
      username: userData.fullName,
      ...userData,
    });
  }

  // Crashlytics user identifier
  if (ENABLE_CRASHLYTICS) {
    try {
      crashlytics().setUserId(userId);
      if (userData.email) {
        crashlytics().setAttribute('email', userData.email);
      }
      if (userData.fullName) {
        crashlytics().setAttribute('name', userData.fullName);
      }
    } catch (e) {
      // Silent fail
    }
  }
};

/**
 * Clear user context (on logout)
 */
export const clearUserContext = () => {
  if (ENABLE_SENTRY && Sentry.getCurrentHub().getClient()) {
    Sentry.setUser(null);
  }

  if (ENABLE_CRASHLYTICS) {
    try {
      crashlytics().setUserId('');
    } catch (e) {
      // Silent fail
    }
  }
};

/**
 * Log payment event
 * @param {string} action - Payment action
 * @param {Object} data - Payment data
 */
export const logPaymentEvent = (action, data = {}) => {
  logEvent(`Payment: ${action}`, {
    ...data,
    category: 'payment',
  });

  if (ENABLE_CRASHLYTICS) {
    try {
      crashlytics().log(`PAYMENT_${action.toUpperCase()}: ${JSON.stringify(data)}`);
    } catch (e) {
      // Silent fail
    }
  }
};

/**
 * Log order event
 * @param {string} action - Order action
 * @param {Object} data - Order data
 */
export const logOrderEvent = (action, data = {}) => {
  logEvent(`Order: ${action}`, {
    ...data,
    category: 'order',
  });
};

/**
 * Log authentication event
 * @param {string} action - Auth action
 * @param {Object} data - Auth data
 */
export const logAuthEvent = (action, data = {}) => {
  logEvent(`Auth: ${action}`, {
    ...data,
    category: 'authentication',
  });
};

/**
 * Test crash (for testing Crashlytics)
 * DO NOT USE IN PRODUCTION
 */
export const testCrash = () => {
  if (__DEV__) {
    console.log('🧪 Testing crash reporting...');
    if (ENABLE_CRASHLYTICS) {
      crashlytics().crash();
    }
  }
};

/**
 * Wrap async function with error handling
 * @param {Function} fn - Async function to wrap
 * @param {string} context - Context name
 */
export const withErrorHandling = (fn, context = 'Unknown') => {
  return async (...args) => {
    try {
      return await fn(...args);
    } catch (error) {
      logError(error, {
        context,
        args: args.map(arg => typeof arg === 'object' ? JSON.stringify(arg) : arg),
      });
      throw error;
    }
  };
};

export default {
  initializeErrorMonitoring,
  logError,
  logEvent,
  setUserContext,
  clearUserContext,
  logPaymentEvent,
  logOrderEvent,
  logAuthEvent,
  withErrorHandling,
  testCrash,
};
