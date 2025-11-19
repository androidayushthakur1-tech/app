// Firestore Service - Complete database operations for RapsApp Partners
// Handles service providers, requests, transactions, and real-time updates

import { 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  updateDoc, 
  query, 
  where, 
  getDocs,
  addDoc,
  serverTimestamp,
  onSnapshot,
  orderBy,
  limit,
  Timestamp,
  increment
} from 'firebase/firestore';
import { db } from '../config/firebase';

// ==================== SERVICE PROVIDER OPERATIONS ====================

/**
 * Create a new service provider profile
 */
export const createServiceProvider = async (userId, profileData) => {
  try {
    console.log('🔍 Firestore db object:', db);
    console.log('🔍 DB defined?', !!db);
    
    if (!db) {
      console.error('❌ Firestore not initialized!');
      return { success: false, error: 'Firestore database not initialized' };
    }

    const providerRef = doc(db, 'serviceProviders', userId);
    
    const providerData = {
      uid: userId,
      name: profileData.name,
      email: profileData.email,
      phone: profileData.phone,
      category: profileData.category || null,
      yearsOfExperience: profileData.yearsOfExperience || 0,
      serviceArea: profileData.serviceArea || null,
      profileImage: profileData.profileImage || null,
      idProofUrl: profileData.idProofUrl || null,
      rating: 0,
      totalRatings: 0,
      completedServices: 0,
      totalEarnings: 0,
      withdrawableBalance: 0,
      isAvailable: true,
      status: profileData.status || 'pending_setup', // pending_setup, active, suspended
      fcmToken: profileData.fcmToken || null,
      createdAt: profileData.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    console.log('💾 Attempting to write to Firestore:', providerData);
    await setDoc(providerRef, providerData);
    console.log('✅ Service provider profile created:', userId);
    return { success: true, data: providerData };
  } catch (error) {
    console.error('❌ Error creating service provider:', error);
    console.error('❌ Error code:', error.code);
    console.error('❌ Error message:', error.message);
    return { success: false, error: error.message };
  }
};

/**
 * Get service provider profile
 */
export const getServiceProvider = async (userId) => {
  try {
    const providerRef = doc(db, 'serviceProviders', userId);
    const providerSnap = await getDoc(providerRef);

    if (providerSnap.exists()) {
      return { success: true, data: providerSnap.data() };
    } else {
      return { success: false, error: 'Provider not found' };
    }
  } catch (error) {
    console.error('❌ Error fetching service provider:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Update service provider profile
 */
export const updateServiceProvider = async (userId, updates) => {
  try {
    const providerRef = doc(db, 'serviceProviders', userId);
    await updateDoc(providerRef, {
      ...updates,
      updatedAt: new Date().toISOString()
    });
    console.log('✅ Service provider updated:', userId);
    return { success: true };
  } catch (error) {
    console.error('❌ Error updating service provider:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Complete profile setup (called after signup)
 */
export const completeProfileSetup = async (userId, setupData) => {
  try {
    const providerRef = doc(db, 'serviceProviders', userId);
    await updateDoc(providerRef, {
      category: setupData.category,
      yearsOfExperience: setupData.yearsOfExperience,
      serviceArea: setupData.serviceArea,
      profileImage: setupData.profileImage || null,
      idProofUrl: setupData.idProofUrl || null,
      status: 'active',
      updatedAt: new Date().toISOString()
    });
    console.log('✅ Profile setup completed:', userId);
    return { success: true };
  } catch (error) {
    console.error('❌ Error completing profile setup:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Toggle provider availability (online/offline)
 */
export const toggleAvailability = async (userId, isAvailable) => {
  try {
    const providerRef = doc(db, 'serviceProviders', userId);
    await updateDoc(providerRef, {
      isAvailable: isAvailable,
      updatedAt: new Date().toISOString()
    });
    console.log('✅ Availability updated:', isAvailable);
    return { success: true };
  } catch (error) {
    console.error('❌ Error updating availability:', error);
    return { success: false, error: error.message };
  }
};

// ==================== SERVICE REQUEST OPERATIONS ====================

/**
 * Get available service requests matching provider's category
 */
export const getAvailableRequests = async (category, serviceArea) => {
  try {
    const q = query(
      collection(db, 'service_requests'),
      where('category', '==', category),
      where('status', '==', 'pending'),
      orderBy('createdAt', 'desc'),
      limit(20)
    );

    const querySnapshot = await getDocs(q);
    const requests = [];
    querySnapshot.forEach((doc) => {
      requests.push({ id: doc.id, ...doc.data() });
    });

    return { success: true, data: requests };
  } catch (error) {
    console.error('❌ Error fetching available requests:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Get provider's accepted service requests
 */
export const getMyServiceRequests = async (providerId, status = null) => {
  try {
    let q;
    if (status) {
      q = query(
        collection(db, 'service_requests'),
        where('assignedProviderId', '==', providerId),
        where('status', '==', status),
        orderBy('createdAt', 'desc')
      );
    } else {
      q = query(
        collection(db, 'service_requests'),
        where('assignedProviderId', '==', providerId),
        orderBy('createdAt', 'desc')
      );
    }

    const querySnapshot = await getDocs(q);
    const requests = [];
    querySnapshot.forEach((doc) => {
      requests.push({ id: doc.id, ...doc.data() });
    });

    return { success: true, data: requests };
  } catch (error) {
    console.error('❌ Error fetching my service requests:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Accept a service request
 */
export const acceptServiceRequest = async (requestId, providerId, providerName) => {
  try {
    const requestRef = doc(db, 'service_requests', requestId);
    const requestSnap = await getDoc(requestRef);
    
    if (!requestSnap.exists()) {
      return { success: false, error: 'Service request not found' };
    }

    const requestData = requestSnap.data();
    if (requestData.status !== 'pending') {
      return { success: false, error: 'This request is no longer available' };
    }

    await updateDoc(requestRef, {
      status: 'accepted',
      assignedProviderId: providerId,
      assignedProviderName: providerName,
      acceptedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    
    console.log('✅ Service request accepted:', requestId);
    return { success: true };
  } catch (error) {
    console.error('❌ Error accepting service request:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Ignore/skip a service request (remove from view)
 */
export const ignoreServiceRequest = async (requestId) => {
  try {
    // In a real app, you might want to track ignored requests to not show them again
    console.log('Service request ignored:', requestId);
    return { success: true };
  } catch (error) {
    console.error('❌ Error ignoring service request:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Start a service (change status to in-progress)
 */
export const startService = async (requestId) => {
  try {
    const requestRef = doc(db, 'service_requests', requestId);
    await updateDoc(requestRef, {
      status: 'in_progress',
      startedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    
    console.log('✅ Service started:', requestId);
    return { success: true };
  } catch (error) {
    console.error('❌ Error starting service:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Complete a service and update provider stats
 */
export const completeService = async (requestId, providerId) => {
  try {
    const requestRef = doc(db, 'service_requests', requestId);
    const requestSnap = await getDoc(requestRef);
    
    if (!requestSnap.exists()) {
      return { success: false, error: 'Service request not found' };
    }

    const requestData = requestSnap.data();
    const earnings = requestData.estimatedPrice || 0;

    // Update request status
    await updateDoc(requestRef, {
      status: 'completed',
      completedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    // Create completed service record
    await addDoc(collection(db, 'completed_services'), {
      serviceRequestId: requestId,
      providerId: providerId,
      providerName: requestData.assignedProviderName,
      customerId: requestData.customerId,
      customerName: requestData.customerName,
      category: requestData.category,
      serviceTitle: requestData.serviceTitle,
      address: requestData.address,
      earnings: earnings,
      completedAt: new Date().toISOString(),
      startedAt: requestData.startedAt || new Date().toISOString()
    });

    // Update provider stats
    const providerRef = doc(db, 'serviceProviders', providerId);
    const providerSnap = await getDoc(providerRef);
    
    if (providerSnap.exists()) {
      const currentData = providerSnap.data();
      await updateDoc(providerRef, {
        completedServices: (currentData.completedServices || 0) + 1,
        totalEarnings: (currentData.totalEarnings || 0) + earnings,
        withdrawableBalance: (currentData.withdrawableBalance || 0) + earnings,
        updatedAt: new Date().toISOString()
      });
    }

    // Add wallet transaction
    await addWalletTransaction({
      providerId: providerId,
      type: 'credit',
      amount: earnings,
      description: `Payment for ${requestData.serviceTitle}`,
      serviceRequestId: requestId,
      status: 'completed'
    });

    console.log('✅ Service completed successfully:', requestId);
    return { success: true, earnings: earnings };
  } catch (error) {
    console.error('❌ Error completing service:', error);
    return { success: false, error: error.message };
  }
};

// ==================== COMPLETED SERVICES ====================

/**
 * Get provider's completed services
 */
export const getCompletedServices = async (providerId) => {
  try {
    const q = query(
      collection(db, 'completed_services'),
      where('providerId', '==', providerId),
      orderBy('completedAt', 'desc'),
      limit(50)
    );

    const querySnapshot = await getDocs(q);
    const services = [];
    querySnapshot.forEach((doc) => {
      services.push({ id: doc.id, ...doc.data() });
    });

    return { success: true, data: services };
  } catch (error) {
    console.error('❌ Error fetching completed services:', error);
    return { success: false, error: error.message };
  }
};

// ==================== WALLET & TRANSACTIONS ====================

/**
 * Get wallet balance
 */
export const getWalletBalance = async (providerId) => {
  try {
    const providerRef = doc(db, 'serviceProviders', providerId);
    const providerSnap = await getDoc(providerRef);

    if (providerSnap.exists()) {
      const data = providerSnap.data();
      return {
        success: true,
        data: {
          totalEarnings: data.totalEarnings || 0,
          withdrawableBalance: data.withdrawableBalance || 0,
          completedServices: data.completedServices || 0
        }
      };
    }
    return { success: false, error: 'Provider not found' };
  } catch (error) {
    console.error('❌ Error fetching wallet balance:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Get wallet transactions
 */
export const getWalletTransactions = async (providerId) => {
  try {
    const q = query(
      collection(db, 'wallet_transactions'),
      where('providerId', '==', providerId),
      orderBy('transactionDate', 'desc'),
      limit(50)
    );

    const querySnapshot = await getDocs(q);
    const transactions = [];
    querySnapshot.forEach((doc) => {
      transactions.push({ id: doc.id, ...doc.data() });
    });

    return { success: true, data: transactions };
  } catch (error) {
    console.error('❌ Error fetching wallet transactions:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Add a wallet transaction
 */
export const addWalletTransaction = async (transactionData) => {
  try {
    const transactionRef = await addDoc(collection(db, 'wallet_transactions'), {
      providerId: transactionData.providerId,
      type: transactionData.type, // credit, debit, withdrawal
      amount: transactionData.amount,
      description: transactionData.description,
      serviceId: transactionData.serviceRequestId || null,
      status: transactionData.status || 'completed',
      transactionDate: new Date().toISOString(),
      withdrawalMethod: transactionData.withdrawalMethod || null,
      withdrawalDetails: transactionData.withdrawalDetails || null
    });

    console.log('✅ Wallet transaction added:', transactionRef.id);
    return { success: true, id: transactionRef.id };
  } catch (error) {
    console.error('❌ Error adding wallet transaction:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Request payout/withdrawal
 */
export const requestPayout = async (providerId, amount, method, details) => {
  try {
    const providerRef = doc(db, 'serviceProviders', providerId);
    const providerSnap = await getDoc(providerRef);

    if (!providerSnap.exists()) {
      return { success: false, error: 'Provider not found' };
    }

    const providerData = providerSnap.data();
    if (providerData.withdrawableBalance < amount) {
      return { success: false, error: 'Insufficient balance' };
    }

    // Create withdrawal transaction
    await addWalletTransaction({
      providerId: providerId,
      type: 'withdrawal',
      amount: amount,
      description: `Withdrawal via ${method}`,
      status: 'pending',
      withdrawalMethod: method,
      withdrawalDetails: details
    });

    // Update provider balance
    await updateDoc(providerRef, {
      withdrawableBalance: providerData.withdrawableBalance - amount,
      updatedAt: new Date().toISOString()
    });

    console.log('✅ Payout requested:', amount);
    return { success: true };
  } catch (error) {
    console.error('❌ Error requesting payout:', error);
    return { success: false, error: error.message };
  }
};

// ==================== REAL-TIME LISTENERS ====================

/**
 * Listen to available service requests in real-time
 */
export const subscribeToAvailableRequests = (category, callback) => {
  const q = query(
    collection(db, 'service_requests'),
    where('category', '==', category),
    where('status', '==', 'pending'),
    orderBy('createdAt', 'desc'),
    limit(20)
  );

  const unsubscribe = onSnapshot(q, (snapshot) => {
    const requests = [];
    snapshot.forEach((doc) => {
      requests.push({ id: doc.id, ...doc.data() });
    });
    callback(requests);
  }, (error) => {
    console.error('❌ Error in available requests listener:', error);
  });

  return unsubscribe;
};

/**
 * Listen to provider's accepted requests in real-time
 */
export const subscribeToMyRequests = (providerId, status, callback) => {
  let q;
  if (status) {
    q = query(
      collection(db, 'service_requests'),
      where('assignedProviderId', '==', providerId),
      where('status', '==', status),
      orderBy('createdAt', 'desc')
    );
  } else {
    q = query(
      collection(db, 'service_requests'),
      where('assignedProviderId', '==', providerId),
      orderBy('createdAt', 'desc')
    );
  }

  const unsubscribe = onSnapshot(q, (snapshot) => {
    const requests = [];
    snapshot.forEach((doc) => {
      requests.push({ id: doc.id, ...doc.data() });
    });
    callback(requests);
  }, (error) => {
    console.error('❌ Error in my requests listener:', error);
  });

  return unsubscribe;
};

/**
 * Listen to provider profile updates in real-time
 */
export const subscribeToProviderProfile = (providerId, callback) => {
  const providerRef = doc(db, 'serviceProviders', providerId);
  
  const unsubscribe = onSnapshot(providerRef, (doc) => {
    if (doc.exists()) {
      callback(doc.data());
    }
  }, (error) => {
    console.error('❌ Error in provider profile listener:', error);
  });

  return unsubscribe;
};

// ==================== NOTIFICATIONS ====================

/**
 * Save FCM token for push notifications
 */
export const saveFCMToken = async (providerId, token) => {
  try {
    const providerRef = doc(db, 'serviceProviders', providerId);
    await updateDoc(providerRef, {
      fcmToken: token,
      updatedAt: new Date().toISOString()
    });
    console.log('✅ FCM token saved');
    return { success: true };
  } catch (error) {
    console.error('❌ Error saving FCM token:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Get notifications for provider
 */
export const getNotifications = async (providerId) => {
  try {
    const q = query(
      collection(db, 'notifications'),
      where('recipientId', '==', providerId),
      orderBy('createdAt', 'desc'),
      limit(50)
    );

    const querySnapshot = await getDocs(q);
    const notifications = [];
    querySnapshot.forEach((doc) => {
      notifications.push({ id: doc.id, ...doc.data() });
    });

    return { success: true, data: notifications };
  } catch (error) {
    console.error('❌ Error fetching notifications:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Mark notification as read
 */
export const markNotificationAsRead = async (notificationId) => {
  try {
    const notificationRef = doc(db, 'notifications', notificationId);
    await updateDoc(notificationRef, {
      isRead: true
    });
    return { success: true };
  } catch (error) {
    console.error('❌ Error marking notification as read:', error);
    return { success: false, error: error.message };
  }
};

// Export all functions
export default {
  // Provider operations
  createServiceProvider,
  getServiceProvider,
  updateServiceProvider,
  completeProfileSetup,
  toggleAvailability,
  
  // Service request operations
  getAvailableRequests,
  getMyServiceRequests,
  acceptServiceRequest,
  ignoreServiceRequest,
  startService,
  completeService,
  
  // Completed services
  getCompletedServices,
  
  // Wallet operations
  getWalletBalance,
  getWalletTransactions,
  addWalletTransaction,
  requestPayout,
  
  // Real-time listeners
  subscribeToAvailableRequests,
  subscribeToMyRequests,
  subscribeToProviderProfile,
  
  // Notifications
  saveFCMToken,
  getNotifications,
  markNotificationAsRead
};
