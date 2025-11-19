/**
 * API Rate Limiting Service
 * Prevents abuse of payment and sensitive APIs
 */

import { db } from '../config/firebase';
import { doc, getDoc, setDoc, updateDoc, increment, serverTimestamp } from 'firebase/firestore';
import { logError, logEvent } from './errorMonitoring';

// Rate limit configurations
const RATE_LIMITS = {
  payment: {
    maxAttempts: 5, // Max payment initiations
    windowMinutes: 60, // Per hour
    blockDurationMinutes: 120, // Block for 2 hours if exceeded
  },
  activation: {
    maxAttempts: 3,
    windowMinutes: 30,
    blockDurationMinutes: 60,
  },
  feedback: {
    maxAttempts: 10,
    windowMinutes: 60,
    blockDurationMinutes: 30,
  },
  orderAction: {
    maxAttempts: 20, // Accept/cancel/complete
    windowMinutes: 60,
    blockDurationMinutes: 30,
  },
};

/**
 * Check if user is rate limited for an action
 * @param {string} userId - User ID
 * @param {string} actionType - Type of action (payment, activation, etc.)
 * @returns {Promise<{allowed: boolean, remaining: number, resetAt: Date}>}
 */
export const checkRateLimit = async (userId, actionType) => {
  try {
    const config = RATE_LIMITS[actionType];
    if (!config) {
      logError(new Error(`Unknown action type: ${actionType}`));
      return { allowed: true, remaining: 999, resetAt: null };
    }

    const rateLimitRef = doc(db, 'rateLimits', userId);
    const rateLimitDoc = await getDoc(rateLimitRef);

    const now = new Date();
    let data = rateLimitDoc.exists() ? rateLimitDoc.data() : {};
    
    const actionData = data[actionType] || {
      count: 0,
      windowStart: now,
      blockedUntil: null,
    };

    // Check if user is currently blocked
    if (actionData.blockedUntil && new Date(actionData.blockedUntil.toDate()) > now) {
      logEvent('Rate limit block active', {
        userId,
        actionType,
        blockedUntil: actionData.blockedUntil,
      });

      return {
        allowed: false,
        remaining: 0,
        resetAt: new Date(actionData.blockedUntil.toDate()),
        blocked: true,
        message: `Too many attempts. Please try again after ${new Date(actionData.blockedUntil.toDate()).toLocaleTimeString()}`,
      };
    }

    // Check if window has expired
    const windowStart = actionData.windowStart?.toDate ? actionData.windowStart.toDate() : new Date(actionData.windowStart);
    const windowExpired = (now - windowStart) > (config.windowMinutes * 60 * 1000);

    if (windowExpired) {
      // Reset window
      actionData.count = 0;
      actionData.windowStart = now;
      actionData.blockedUntil = null;
    }

    // Check if limit exceeded
    if (actionData.count >= config.maxAttempts) {
      // Block user
      const blockUntil = new Date(now.getTime() + config.blockDurationMinutes * 60 * 1000);
      actionData.blockedUntil = blockUntil;

      await setDoc(rateLimitRef, {
        [actionType]: {
          ...actionData,
          blockedUntil: serverTimestamp(),
        },
        updatedAt: serverTimestamp(),
      }, { merge: true });

      logEvent('Rate limit exceeded - user blocked', {
        userId,
        actionType,
        attempts: actionData.count,
        blockUntil,
      });

      return {
        allowed: false,
        remaining: 0,
        resetAt: blockUntil,
        blocked: true,
        message: `Rate limit exceeded. Blocked until ${blockUntil.toLocaleTimeString()}`,
      };
    }

    // Calculate remaining attempts
    const remaining = config.maxAttempts - actionData.count;
    const resetAt = new Date(windowStart.getTime() + config.windowMinutes * 60 * 1000);

    return {
      allowed: true,
      remaining,
      resetAt,
      blocked: false,
    };

  } catch (error) {
    logError(error, { context: 'checkRateLimit', userId, actionType });
    // On error, allow the action (fail open)
    return { allowed: true, remaining: 999, resetAt: null };
  }
};

/**
 * Record an action attempt
 * @param {string} userId - User ID
 * @param {string} actionType - Type of action
 * @param {boolean} success - Whether the action succeeded
 */
export const recordAttempt = async (userId, actionType, success = true) => {
  try {
    const rateLimitRef = doc(db, 'rateLimits', userId);
    const now = new Date();

    await setDoc(rateLimitRef, {
      [actionType]: {
        count: increment(1),
        windowStart: serverTimestamp(),
        lastAttempt: serverTimestamp(),
        lastSuccess: success ? serverTimestamp() : null,
      },
      updatedAt: serverTimestamp(),
    }, { merge: true });

    logEvent('Rate limit attempt recorded', {
      userId,
      actionType,
      success,
    });

  } catch (error) {
    logError(error, { context: 'recordAttempt', userId, actionType });
  }
};

/**
 * Reset rate limit for a user (admin function)
 * @param {string} userId - User ID
 * @param {string} actionType - Optional: specific action to reset
 */
export const resetRateLimit = async (userId, actionType = null) => {
  try {
    const rateLimitRef = doc(db, 'rateLimits', userId);
    
    if (actionType) {
      await updateDoc(rateLimitRef, {
        [actionType]: {
          count: 0,
          windowStart: serverTimestamp(),
          blockedUntil: null,
        },
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(rateLimitRef, {
        updatedAt: serverTimestamp(),
      });
    }

    logEvent('Rate limit reset', { userId, actionType });

  } catch (error) {
    logError(error, { context: 'resetRateLimit', userId, actionType });
  }
};

/**
 * Get rate limit status for a user
 * @param {string} userId - User ID
 * @returns {Promise<Object>} Rate limit status for all actions
 */
export const getRateLimitStatus = async (userId) => {
  try {
    const rateLimitRef = doc(db, 'rateLimits', userId);
    const rateLimitDoc = await getDoc(rateLimitRef);

    if (!rateLimitDoc.exists()) {
      return {};
    }

    const data = rateLimitDoc.data();
    const status = {};

    for (const [actionType, config] of Object.entries(RATE_LIMITS)) {
      const actionData = data[actionType];
      if (actionData) {
        status[actionType] = {
          attempts: actionData.count || 0,
          maxAttempts: config.maxAttempts,
          blocked: actionData.blockedUntil && new Date(actionData.blockedUntil.toDate()) > new Date(),
          blockedUntil: actionData.blockedUntil ? new Date(actionData.blockedUntil.toDate()) : null,
        };
      }
    }

    return status;

  } catch (error) {
    logError(error, { context: 'getRateLimitStatus', userId });
    return {};
  }
};

/**
 * Middleware wrapper for rate-limited functions
 * @param {string} actionType - Action type to rate limit
 * @param {Function} fn - Function to wrap
 * @returns {Function} Wrapped function with rate limiting
 */
export const withRateLimit = (actionType, fn) => {
  return async (userId, ...args) => {
    // Check rate limit
    const { allowed, message, remaining } = await checkRateLimit(userId, actionType);

    if (!allowed) {
      throw new Error(message || 'Rate limit exceeded. Please try again later.');
    }

    try {
      // Execute function
      const result = await fn(userId, ...args);
      
      // Record successful attempt
      await recordAttempt(userId, actionType, true);
      
      return result;
    } catch (error) {
      // Record failed attempt
      await recordAttempt(userId, actionType, false);
      throw error;
    }
  };
};

export default {
  checkRateLimit,
  recordAttempt,
  resetRateLimit,
  getRateLimitStatus,
  withRateLimit,
  RATE_LIMITS,
};
