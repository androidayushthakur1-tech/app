/**
 * Order Service
 * Handles order status updates, cancellations, and penalties
 */

import { db, auth } from '../config/firebase';
import { doc, updateDoc, getDoc, serverTimestamp, increment } from 'firebase/firestore';
import { Alert } from 'react-native';

/**
 * Calculate cancellation penalty based on hours until service
 * @param {Date} scheduledDate - Service scheduled date/time
 * @returns {number} Penalty amount in rupees
 */
export const calculateCancellationPenalty = (scheduledDate) => {
  const now = new Date();
  const serviceDate = scheduledDate instanceof Date ? scheduledDate : scheduledDate.toDate();
  const hoursUntilService = (serviceDate - now) / (1000 * 60 * 60);
  
  if (hoursUntilService < 1) {
    return 500; // Less than 1 hour: ₹500
  } else if (hoursUntilService < 6) {
    return 300; // Less than 6 hours: ₹300
  } else if (hoursUntilService < 24) {
    return 150; // Less than 24 hours: ₹150
  } else {
    return 50; // More than 24 hours: ₹50
  }
};

/**
 * Update order status
 * @param {string} orderId - Order ID
 * @param {string} newStatus - New status (confirmed, active, completed, ignored, cancelled)
 * @returns {Object} Result object
 */
export const updateOrderStatus = async (orderId, newStatus) => {
  try {
    const user = auth.currentUser;
    if (!user) {
      return { success: false, message: 'User not authenticated' };
    }

    const orderRef = doc(db, 'orders', orderId);
    const orderDoc = await getDoc(orderRef);
    
    if (!orderDoc.exists()) {
      return { success: false, message: 'Order not found' };
    }

    const order = orderDoc.data();
    
    await updateDoc(orderRef, {
      status: newStatus,
      updatedAt: serverTimestamp(),
      [`${newStatus}At`]: serverTimestamp(),
      [`${newStatus}By`]: user.uid,
    });

    return { success: true, message: 'Status updated successfully' };
    
  } catch (error) {
    console.error('Error updating order status:', error);
    return { success: false, message: error.message };
  }
};

/**
 * Confirm/Accept an order
 * @param {string} orderId - Order ID
 * @returns {Object} Result object
 */
export const confirmOrder = async (orderId) => {
  return await updateOrderStatus(orderId, 'confirmed');
};

/**
 * Start a service (mark as active)
 * @param {string} orderId - Order ID
 * @returns {Object} Result object
 */
export const startService = async (orderId) => {
  return await updateOrderStatus(orderId, 'active');
};

/**
 * Complete a service (call this after feedback is submitted)
 * @param {string} orderId - Order ID
 * @param {Object} feedbackData - Optional feedback data if already collected
 * @returns {Object} Result object
 */
export const completeService = async (orderId, feedbackData = null) => {
  try {
    const user = auth.currentUser;
    if (!user) {
      return { success: false, message: 'User not authenticated' };
    }

    const orderRef = doc(db, 'orders', orderId);
    const updateData = {
      status: 'completed',
      completedAt: serverTimestamp(),
      completedBy: user.uid,
      updatedAt: serverTimestamp(),
    };

    // If feedback data is provided, include it
    if (feedbackData) {
      updateData.providerFeedbackSubmitted = true;
      updateData.providerFeedbackAt = serverTimestamp();
    }

    await updateDoc(orderRef, updateData);

    return { success: true, message: 'Service completed successfully' };
    
  } catch (error) {
    console.error('Error completing service:', error);
    return { success: false, message: error.message };
  }
};

/**
 * Ignore a service request
 * @param {string} orderId - Order ID
 * @returns {Object} Result object
 */
export const ignoreOrder = async (orderId) => {
  return await updateOrderStatus(orderId, 'ignored');
};

/**
 * Cancel an order with penalty confirmation
 * @param {string} orderId - Order ID
 * @param {string} reason - Cancellation reason
 * @returns {Promise<Object>} Result object
 */
export const cancelOrderWithPenalty = (orderId, reason = '') => {
  return new Promise(async (resolve) => {
    try {
      const user = auth.currentUser;
      if (!user) {
        resolve({ success: false, message: 'User not authenticated' });
        return;
      }

      // Get order details
      const orderRef = doc(db, 'orders', orderId);
      const orderDoc = await getDoc(orderRef);
      
      if (!orderDoc.exists()) {
        resolve({ success: false, message: 'Order not found' });
        return;
      }

      const order = orderDoc.data();
      
      // Calculate penalty
      const penalty = calculateCancellationPenalty(order.scheduledDate);
      
      // Get provider's current wallet balance
      const providerRef = doc(db, 'serviceProviders', user.uid);
      const providerDoc = await getDoc(providerRef);
      
      if (!providerDoc.exists()) {
        resolve({ success: false, message: 'Provider not found' });
        return;
      }

      const provider = providerDoc.data();
      const currentBalance = provider.walletBalance || 0;
      const newBalance = currentBalance - penalty;

      // Show confirmation dialog
      Alert.alert(
        '⚠️ Cancel Service',
        `Cancellation Penalty: ₹${penalty}\n\nCurrent Balance: ₹${currentBalance}\nNew Balance: ₹${newBalance}\n\nAre you sure you want to cancel this service?`,
        [
          {
            text: 'No, Keep Service',
            style: 'cancel',
            onPress: () => resolve({ success: false, cancelled: true }),
          },
          {
            text: 'Yes, Cancel',
            style: 'destructive',
            onPress: async () => {
              try {
                // Update order to cancelled
                await updateDoc(orderRef, {
                  status: 'cancelled',
                  cancelledBy: user.uid,
                  cancelledAt: serverTimestamp(),
                  cancellationReason: reason || 'Provider cancelled',
                  cancellationPenalty: penalty,
                  updatedAt: serverTimestamp(),
                });

                // Deduct penalty from provider wallet
                await updateDoc(providerRef, {
                  walletBalance: increment(-penalty),
                  updatedAt: serverTimestamp(),
                });

                // Add transaction record
                await db.collection('walletTransactions').add({
                  providerId: user.uid,
                  type: 'debit',
                  amount: penalty,
                  reason: 'Cancellation penalty',
                  orderId: orderId,
                  balance: newBalance,
                  createdAt: serverTimestamp(),
                });

                Alert.alert(
                  'Service Cancelled',
                  `₹${penalty} has been deducted from your wallet.\n\nThe service request has been made available to other providers with priority.`
                );

                resolve({
                  success: true,
                  message: 'Service cancelled successfully',
                  penalty: penalty,
                  newBalance: newBalance,
                });

              } catch (error) {
                console.error('Error cancelling order:', error);
                Alert.alert('Error', 'Failed to cancel service. Please try again.');
                resolve({ success: false, message: error.message });
              }
            },
          },
        ]
      );

    } catch (error) {
      console.error('Error in cancelOrderWithPenalty:', error);
      resolve({ success: false, message: error.message });
    }
  });
};

/**
 * Get order status display info
 * @param {string} status - Order status
 * @returns {Object} Display info with icon, color, label
 */
export const getOrderStatusInfo = (status) => {
  const statusMap = {
    requested: {
      icon: '📋',
      color: '#FFA500',
      label: 'New Request',
      description: 'Waiting for your response',
    },
    confirmed: {
      icon: '✅',
      color: '#4CAF50',
      label: 'Confirmed',
      description: 'Waiting to start service',
    },
    active: {
      icon: '🚀',
      color: '#2196F3',
      label: 'Active',
      description: 'Service in progress',
    },
    completed: {
      icon: '🎉',
      color: '#8BC34A',
      label: 'Completed',
      description: 'Service finished successfully',
    },
    ignored: {
      icon: '👎',
      color: '#9E9E9E',
      label: 'Ignored',
      description: 'You chose to ignore this request',
    },
    cancelled: {
      icon: '❌',
      color: '#F44336',
      label: 'Cancelled',
      description: 'Service was cancelled',
    },
  };

  return statusMap[status] || {
    icon: '❓',
    color: '#666',
    label: status,
    description: '',
  };
};
