// PhonePe Payment Gateway Integration
// Handles payment requests and verification with PhonePe

import { Linking, Platform, Alert } from 'react-native';
import { collection, addDoc, doc, getDoc, updateDoc, serverTimestamp, query, where, getDocs } from 'firebase/firestore';
import { db } from '../config/firebase';
import { checkRateLimit, recordAttempt } from './rateLimiting';
import { logError, logPaymentEvent } from './errorMonitoring';

// PhonePe Configuration - PRODUCTION
const PHONEPE_CONFIG = {
  merchantId: 'RAPSAONLINE',
  saltKey: 'ec7f21c7-a192-47bd-b7e9-4cecf8b0c5b3',
  saltIndex: '1',
  
  // Production Environment
  apiEndpoint: 'https://api.phonepe.com/apis/hermes',
  
  // Callback & Redirect URLs
  callbackUrl: 'https://us-central1-rapsappweb-4f4b6.cloudfunctions.net/phonePeCallback',
  redirectUrl: 'rapsapp://payment/success',
  redirectMode: 'REDIRECT',
};

/**
 * Generate unique transaction ID
 */
const generateTransactionId = () => {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 1000000);
  return `RAPS${timestamp}${random}`;
};

/**
 * Generate SHA256 checksum for PhonePe
 */
const generateChecksum = async (payload, endpoint) => {
  try {
    // Convert payload to base64
    const base64Payload = btoa(JSON.stringify(payload));
    
    // Create checksum string: base64Payload + endpoint + saltKey
    const checksumString = base64Payload + endpoint + PHONEPE_CONFIG.saltKey;
    
    // Generate SHA256 hash
    const encoder = new TextEncoder();
    const data = encoder.encode(checksumString);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    
    // Format: hash###saltIndex
    return `${hashHex}###${PHONEPE_CONFIG.saltIndex}`;
  } catch (error) {
    console.error('❌ Checksum generation failed:', error);
    throw error;
  }
};

/**
 * Initialize PhonePe payment
 * @param {Object} paymentData - Payment details
 * @returns {Promise<Object>} Payment initialization result
 */
export const initiatePhonePePayment = async (paymentData) => {
  try {
    const {
      amount,
      orderId,
      userId,
      customerPhone,
    } = paymentData;

    console.log('🚀 Initiating PhonePe payment:', paymentData);

    // Check rate limit for payment requests
    const rateCheck = await checkRateLimit(userId, 'payment');
    if (!rateCheck.allowed) {
      console.warn('⚠️ Rate limit exceeded for user:', userId);
      await recordAttempt(userId, 'payment', false);
      return {
        success: false,
        error: rateCheck.message || 'Too many payment attempts. Please try again later.',
        rateLimited: true,
      };
    }

    // Generate unique transaction ID
    const transactionId = generateTransactionId();
    
    // Convert amount to paise (PhonePe uses paise)
    const amountInPaise = Math.round(amount * 100);

    // Create payment payload
    const payload = {
      merchantId: PHONEPE_CONFIG.merchantId,
      merchantTransactionId: transactionId,
      merchantUserId: userId || `MUID${Date.now()}`,
      amount: amountInPaise,
      redirectUrl: PHONEPE_CONFIG.redirectUrl,
      redirectMode: PHONEPE_CONFIG.redirectMode,
      callbackUrl: PHONEPE_CONFIG.callbackUrl,
      mobileNumber: customerPhone || '',
      paymentInstrument: {
        type: 'PAY_PAGE',
      },
    };

    console.log('📦 Payment Payload:', payload);

    // Generate checksum
    const endpoint = '/pg/v1/pay';
    const checksum = await generateChecksum(payload, endpoint);
    
    // Convert payload to base64
    const base64Payload = btoa(JSON.stringify(payload));

    // Make API request to PhonePe
    const apiUrl = `${PHONEPE_CONFIG.apiEndpoint}${endpoint}`;
    
    console.log('🌐 Calling PhonePe API:', apiUrl);

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-VERIFY': checksum,
      },
      body: JSON.stringify({
        request: base64Payload,
      }),
    });

    const result = await response.json();
    console.log('✅ PhonePe API Response:', result);

    if (result.success && result.data && result.data.instrumentResponse) {
      const redirectUrl = result.data.instrumentResponse.redirectInfo?.url;
      
      if (redirectUrl) {
        // Record successful payment initiation
        await recordAttempt(userId, 'payment', true);
        
        // Log successful payment initiation
        logPaymentEvent('payment_initiated', {
          transactionId,
          amount,
          orderId,
          userId,
        });
        
        return {
          success: true,
          transactionId: transactionId,
          paymentUrl: redirectUrl,
          message: 'Payment initiated successfully',
        };
      }
    }

    // Record failed attempt
    await recordAttempt(userId, 'payment', false);

    // Log payment initiation failure
    logPaymentEvent('payment_init_failed', {
      userId,
      amount,
      orderId,
      error: result.message || 'Failed to get payment URL',
    });

    return {
      success: false,
      error: result.message || 'Failed to get payment URL',
    };

  } catch (error) {
    console.error('❌ PhonePe payment initiation failed:', error);
    
    // Record failed attempt
    if (paymentData.userId) {
      await recordAttempt(paymentData.userId, 'payment', false);
    }
    
    // Log payment error
    logError(error, {
      context: 'initiatePhonePePayment',
      userId: paymentData.userId,
      amount: paymentData.amount,
      orderId: paymentData.orderId,
    });
    logPaymentEvent('payment_error', {
      userId: paymentData.userId,
      amount: paymentData.amount,
      orderId: paymentData.orderId,
      error: error.message,
    });
    
    return {
      success: false,
      error: error.message || 'Payment initiation failed',
    };
  }
};

/**
 * Create PhonePe deep link for payment
 * @param {Object} paymentRequest 
 * @returns {string} PhonePe URL
 */
const createPhonePeDeepLink = (paymentRequest) => {
  // PhonePe deep link format
  // phonepe://pay?pa=merchant@upi&pn=MerchantName&am=100&cu=INR&tn=Description
  
  const { amount, merchantTransactionId, merchantId } = paymentRequest;
  const amountInRupees = amount / 100;
  
  // Try PhonePe app first, fallback to UPI intent
  if (Platform.OS === 'android') {
    return `phonepe://pay?pa=${merchantId}@ybl&pn=RapsApp&am=${amountInRupees}&cu=INR&tn=${merchantTransactionId}`;
  } else if (Platform.OS === 'ios') {
    return `phonepe://pay?pa=${merchantId}@ybl&pn=RapsApp&am=${amountInRupees}&cu=INR&tn=${merchantTransactionId}`;
  } else {
    // Web - use PhonePe web checkout
    return `https://www.phonepe.com/business-solutions/payment-gateway`;
  }
};

/**
 * Open PhonePe payment page
 * @param {string} paymentUrl - PhonePe payment URL
 * @returns {Promise<boolean>}
 */
export const openPhonePePayment = async (paymentUrl) => {
  try {
    if (__DEV__) {
      console.log('🔗 Opening PhonePe URL:', paymentUrl);
    }
    
    // For Android, try PhonePe app intent first
    if (Platform.OS === 'android') {
      try {
        // Try opening PhonePe app directly
        const phonePeIntent = `intent://pay?${paymentUrl.split('?')[1]}#Intent;scheme=phonepe;package=com.phonepe.app;end`;
        const canOpenIntent = await Linking.canOpenURL(phonePeIntent);
        
        if (canOpenIntent) {
          await Linking.openURL(phonePeIntent);
          return true;
        }
      } catch (intentError) {
        if (__DEV__) {
          console.log('Intent failed, trying direct URL...');
        }
      }
    }
    
    // Try direct URL (works for iOS and Android browser)
    const canOpen = await Linking.canOpenURL(paymentUrl);
    
    if (canOpen) {
      await Linking.openURL(paymentUrl);
      return true;
    } else {
      if (__DEV__) {
        console.warn('⚠️ Cannot open payment URL');
      }
      // Open in browser as last resort
      await Linking.openURL(paymentUrl);
      return true;
    }
  } catch (error) {
    if (__DEV__) {
      console.error('❌ Error opening PhonePe:', error);
    }
    // Last resort - open web payment page
    try {
      await Linking.openURL(paymentUrl);
      return true;
    } catch (fallbackError) {
      return false;
    }
  }
};

/**
 * Verify payment status from PhonePe
 * @param {string} transactionId - Transaction ID
 * @returns {Promise<Object>} Payment status
 */
export const verifyPhonePePayment = async (transactionId) => {
  try {
    console.log('🔍 Verifying PhonePe payment via Cloud Function:', transactionId);

    // Import Firebase Functions
    const { getFunctions, httpsCallable } = await import('firebase/functions');
    const functions = getFunctions();
    
    // Call Cloud Function to verify payment
    const verifyPayment = httpsCallable(functions, 'verifyPhonePePayment');
    
    const result = await verifyPayment({ transactionId });

    console.log('✅ Verification response:', result.data);

    return {
      success: result.data.success,
      status: result.data.status,
      amount: result.data.amount,
      transactionId: result.data.transactionId,
    };

  } catch (error) {
    console.error('❌ Payment verification failed:', error);
    return {
      success: false,
      error: error.message,
    };
  }
};

/**
 * Update payment status in Firestore
 * @param {string} transactionId - Transaction ID
 * @param {string} status - Payment status (success, failed, pending)
 * @param {Object} additionalData - Additional payment data
 * @returns {Promise<Object>}
 */
export const updatePaymentStatus = async (transactionId, status, additionalData = {}) => {
  try {
    const paymentsRef = collection(db, 'payments');
    const paymentSnapshot = await getDocs(
      query(paymentsRef, where('transactionId', '==', transactionId))
    );

    if (paymentSnapshot.empty) {
      return { success: false, error: 'Payment record not found' };
    }

    const paymentDoc = paymentSnapshot.docs[0];
    await updateDoc(doc(db, 'payments', paymentDoc.id), {
      status: status,
      ...additionalData,
      updatedAt: serverTimestamp(),
    });

    console.log('✅ Payment status updated:', status);
    return { success: true };

  } catch (error) {
    console.error('❌ Failed to update payment status:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Handle PhonePe callback
 * @param {Object} callbackData - Callback data from PhonePe
 * @returns {Promise<Object>}
 */
export const handlePhonePeCallback = async (callbackData) => {
  try {
    console.log('📱 PhonePe callback received:', callbackData);

    const { transactionId, status, code } = callbackData;

    // Update payment status based on callback
    if (code === 'PAYMENT_SUCCESS') {
      await updatePaymentStatus(transactionId, 'success', {
        paidAt: serverTimestamp(),
        callbackData: callbackData,
      });
      return { success: true, status: 'success' };
    } else if (code === 'PAYMENT_DECLINED' || code === 'PAYMENT_ERROR') {
      await updatePaymentStatus(transactionId, 'failed', {
        failureReason: callbackData.message,
        callbackData: callbackData,
      });
      return { success: false, status: 'failed' };
    } else {
      await updatePaymentStatus(transactionId, 'pending');
      return { success: false, status: 'pending' };
    }

  } catch (error) {
    console.error('❌ Callback handling failed:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Check payment status manually
 * @param {string} transactionId - Transaction ID to check
 * @returns {Promise<Object>} Payment status
 */
export const checkPaymentStatusManually = async (transactionId) => {
  try {
    console.log('🔍 Checking payment status:', transactionId);

    // Import Firebase Functions
    const { getFunctions, httpsCallable } = await import('firebase/functions');
    const functions = getFunctions();
    
    // Call Cloud Function
    const checkStatus = httpsCallable(functions, 'checkPaymentStatus');
    const result = await checkStatus({ transactionId });

    console.log('✅ Status check result:', result.data);

    return {
      success: true,
      status: result.data.status,
      data: result.data,
    };

  } catch (error) {
    console.error('❌ Status check failed:', error);
    return {
      success: false,
      error: error.message,
    };
  }
};

export default {
  initiatePhonePePayment,
  openPhonePePayment,
  verifyPhonePePayment,
  updatePaymentStatus,
  handlePhonePeCallback,
  checkPaymentStatusManually,
};
