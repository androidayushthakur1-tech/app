// Firebase Error Handler - User-friendly error messages
// Converts Firebase error codes to human-readable messages

/**
 * Get user-friendly error message from Firebase error code
 * @param {string} errorCode - Firebase error code (e.g., 'auth/email-already-in-use')
 * @param {string} defaultMessage - Default fallback message
 * @returns {string} User-friendly error message
 */
export const getFirebaseErrorMessage = (errorCode, defaultMessage = 'An error occurred. Please try again.') => {
  const errorMessages = {
    // Authentication Errors
    'auth/email-already-in-use': '❌ This email is already registered. Please sign in or use a different email.',
    'auth/invalid-email': '❌ Invalid email format. Please enter a valid email address.',
    'auth/operation-not-allowed': '❌ Email/password authentication is not enabled. Please contact support.',
    'auth/weak-password': '❌ Password is too weak. Please use at least 6 characters with a mix of letters and numbers.',
    'auth/user-disabled': '❌ This account has been disabled. Please contact support.',
    'auth/user-not-found': '❌ No account found with this email. Please sign up first.',
    'auth/wrong-password': '❌ Incorrect password. Please try again or reset your password.',
    'auth/too-many-requests': '⏱️ Too many failed attempts. Please try again later or reset your password.',
    'auth/network-request-failed': '🌐 Network error. Please check your internet connection and try again.',
    'auth/invalid-credential': '❌ Invalid credentials. Please check your email and password.',
    'auth/account-exists-with-different-credential': '❌ An account already exists with this email using a different sign-in method.',
    'auth/popup-closed-by-user': '❌ Sign-in popup was closed. Please try again.',
    'auth/cancelled-popup-request': '❌ Sign-in was cancelled. Please try again.',
    'auth/popup-blocked': '❌ Sign-in popup was blocked. Please allow popups for this site.',
    'auth/requires-recent-login': '🔐 This operation requires recent authentication. Please sign in again.',
    'auth/invalid-api-key': '🔧 Firebase API key is invalid. Please check your Firebase configuration.',
    'auth/api-key-not-valid': '🔧 Firebase Authentication is not enabled. Please enable it in Firebase Console.',
    'auth/app-not-authorized': '🔧 This app is not authorized to use Firebase Authentication.',
    'auth/expired-action-code': '⏰ This link has expired. Please request a new password reset link.',
    'auth/invalid-action-code': '❌ Invalid or expired link. Please request a new one.',
    'auth/missing-email': '❌ Please enter your email address.',
    'auth/invalid-password': '❌ Password must be at least 6 characters long.',
    
    // Firestore Errors
    'permission-denied': '🔒 You do not have permission to perform this action.',
    'not-found': '❌ Requested data not found.',
    'already-exists': '❌ This data already exists.',
    'resource-exhausted': '⚠️ Too many requests. Please try again later.',
    'failed-precondition': '❌ Operation cannot be performed. Please try again.',
    'aborted': '❌ Operation was aborted. Please try again.',
    'out-of-range': '❌ Invalid value provided.',
    'unimplemented': '🚧 This feature is not yet implemented.',
    'internal': '⚠️ Internal error occurred. Please try again.',
    'unavailable': '🌐 Service temporarily unavailable. Please try again later.',
    'data-loss': '❌ Data loss occurred. Please contact support.',
    'unauthenticated': '🔐 Please sign in to continue.',
    'invalid-argument': '❌ Invalid input provided. Please check your data.',
    'deadline-exceeded': '⏰ Operation timed out. Please try again.',
    'cancelled': '❌ Operation was cancelled.',
    'unknown': '❌ An unknown error occurred. Please try again.',
    
    // Custom Validation Errors
    'validation/missing-fields': '📝 Please fill in all required fields.',
    'validation/password-mismatch': '❌ Passwords do not match. Please check and try again.',
    'validation/password-too-short': '❌ Password must be at least 6 characters long.',
    'validation/invalid-phone': '📱 Invalid phone number format. Please enter a valid phone number.',
    'validation/terms-not-accepted': '📋 Please accept the Terms & Conditions to continue.',
    'validation/invalid-name': '👤 Please enter a valid name.',
  };

  return errorMessages[errorCode] || `${defaultMessage} (Error: ${errorCode})`;
};

/**
 * Get success message for authentication operations
 * @param {string} operation - Operation type (signup, login, reset, etc.)
 * @returns {string} Success message
 */
export const getSuccessMessage = (operation) => {
  const successMessages = {
    'signup': '🎉 Account created successfully! Welcome to RapsApp!',
    'signup-email': '✅ Account created! Please check your email to verify your account.',
    'signup-google': '🎉 Welcome! Your account has been created with Google.',
    'login': '✅ Welcome back! Login successful.',
    'login-google': '✅ Signed in with Google successfully!',
    'password-reset': '📧 Password reset email sent! Please check your inbox.',
    'password-changed': '✅ Password changed successfully!',
    'profile-updated': '✅ Profile updated successfully!',
    'profile-setup': '🎉 Profile setup complete! Welcome to your dashboard.',
    'logout': '👋 Logged out successfully. See you soon!',
  };

  return successMessages[operation] || '✅ Operation completed successfully!';
};

/**
 * Extract error code from Firebase error object
 * @param {Error} error - Firebase error object
 * @returns {string} Error code
 */
export const extractErrorCode = (error) => {
  if (!error) return 'unknown';
  
  // Firebase errors have a 'code' property
  if (error.code) return error.code;
  
  // Check error message for code pattern
  if (error.message) {
    const match = error.message.match(/\(([\w/-]+)\)/);
    if (match) return match[1];
  }
  
  return 'unknown';
};

/**
 * Handle Firebase error and return user-friendly message
 * @param {Error} error - Firebase error object
 * @param {string} operation - Operation being performed (for context)
 * @returns {string} User-friendly error message
 */
export const handleFirebaseError = (error, operation = '') => {
  console.error(`Firebase Error (${operation}):`, error);
  
  const errorCode = extractErrorCode(error);
  const message = getFirebaseErrorMessage(errorCode);
  
  // Log for debugging
  console.log('Error Code:', errorCode);
  console.log('User Message:', message);
  
  return message;
};

/**
 * Validate email format
 * @param {string} email - Email address to validate
 * @returns {boolean} True if valid
 */
export const isValidEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

/**
 * Validate phone number format
 * @param {string} phone - Phone number to validate
 * @returns {boolean} True if valid
 */
export const isValidPhone = (phone) => {
  // Basic validation - at least 10 digits
  const phoneRegex = /^\+?[\d\s()-]{10,}$/;
  return phoneRegex.test(phone);
};

/**
 * Validate phone number format (alias for isValidPhone)
 * @param {string} phone - Phone number to validate
 * @returns {boolean} True if valid (10 digits)
 */
export const isValidPhoneNumber = (phone) => {
  // Validate 10-digit phone number
  const cleanPhone = phone.replace(/\D/g, '');
  return cleanPhone.length === 10;
};

/**
 * Validate password strength
 * @param {string} password - Password to validate
 * @returns {boolean} True if valid (at least 8 characters with required complexity)
 */
export const isValidPassword = (password) => {
  if (!password || password.length < 8) return false;
  // Must contain uppercase, lowercase, number, and special character
  const hasUpperCase = /[A-Z]/.test(password);
  const hasLowerCase = /[a-z]/.test(password);
  const hasNumbers = /\d/.test(password);
  const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);
  return hasUpperCase && hasLowerCase && hasNumbers && hasSpecialChar;
};

/**
 * Validate password strength
 * @param {string} password - Password to validate
 * @returns {object} { isValid, message }
 */
export const validatePassword = (password) => {
  if (!password || password.length < 6) {
    return {
      isValid: false,
      message: '❌ Password must be at least 6 characters long.'
    };
  }
  
  if (password.length < 8) {
    return {
      isValid: true,
      message: '⚠️ Password is weak. Consider using at least 8 characters.'
    };
  }
  
  const hasUpperCase = /[A-Z]/.test(password);
  const hasLowerCase = /[a-z]/.test(password);
  const hasNumbers = /\d/.test(password);
  const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);
  
  const strength = [hasUpperCase, hasLowerCase, hasNumbers, hasSpecialChar].filter(Boolean).length;
  
  if (strength >= 3) {
    return {
      isValid: true,
      message: '✅ Strong password!'
    };
  } else if (strength >= 2) {
    return {
      isValid: true,
      message: '🟡 Moderate password. Consider adding special characters.'
    };
  } else {
    return {
      isValid: true,
      message: '⚠️ Weak password. Use a mix of letters, numbers, and symbols.'
    };
  }
};

/**
 * Format Firebase timestamp to readable date
 * @param {Timestamp} timestamp - Firebase timestamp
 * @returns {string} Formatted date
 */
export const formatTimestamp = (timestamp) => {
  if (!timestamp) return 'N/A';
  
  try {
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (error) {
    return 'Invalid date';
  }
};

export default {
  getFirebaseErrorMessage,
  getSuccessMessage,
  extractErrorCode,
  handleFirebaseError,
  isValidEmail,
  isValidPhone,
  isValidPhoneNumber,
  isValidPassword,
  validatePassword,
  formatTimestamp
};
