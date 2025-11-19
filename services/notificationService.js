// Notification Service - Handles all app and push notifications
// Supports local notifications, push notifications, and real-time Firebase listeners

import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { doc, updateDoc, onSnapshot, collection, query, where, orderBy, limit } from 'firebase/firestore';
import { db } from '../config/firebase';

// Configure notification behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

class NotificationService {
  constructor() {
    this.expoPushToken = null;
    this.notificationListener = null;
    this.responseListener = null;
    this.orderListeners = new Map(); // Track active listeners
  }

  // Initialize notification service
  async initialize(userId) {
    try {
      // Request permissions
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      
      if (finalStatus !== 'granted') {
        console.log('❌ Notification permission not granted');
        return false;
      }

      // Get push token for physical device
      if (Device.isDevice) {
        const token = await Notifications.getExpoPushTokenAsync();
        this.expoPushToken = token.data;
        console.log('📱 Expo Push Token:', this.expoPushToken);

        // Save token to Firestore
        if (userId) {
          await this.savePushToken(userId, this.expoPushToken);
        }
      } else {
        console.log('⚠️ Must use physical device for Push Notifications');
      }

      // Configure Android channel
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'default',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#667eea',
        });

        // Create separate channels for different notification types
        await Notifications.setNotificationChannelAsync('new-order', {
          name: 'New Orders',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#10B981',
          sound: 'default',
        });

        await Notifications.setNotificationChannelAsync('service-updates', {
          name: 'Service Updates',
          importance: Notifications.AndroidImportance.DEFAULT,
          vibrationPattern: [0, 250],
          lightColor: '#667eea',
          sound: 'default',
        });

        await Notifications.setNotificationChannelAsync('earnings', {
          name: 'Earnings',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#F59E0B',
          sound: 'default',
        });
      }

      // Set up listeners
      this.setupListeners();

      console.log('✅ Notification service initialized');
      return true;
    } catch (error) {
      console.error('❌ Error initializing notifications:', error);
      return false;
    }
  }

  // Save push token to Firestore
  async savePushToken(userId, token) {
    try {
      const userRef = doc(db, 'serviceProviders', userId);
      await updateDoc(userRef, {
        pushToken: token,
        pushTokenUpdatedAt: new Date(),
      });
      console.log('✅ Push token saved to Firestore');
    } catch (error) {
      console.error('❌ Error saving push token:', error);
    }
  }

  // Set up notification listeners
  setupListeners() {
    // Listener for notifications received while app is foregrounded
    this.notificationListener = Notifications.addNotificationReceivedListener(notification => {
      console.log('📬 Notification received:', notification);
    });

    // Listener for when user taps on notification
    this.responseListener = Notifications.addNotificationResponseReceivedListener(response => {
      console.log('👆 Notification tapped:', response);
      // Handle navigation based on notification data
      const data = response.notification.request.content.data;
      if (data.screen) {
        // You can emit an event here to navigate to specific screen
        // This will be handled in App.js or navigation setup
        global.notificationNavigation = data;
      }
    });
  }

  // Start listening for new orders in real-time
  startOrderListener(providerId, onNewOrder, onOrderUpdate) {
    if (!providerId) return;

    try {
      // Listen for NEW orders (status: pending)
      const newOrdersQuery = query(
        collection(db, 'orders'),
        where('status', '==', 'pending'),
        orderBy('createdAt', 'desc'),
        limit(50)
      );

      const unsubscribeNew = onSnapshot(newOrdersQuery, (snapshot) => {
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added') {
            const order = { id: change.doc.id, ...change.doc.data() };
            console.log('🆕 New order detected:', order.id);
            
            // Show notification for new order
            this.showNewOrderNotification(order);
            
            // Call callback
            if (onNewOrder) onNewOrder(order);
          }
        });
      }, (error) => {
        console.error('❌ Error listening to new orders:', error);
      });

      // Listen for ACCEPTED orders (status: confirmed, serviceProviderId matches)
      const acceptedOrdersQuery = query(
        collection(db, 'orders'),
        where('serviceProviderId', '==', providerId),
        where('status', 'in', ['confirmed', 'in-progress', 'completed']),
        orderBy('updatedAt', 'desc'),
        limit(50)
      );

      const unsubscribeAccepted = onSnapshot(acceptedOrdersQuery, (snapshot) => {
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'modified') {
            const order = { id: change.doc.id, ...change.doc.data() };
            const prevOrder = change.oldIndex >= 0 ? snapshot.docs[change.oldIndex]?.data() : null;
            
            console.log('📝 Order updated:', order.id, order.status);
            
            // Check what changed
            if (prevOrder && prevOrder.status !== order.status) {
              this.handleOrderStatusChange(order, prevOrder.status, order.status);
            }
            
            // Call callback
            if (onOrderUpdate) onOrderUpdate(order);
          }
        });
      }, (error) => {
        console.error('❌ Error listening to accepted orders:', error);
      });

      // Store listeners for cleanup
      this.orderListeners.set(providerId, {
        newOrders: unsubscribeNew,
        acceptedOrders: unsubscribeAccepted,
      });

      console.log('✅ Order listeners started for provider:', providerId);
    } catch (error) {
      console.error('❌ Error starting order listener:', error);
    }
  }

  // Stop order listeners
  stopOrderListener(providerId) {
    const listeners = this.orderListeners.get(providerId);
    if (listeners) {
      if (listeners.newOrders) listeners.newOrders();
      if (listeners.acceptedOrders) listeners.acceptedOrders();
      this.orderListeners.delete(providerId);
      console.log('✅ Order listeners stopped for provider:', providerId);
    }
  }

  // Handle order status changes
  handleOrderStatusChange(order, oldStatus, newStatus) {
    console.log(`🔄 Order ${order.id} status: ${oldStatus} → ${newStatus}`);

    if (newStatus === 'confirmed' && oldStatus === 'pending') {
      // Order was just accepted
      this.showOrderAcceptedNotification(order);
    } else if (newStatus === 'in-progress' && oldStatus === 'confirmed') {
      // Service started
      this.showServiceStartedNotification(order);
    } else if (newStatus === 'completed' && oldStatus === 'in-progress') {
      // Service completed
      this.showServiceCompletedNotification(order);
    } else if (newStatus === 'cancelled') {
      // Service cancelled
      this.showServiceCancelledNotification(order);
    }
  }

  // Show notification for new order
  async showNewOrderNotification(order) {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: '🆕 New Service Request!',
          body: `${order.name || 'Service'} - ₹${order.totalPrice || 0}\n📍 ${this.formatAddress(order.address)}`,
          data: {
            orderId: order.id,
            screen: 'Dashboard',
            tab: 'New',
            type: 'new-order',
          },
          sound: 'default',
          priority: Notifications.AndroidNotificationPriority.HIGH,
          categoryIdentifier: 'new-order',
        },
        trigger: null, // Show immediately
      });
      console.log('✅ New order notification sent');
    } catch (error) {
      console.error('❌ Error showing new order notification:', error);
    }
  }

  // Show notification when order is accepted
  async showOrderAcceptedNotification(order) {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: '✅ Order Accepted',
          body: `You accepted: ${order.name || 'Service'}\n📅 ${order.bookingDate || 'Not scheduled'} at ${order.bookingTime || ''}`,
          data: {
            orderId: order.id,
            screen: 'Dashboard',
            tab: 'Accepted',
            type: 'order-accepted',
          },
          sound: 'default',
          categoryIdentifier: 'service-updates',
        },
        trigger: null,
      });
      console.log('✅ Order accepted notification sent');
    } catch (error) {
      console.error('❌ Error showing order accepted notification:', error);
    }
  }

  // Show notification when service starts
  async showServiceStartedNotification(order) {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: '🚀 Service Started',
          body: `${order.name || 'Service'} is now in progress\n⏱️ Track time and complete when done`,
          data: {
            orderId: order.id,
            screen: 'ServiceTimer',
            type: 'service-started',
          },
          sound: 'default',
          categoryIdentifier: 'service-updates',
        },
        trigger: null,
      });
      console.log('✅ Service started notification sent');
    } catch (error) {
      console.error('❌ Error showing service started notification:', error);
    }
  }

  // Show notification when service is completed
  async showServiceCompletedNotification(order) {
    try {
      const earning = order.totalPrice || order.finalPrice || 0;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: '🎉 Service Completed!',
          body: `You earned ₹${earning} from ${order.name || 'this service'}\n💰 Payment: ${order.paymentMethod || 'COD'}`,
          data: {
            orderId: order.id,
            screen: 'Dashboard',
            tab: 'Completed',
            type: 'service-completed',
            earning: earning,
          },
          sound: 'default',
          priority: Notifications.AndroidNotificationPriority.HIGH,
          categoryIdentifier: 'earnings',
        },
        trigger: null,
      });
      console.log('✅ Service completed notification sent');
    } catch (error) {
      console.error('❌ Error showing service completed notification:', error);
    }
  }

  // Show notification when service is cancelled
  async showServiceCancelledNotification(order) {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: '❌ Service Cancelled',
          body: `${order.name || 'Service'} was cancelled\n${order.cancellationReason ? `Reason: ${order.cancellationReason}` : ''}`,
          data: {
            orderId: order.id,
            screen: 'Dashboard',
            tab: 'Cancelled',
            type: 'service-cancelled',
          },
          sound: 'default',
          categoryIdentifier: 'service-updates',
        },
        trigger: null,
      });
      console.log('✅ Service cancelled notification sent');
    } catch (error) {
      console.error('❌ Error showing service cancelled notification:', error);
    }
  }

  // Show custom notification
  async showCustomNotification(title, body, data = {}) {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          data,
          sound: 'default',
        },
        trigger: null,
      });
      console.log('✅ Custom notification sent');
    } catch (error) {
      console.error('❌ Error showing custom notification:', error);
    }
  }

  // Format address for display
  formatAddress(address) {
    if (!address) return 'Location not provided';
    if (typeof address === 'string') return address;
    if (typeof address === 'object') {
      return `${address.houseNumber || ''} ${address.streetAddress || ''}, ${address.city || ''}, ${address.state || ''}`.trim();
    }
    return 'Location not provided';
  }

  // Clear all notifications
  async clearAllNotifications() {
    try {
      await Notifications.dismissAllNotificationsAsync();
      console.log('✅ All notifications cleared');
    } catch (error) {
      console.error('❌ Error clearing notifications:', error);
    }
  }

  // Get notification badge count
  async getBadgeCount() {
    try {
      return await Notifications.getBadgeCountAsync();
    } catch (error) {
      console.error('❌ Error getting badge count:', error);
      return 0;
    }
  }

  // Set notification badge count
  async setBadgeCount(count) {
    try {
      await Notifications.setBadgeCountAsync(count);
    } catch (error) {
      console.error('❌ Error setting badge count:', error);
    }
  }

  // ============================================
  // TARGETED & BROADCAST NOTIFICATIONS
  // ============================================

  /**
   * Send push notification to specific service provider
   * @param {string} providerId - Service provider's Firebase UID
   * @param {object} notificationData - Notification details
   * @param {string} notificationData.title - Notification title
   * @param {string} notificationData.body - Notification body
   * @param {object} notificationData.data - Extra data to include
   */
  async sendToSpecificProvider(providerId, { title, body, data = {} }) {
    try {
      // Get provider's push token from Firebase
      const providerDoc = await getDoc(doc(db, 'serviceProviders', providerId));
      
      if (!providerDoc.exists()) {
        console.log('⚠️ Provider not found:', providerId);
        return { success: false, error: 'Provider not found' };
      }

      const providerData = providerDoc.data();
      const pushToken = providerData.expoPushToken;

      if (!pushToken) {
        console.log('⚠️ Provider has no push token:', providerId);
        return { success: false, error: 'No push token' };
      }

      // Send push notification via Expo Push API
      const message = {
        to: pushToken,
        sound: 'default',
        title: title,
        body: body,
        data: data,
        badge: 1,
      };

      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Accept-encoding': 'gzip, deflate',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(message),
      });

      const result = await response.json();
      
      if (result.data && result.data[0].status === 'ok') {
        console.log('✅ Notification sent to provider:', providerId);
        return { success: true, ticketId: result.data[0].id };
      } else {
        console.error('❌ Failed to send notification:', result);
        return { success: false, error: result };
      }
    } catch (error) {
      console.error('❌ Error sending notification to provider:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Send push notification to all service providers
   * @param {object} notificationData - Notification details
   * @param {string} notificationData.title - Notification title
   * @param {string} notificationData.body - Notification body
   * @param {object} notificationData.data - Extra data to include
   * @param {object} filters - Optional filters for targeting
   * @param {string} filters.city - Filter by city
   * @param {string} filters.service - Filter by service type
   * @param {boolean} filters.available - Filter by availability
   */
  async broadcastToAllProviders({ title, body, data = {} }, filters = {}) {
    try {
      console.log('📢 Broadcasting notification to all providers...');
      
      // Query service providers from Firebase
      let providersQuery = collection(db, 'serviceProviders');
      const providersSnapshot = await getDocs(providersQuery);

      if (providersSnapshot.empty) {
        console.log('⚠️ No service providers found');
        return { success: false, error: 'No providers found' };
      }

      const messages = [];
      const providerIds = [];
      
      // Collect all push tokens
      providersSnapshot.forEach((doc) => {
        const providerData = doc.data();
        const pushToken = providerData.expoPushToken;

        // Apply filters if provided
        let shouldInclude = true;

        if (filters.city && providerData.city !== filters.city) {
          shouldInclude = false;
        }

        if (filters.service && !providerData.services?.includes(filters.service)) {
          shouldInclude = false;
        }

        if (filters.available !== undefined && providerData.available !== filters.available) {
          shouldInclude = false;
        }

        if (shouldInclude && pushToken) {
          messages.push({
            to: pushToken,
            sound: 'default',
            title: title,
            body: body,
            data: data,
            badge: 1,
          });
          providerIds.push(doc.id);
        }
      });

      if (messages.length === 0) {
        console.log('⚠️ No providers with push tokens found');
        return { success: false, error: 'No push tokens available' };
      }

      console.log(`📤 Sending to ${messages.length} providers...`);

      // Send notifications in batches (Expo recommends batches of 100)
      const batchSize = 100;
      const results = [];

      for (let i = 0; i < messages.length; i += batchSize) {
        const batch = messages.slice(i, i + batchSize);
        
        const response = await fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Accept-encoding': 'gzip, deflate',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(batch),
        });

        const result = await response.json();
        results.push(result);
      }

      console.log('✅ Broadcast complete. Sent to providers:', providerIds);
      
      return {
        success: true,
        sentCount: messages.length,
        providerIds: providerIds,
        results: results,
      };
    } catch (error) {
      console.error('❌ Error broadcasting notification:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Send push notification to multiple specific providers
   * @param {string[]} providerIds - Array of provider Firebase UIDs
   * @param {object} notificationData - Notification details
   */
  async sendToMultipleProviders(providerIds, { title, body, data = {} }) {
    try {
      console.log(`📤 Sending notification to ${providerIds.length} providers...`);
      
      const messages = [];
      const validProviderIds = [];

      // Get push tokens for all providers
      for (const providerId of providerIds) {
        const providerDoc = await getDoc(doc(db, 'serviceProviders', providerId));
        
        if (providerDoc.exists()) {
          const providerData = providerDoc.data();
          const pushToken = providerData.expoPushToken;

          if (pushToken) {
            messages.push({
              to: pushToken,
              sound: 'default',
              title: title,
              body: body,
              data: data,
              badge: 1,
            });
            validProviderIds.push(providerId);
          }
        }
      }

      if (messages.length === 0) {
        console.log('⚠️ No valid push tokens found');
        return { success: false, error: 'No valid push tokens' };
      }

      // Send notifications
      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Accept-encoding': 'gzip, deflate',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(messages),
      });

      const result = await response.json();
      
      console.log(`✅ Sent to ${messages.length} providers`);
      
      return {
        success: true,
        sentCount: messages.length,
        providerIds: validProviderIds,
        result: result,
      };
    } catch (error) {
      console.error('❌ Error sending to multiple providers:', error);
      return { success: false, error: error.message };
    }
  }

  // Cleanup
  cleanup() {
    if (this.notificationListener) {
      Notifications.removeNotificationSubscription(this.notificationListener);
    }
    if (this.responseListener) {
      Notifications.removeNotificationSubscription(this.responseListener);
    }
    // Stop all order listeners
    this.orderListeners.forEach((listeners, providerId) => {
      this.stopOrderListener(providerId);
    });
    console.log('✅ Notification service cleaned up');
  }
}

// Export singleton instance
export default new NotificationService();
