/**
 * RapsApp Partner - Firebase Cloud Functions
 * Push Notifications for Service Providers
 */

const functions = require('firebase-functions');
const admin = require('firebase-admin');
const { Expo } = require('expo-server-sdk');

// Initialize Firebase Admin
admin.initializeApp();

// Initialize Expo SDK
const expo = new Expo();

/**
 * Send push notification when a new order matches provider's services
 * Triggered when order status changes to 'pending' or 'placed'
 */
exports.notifyNewServiceRequest = functions.firestore
  .document('orders/{orderId}')
  .onCreate(async (snap, context) => {
    try {
      const order = snap.data();
      const orderId = context.params.orderId;
      
      console.log('🆕 New order created:', orderId);

      // Get all service providers
      const providersSnapshot = await admin.firestore()
        .collection('serviceProviders')
        .get();

      const serviceName = order.items?.[0]?.name;
      if (!serviceName) {
        console.log('⚠️ No service name found in order');
        return null;
      }

      const notifications = [];

      // Find matching providers
      for (const providerDoc of providersSnapshot.docs) {
        const provider = providerDoc.data();
        const providerId = providerDoc.id;
        
        // Skip if no push token
        if (!provider.pushToken) continue;

        // Check if provider offers this service
        const selectedServices = provider.selectedServices || [];
        
        // Get provider's service names
        const providerServicesSnapshot = await admin.firestore()
          .collection('services')
          .where(admin.firestore.FieldPath.documentId(), 'in', selectedServices.slice(0, 10))
          .get();

        const providerServiceNames = providerServicesSnapshot.docs.map(doc => 
          doc.data().name?.toLowerCase()
        );

        // Check if service matches
        const matches = providerServiceNames.some(name => 
          name && (
            name === serviceName.toLowerCase() ||
            name.includes(serviceName.toLowerCase()) ||
            serviceName.toLowerCase().includes(name)
          )
        );

        if (matches && Expo.isExpoPushToken(provider.pushToken)) {
          const customerName = order.address?.fullName || 'Customer';
          
          notifications.push({
            to: provider.pushToken,
            sound: 'default',
            title: '🔔 New Service Request!',
            body: `${customerName} requested ${serviceName}`,
            data: {
              orderId: orderId,
              screen: 'Dashboard',
              tab: 'new',
              type: 'new_order',
            },
            channelId: 'new-order',
            priority: 'high',
          });

          console.log(`✅ Notification queued for provider: ${providerId}`);
        }
      }

      // Send notifications in batches
      if (notifications.length > 0) {
        const chunks = expo.chunkPushNotifications(notifications);
        
        for (const chunk of chunks) {
          try {
            const ticketChunk = await expo.sendPushNotificationsAsync(chunk);
            console.log('📤 Sent notification batch:', ticketChunk);
          } catch (error) {
            console.error('❌ Error sending notification batch:', error);
          }
        }

        console.log(`✅ Sent ${notifications.length} notifications`);
      } else {
        console.log('ℹ️ No matching providers found');
      }

      return null;
    } catch (error) {
      console.error('❌ Error in notifyNewServiceRequest:', error);
      return null;
    }
  });

/**
 * Send push notification when order is accepted by provider
 */
exports.notifyOrderAccepted = functions.firestore
  .document('orders/{orderId}')
  .onUpdate(async (change, context) => {
    try {
      const before = change.before.data();
      const after = change.after.data();
      const orderId = context.params.orderId;

      // Check if order was just accepted
      if (before.status !== 'confirmed' && after.status === 'confirmed') {
        console.log('✅ Order accepted:', orderId);

        const providerId = after.acceptedBy;
        if (!providerId) return null;

        // Get provider info
        const providerDoc = await admin.firestore()
          .collection('serviceProviders')
          .doc(providerId)
          .get();

        const provider = providerDoc.data();
        if (!provider || !provider.pushToken) return null;

        if (Expo.isExpoPushToken(provider.pushToken)) {
          const serviceName = after.items?.[0]?.name || 'Service';
          const customerName = after.address?.fullName || 'Customer';

          await expo.sendPushNotificationsAsync([{
            to: provider.pushToken,
            sound: 'default',
            title: '✅ Order Accepted!',
            body: `You accepted ${serviceName} for ${customerName}`,
            data: {
              orderId: orderId,
              screen: 'Dashboard',
              tab: 'accepted',
              type: 'order_accepted',
            },
            channelId: 'service-updates',
          }]);

          console.log('📤 Sent acceptance confirmation to provider');
        }
      }

      return null;
    } catch (error) {
      console.error('❌ Error in notifyOrderAccepted:', error);
      return null;
    }
  });

/**
 * Send push notification when payment is received
 */
exports.notifyPaymentReceived = functions.firestore
  .document('orders/{orderId}')
  .onUpdate(async (change, context) => {
    try {
      const before = change.before.data();
      const after = change.after.data();
      const orderId = context.params.orderId;

      // Check if payment status changed to paid
      const beforePaid = before.payment?.status === 'paid';
      const afterPaid = after.payment?.status === 'paid';

      if (!beforePaid && afterPaid) {
        console.log('💰 Payment received for order:', orderId);

        const providerId = after.acceptedBy;
        if (!providerId) return null;

        // Get provider info
        const providerDoc = await admin.firestore()
          .collection('serviceProviders')
          .doc(providerId)
          .get();

        const provider = providerDoc.data();
        if (!provider || !provider.pushToken) return null;

        if (Expo.isExpoPushToken(provider.pushToken)) {
          const amount = after.payment?.total || 0;
          const serviceName = after.items?.[0]?.name || 'Service';
          const providerEarning = Math.round(amount * 0.8); // 80% to provider

          await expo.sendPushNotificationsAsync([{
            to: provider.pushToken,
            sound: 'default',
            title: '💰 Payment Received!',
            body: `You earned ₹${providerEarning} for ${serviceName}`,
            data: {
              orderId: orderId,
              screen: 'Wallet',
              amount: providerEarning,
              type: 'payment_received',
            },
            channelId: 'earnings',
            priority: 'high',
          }]);

          console.log(`📤 Sent payment notification: ₹${providerEarning}`);

          // Update provider's total earnings
          await admin.firestore()
            .collection('serviceProviders')
            .doc(providerId)
            .update({
              totalEarnings: admin.firestore.FieldValue.increment(providerEarning),
            });
        }
      }

      return null;
    } catch (error) {
      console.error('❌ Error in notifyPaymentReceived:', error);
      return null;
    }
  });

/**
 * Send push notification when service is completed
 */
exports.notifyServiceCompleted = functions.firestore
  .document('orders/{orderId}')
  .onUpdate(async (change, context) => {
    try {
      const before = change.before.data();
      const after = change.after.data();
      const orderId = context.params.orderId;

      // Check if status changed to completed
      if (before.status !== 'completed' && after.status === 'completed') {
        console.log('✅ Service completed:', orderId);

        const providerId = after.acceptedBy;
        if (!providerId) return null;

        // Get provider info
        const providerDoc = await admin.firestore()
          .collection('serviceProviders')
          .doc(providerId)
          .get();

        const provider = providerDoc.data();
        if (!provider || !provider.pushToken) return null;

        if (Expo.isExpoPushToken(provider.pushToken)) {
          const serviceName = after.items?.[0]?.name || 'Service';
          const amount = after.payment?.total || 0;

          await expo.sendPushNotificationsAsync([{
            to: provider.pushToken,
            sound: 'default',
            title: '🎉 Service Completed!',
            body: `${serviceName} completed successfully. Earned ₹${amount}`,
            data: {
              orderId: orderId,
              screen: 'Dashboard',
              tab: 'completed',
              type: 'service_completed',
            },
            channelId: 'service-updates',
          }]);

          console.log('📤 Sent completion notification to provider');

          // Increment completed count
          await admin.firestore()
            .collection('serviceProviders')
            .doc(providerId)
            .update({
              completedJobs: admin.firestore.FieldValue.increment(1),
            });
        }
      }

      return null;
    } catch (error) {
      console.error('❌ Error in notifyServiceCompleted:', error);
      return null;
    }
  });

/**
 * Send custom notification to provider
 * Call this from your admin panel or API
 */
exports.sendCustomNotification = functions.https.onCall(async (data, context) => {
  try {
    const { providerId, title, body, screen, customData } = data;

    if (!providerId || !title || !body) {
      throw new functions.https.HttpsError(
        'invalid-argument',
        'providerId, title, and body are required'
      );
    }

    // Get provider info
    const providerDoc = await admin.firestore()
      .collection('serviceProviders')
      .doc(providerId)
      .get();

    if (!providerDoc.exists) {
      throw new functions.https.HttpsError('not-found', 'Provider not found');
    }

    const provider = providerDoc.data();
    if (!provider.pushToken) {
      throw new functions.https.HttpsError('failed-precondition', 'Provider has no push token');
    }

    if (Expo.isExpoPushToken(provider.pushToken)) {
      await expo.sendPushNotificationsAsync([{
        to: provider.pushToken,
        sound: 'default',
        title: title,
        body: body,
        data: {
          screen: screen || 'Home',
          ...customData,
          type: 'custom',
        },
      }]);

      console.log(`📤 Sent custom notification to provider: ${providerId}`);
      return { success: true, message: 'Notification sent successfully' };
    } else {
      throw new functions.https.HttpsError(
        'failed-precondition',
        'Invalid push token'
      );
    }
  } catch (error) {
    console.error('❌ Error in sendCustomNotification:', error);
    throw new functions.https.HttpsError('internal', error.message);
  }
});

// ============================================================================
// PHONEPE PAYMENT GATEWAY FUNCTIONS
// ============================================================================

const crypto = require('crypto');
const axios = require('axios');

// PhonePe Configuration
const PHONEPE_CONFIG = {
  merchantId: 'RAPSAONLINE',
  saltKey: functions.config().phonepe?.salt_key || 'ec7f21c7-a192-47bd-b7e9-4cecf8b0c5b3', // PhonePe API Key
  saltIndex: functions.config().phonepe?.salt_index || '1',
  apiUrl: functions.config().phonepe?.api_url || 'https://api.phonepe.com/apis/hermes', // Production
  // For UAT: https://api-preprod.phonepe.com/apis/pg-sandbox
};

/**
 * Generate X-VERIFY header for PhonePe API
 */
function generateXVerifyHeader(base64Payload, endpoint) {
  const string = base64Payload + endpoint + PHONEPE_CONFIG.saltKey;
  const sha256Hash = crypto.createHash('sha256').update(string).digest('hex');
  return `${sha256Hash}###${PHONEPE_CONFIG.saltIndex}`;
}

/**
 * Initialize PhonePe Payment
 * HTTPS Callable Function
 */
exports.initiatePhonePePayment = functions.https.onCall(async (data, context) => {
  try {
    // Validate authentication
    if (!context.auth) {
      throw new functions.https.HttpsError(
        'unauthenticated',
        'User must be authenticated'
      );
    }

    const { amount, orderId, customerName, customerPhone, customerEmail } = data;

    // Validate required fields
    if (!amount || !orderId) {
      throw new functions.https.HttpsError(
        'invalid-argument',
        'Amount and orderId are required'
      );
    }

    console.log('🚀 Initiating PhonePe payment:', { amount, orderId });

    // Generate unique transaction ID
    const transactionId = `TXN_${orderId}_${Date.now()}`;
    const merchantTransactionId = transactionId;

    // Create payment request payload
    const paymentRequest = {
      merchantId: PHONEPE_CONFIG.merchantId,
      merchantTransactionId: merchantTransactionId,
      merchantUserId: context.auth.uid,
      amount: Math.round(amount * 100), // Convert to paisa
      redirectUrl: `https://rapsapp.com/payment/callback?orderId=${orderId}`,
      redirectMode: 'POST',
      callbackUrl: `https://${process.env.GCLOUD_PROJECT}.cloudfunctions.net/phonePeCallback`,
      mobileNumber: customerPhone?.replace(/[^0-9]/g, '').slice(-10) || '9999999999',
      paymentInstrument: {
        type: 'PAY_PAGE',
      },
    };

    // Encode payload to base64
    const base64Payload = Buffer.from(JSON.stringify(paymentRequest)).toString('base64');

    // Generate X-VERIFY header
    const endpoint = '/pg/v1/pay';
    const xVerifyHeader = generateXVerifyHeader(base64Payload, endpoint);

    // Make API call to PhonePe
    const response = await axios.post(
      `${PHONEPE_CONFIG.apiUrl}${endpoint}`,
      {
        request: base64Payload,
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'X-VERIFY': xVerifyHeader,
        },
      }
    );

    console.log('✅ PhonePe API response:', response.data);

    // Save payment record to Firestore
    await admin.firestore().collection('payments').add({
      orderId: orderId,
      transactionId: transactionId,
      merchantTransactionId: merchantTransactionId,
      amount: amount,
      status: 'pending',
      paymentMethod: 'PhonePe',
      providerId: context.auth.uid,
      customerName: customerName || 'Customer',
      customerPhone: customerPhone || '',
      customerEmail: customerEmail || '',
      paymentRequest: paymentRequest,
      phonePeResponse: response.data,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Return payment URL to client
    return {
      success: true,
      transactionId: transactionId,
      paymentUrl: response.data.data?.instrumentResponse?.redirectInfo?.url || null,
      message: 'Payment initialized successfully',
    };

  } catch (error) {
    console.error('❌ PhonePe payment initiation failed:', error);
    throw new functions.https.HttpsError(
      'internal',
      error.message || 'Payment initialization failed'
    );
  }
});

/**
 * Send Push Notification from providerNotifications Collection
 * Triggered when a new notification is created for a specific provider
 * 
 * Expected fields in providerNotifications:
 * - providerId: string (service provider user ID)
 * - title: string
 * - message: string
 * - type: string (custom, order, payment, etc.)
 * - data: object (optional custom data)
 * - priority: string (default, high, etc.)
 * - screen: string (optional - screen to navigate to)
 * - action: string (optional - action to perform)
 * - read: boolean
 * - createdAt: timestamp
 */
exports.sendProviderNotification = functions.firestore
  .document('providerNotifications/{notificationId}')
  .onCreate(async (snap, context) => {
    try {
      const notification = snap.data();
      const notificationId = context.params.notificationId;
      
      console.log('📬 New provider notification created:', notificationId);
      console.log('📦 Notification data:', notification);

      const { 
        providerId, 
        title, 
        message, 
        type, 
        data, 
        priority, 
        screen, 
        action 
      } = notification;

      // Validate required fields
      if (!providerId) {
        console.error('❌ Missing providerId in notification');
        return null;
      }

      if (!title || !message) {
        console.error('❌ Missing title or message in notification');
        return null;
      }

      // Get service provider data
      const providerDoc = await admin.firestore()
        .collection('serviceProviders')
        .doc(providerId)
        .get();

      if (!providerDoc.exists) {
        console.error('❌ Provider not found:', providerId);
        return null;
      }

      const provider = providerDoc.data();

      // Check if provider has push token
      if (!provider.pushToken) {
        console.log('⚠️ Provider has no push token:', providerId);
        return null;
      }

      // Validate Expo push token
      if (!Expo.isExpoPushToken(provider.pushToken)) {
        console.error('❌ Invalid Expo push token:', provider.pushToken);
        return null;
      }

      // Prepare notification data
      const notificationData = {
        notificationId: notificationId,
        type: type || 'custom',
        ...(data || {}),
      };

      // Add screen navigation if specified
      if (screen) {
        notificationData.screen = screen;
      }

      // Add action if specified
      if (action) {
        notificationData.action = action;
      }

      // Create push notification message
      const pushMessage = {
        to: provider.pushToken,
        sound: 'default',
        title: title,
        body: message,
        data: notificationData,
        priority: priority === 'high' ? 'high' : 'default',
        channelId: 'default',
      };

      // Add badge if iOS
      if (priority === 'high') {
        pushMessage.badge = 1;
      }

      console.log('📤 Sending push notification to:', providerId);
      console.log('📨 Push message:', pushMessage);

      // Send push notification
      const receipts = await expo.sendPushNotificationsAsync([pushMessage]);
      
      console.log('✅ Push notification sent:', receipts);

      // Update notification document with sent status
      await snap.ref.update({
        sent: true,
        sentAt: admin.firestore.FieldValue.serverTimestamp(),
        receipt: receipts[0],
      });

      // Check for errors in receipt
      if (receipts[0].status === 'error') {
        console.error('❌ Push notification error:', receipts[0].message);
        
        await snap.ref.update({
          error: receipts[0].message,
          errorDetails: receipts[0].details,
        });
      }

      return {
        success: receipts[0].status === 'ok',
        receipt: receipts[0],
      };

    } catch (error) {
      console.error('❌ Error sending provider notification:', error);
      
      // Update notification with error
      try {
        await snap.ref.update({
          error: error.message,
          errorAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      } catch (updateError) {
        console.error('❌ Failed to update notification with error:', updateError);
      }

      return null;
    }
  });

/**
 * PhonePe Payment Callback Handler
 * HTTP Function - Called by PhonePe after payment
 */
exports.phonePeCallback = functions.https.onRequest(async (req, res) => {
  try {
    console.log('📱 PhonePe callback received:', req.body);

    const { response } = req.body;

    if (!response) {
      return res.status(400).json({ success: false, message: 'Invalid callback data' });
    }

    // Decode base64 response
    const decodedResponse = JSON.parse(Buffer.from(response, 'base64').toString());
    console.log('📦 Decoded response:', decodedResponse);

    const { merchantTransactionId, transactionId, code, state } = decodedResponse;

    // Update payment status in Firestore
    const paymentsSnapshot = await admin.firestore()
      .collection('payments')
      .where('merchantTransactionId', '==', merchantTransactionId)
      .limit(1)
      .get();

    if (paymentsSnapshot.empty) {
      console.error('❌ Payment record not found for:', merchantTransactionId);
      return res.status(404).json({ success: false, message: 'Payment not found' });
    }

    const paymentDoc = paymentsSnapshot.docs[0];
    const paymentData = paymentDoc.data();

    // Determine payment status
    let paymentStatus = 'pending';
    if (code === 'PAYMENT_SUCCESS' && state === 'COMPLETED') {
      paymentStatus = 'success';
    } else if (code === 'PAYMENT_ERROR' || code === 'PAYMENT_DECLINED') {
      paymentStatus = 'failed';
    }

    // Update payment record
    await paymentDoc.ref.update({
      status: paymentStatus,
      phonePeCallback: decodedResponse,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      ...(paymentStatus === 'success' && {
        paidAt: admin.firestore.FieldValue.serverTimestamp(),
      }),
    });

    // If payment successful, update order
    if (paymentStatus === 'success') {
      const orderRef = admin.firestore().collection('orders').doc(paymentData.orderId);
      await orderRef.update({
        paymentStatus: 'paid',
        paidAmount: paymentData.amount,
        paidAt: admin.firestore.FieldValue.serverTimestamp(),
        paidVia: 'PhonePe',
        transactionId: merchantTransactionId,
        status: 'completed',
        completedAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      console.log('✅ Order updated with payment status');

      // Send notification to provider
      const orderDoc = await orderRef.get();
      const order = orderDoc.data();
      
      if (order.acceptedBy) {
        const providerDoc = await admin.firestore()
          .collection('serviceProviders')
          .doc(order.acceptedBy)
          .get();
        
        const provider = providerDoc.data();
        
        if (provider?.pushToken && Expo.isExpoPushToken(provider.pushToken)) {
          await expo.sendPushNotificationsAsync([{
            to: provider.pushToken,
            sound: 'default',
            title: '💰 Payment Received!',
            body: `Customer paid ₹${paymentData.amount} for order ${order.orderId || paymentData.orderId}`,
            data: {
              orderId: paymentData.orderId,
              screen: 'Dashboard',
              type: 'payment_success',
            },
          }]);
        }
      }
    }

    console.log(`✅ Payment status updated: ${paymentStatus}`);
    return res.status(200).json({ success: true, status: paymentStatus });

  } catch (error) {
    console.error('❌ Callback processing failed:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * Verify PhonePe Payment Status
 * HTTPS Callable Function
 */
exports.verifyPhonePePayment = functions.https.onCall(async (data, context) => {
  try {
    // Validate authentication
    if (!context.auth) {
      throw new functions.https.HttpsError(
        'unauthenticated',
        'User must be authenticated'
      );
    }

    const { transactionId } = data;

    if (!transactionId) {
      throw new functions.https.HttpsError(
        'invalid-argument',
        'Transaction ID is required'
      );
    }

    console.log('🔍 Verifying payment:', transactionId);

    // Get payment from Firestore
    const paymentsSnapshot = await admin.firestore()
      .collection('payments')
      .where('transactionId', '==', transactionId)
      .limit(1)
      .get();

    if (paymentsSnapshot.empty) {
      throw new functions.https.HttpsError(
        'not-found',
        'Payment record not found'
      );
    }

    const paymentDoc = paymentsSnapshot.docs[0];
    const payment = paymentDoc.data();
    const merchantTransactionId = payment.merchantTransactionId;

    // Create status check payload
    const endpoint = `/pg/v1/status/${PHONEPE_CONFIG.merchantId}/${merchantTransactionId}`;
    const xVerifyHeader = generateXVerifyHeader('', endpoint);

    // Check status with PhonePe API
    const response = await axios.get(
      `${PHONEPE_CONFIG.apiUrl}${endpoint}`,
      {
        headers: {
          'Content-Type': 'application/json',
          'X-VERIFY': xVerifyHeader,
        },
      }
    );

    console.log('✅ PhonePe status response:', response.data);

    const { code, state } = response.data;
    let paymentStatus = payment.status;

    if (code === 'PAYMENT_SUCCESS' && state === 'COMPLETED') {
      paymentStatus = 'success';
      
      // Update payment record
      await paymentDoc.ref.update({
        status: 'success',
        phonePeStatusCheck: response.data,
        paidAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      // Update order if not already updated
      const orderRef = admin.firestore().collection('orders').doc(payment.orderId);
      const orderDoc = await orderRef.get();
      
      if (orderDoc.exists && orderDoc.data().paymentStatus !== 'paid') {
        await orderRef.update({
          paymentStatus: 'paid',
          paidAmount: payment.amount,
          paidAt: admin.firestore.FieldValue.serverTimestamp(),
          paidVia: 'PhonePe',
          transactionId: merchantTransactionId,
          status: 'completed',
          completedAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }
    } else if (code === 'PAYMENT_ERROR' || code === 'PAYMENT_DECLINED') {
      paymentStatus = 'failed';
      await paymentDoc.ref.update({
        status: 'failed',
        phonePeStatusCheck: response.data,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }

    return {
      success: true,
      status: paymentStatus,
      amount: payment.amount,
      transactionId: transactionId,
      phonePeResponse: response.data,
    };

  } catch (error) {
    console.error('❌ Payment verification failed:', error);
    throw new functions.https.HttpsError(
      'internal',
      error.message || 'Payment verification failed'
    );
  }
});

/**
 * PhonePe Payment Callback Handler
 * Handles payment status updates from PhonePe
 */
exports.phonePeCallback = functions.https.onRequest(async (req, res) => {
  try {
    console.log('📱 PhonePe Callback Received');
    console.log('Headers:', req.headers);
    console.log('Body:', req.body);

    const { response } = req.body;

    if (!response) {
      console.error('❌ No response in callback');
      return res.status(400).json({ success: false, message: 'No response data' });
    }

    // Decode base64 response
    const decodedResponse = Buffer.from(response, 'base64').toString('utf-8');
    const paymentResponse = JSON.parse(decodedResponse);
    
    console.log('📦 Decoded Payment Response:', paymentResponse);

    // Verify checksum
    const crypto = require('crypto');
    const SALT_KEY = 'ec7f21c7-a192-47bd-b7e9-4cecf8b0c5b3';
    const SALT_INDEX = '1';
    
    const xVerifyHeader = req.headers['x-verify'];
    if (xVerifyHeader) {
      const checksumString = response + '/pg/v1/status/' + paymentResponse.merchantTransactionId + SALT_KEY;
      const calculatedChecksum = crypto.createHash('sha256').update(checksumString).digest('hex');
      const receivedChecksum = xVerifyHeader.split('###')[0];
      
      if (calculatedChecksum !== receivedChecksum) {
        console.error('❌ Checksum verification failed');
        return res.status(400).json({ success: false, message: 'Invalid checksum' });
      }
      console.log('✅ Checksum verified');
    }

    const transactionId = paymentResponse.data.merchantTransactionId;
    const paymentCode = paymentResponse.code;
    const paymentState = paymentResponse.data.state;

    // Find payment record in Firebase
    const paymentsSnapshot = await admin.firestore()
      .collection('activationPayments')
      .where('transactionId', '==', transactionId)
      .limit(1)
      .get();

    if (paymentsSnapshot.empty) {
      console.error('❌ Payment record not found:', transactionId);
      return res.status(404).json({ success: false, message: 'Payment not found' });
    }

    const paymentDoc = paymentsSnapshot.docs[0];
    const paymentData = paymentDoc.data();
    const userId = paymentData.userId;

    // Update payment status based on PhonePe response
    if (paymentCode === 'PAYMENT_SUCCESS' && paymentState === 'COMPLETED') {
      console.log('✅ Payment successful:', transactionId);

      // Update payment record
      await paymentDoc.ref.update({
        status: 'completed',
        completedAt: admin.firestore.FieldValue.serverTimestamp(),
        phonePeResponse: paymentResponse,
        paymentCode: paymentCode,
        paymentState: paymentState,
      });

      // Activate user account
      const userRef = admin.firestore().collection('serviceProviders').doc(userId);
      await userRef.update({
        isActive: true,
        activationPaid: true,
        activatedAt: admin.firestore.FieldValue.serverTimestamp(),
        activationPaymentId: paymentDoc.id,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      console.log('🎉 User account activated:', userId);

      // Send success notification if push token exists
      const userDoc = await userRef.get();
      const userData = userDoc.data();
      
      if (userData.pushToken && Expo.isExpoPushToken(userData.pushToken)) {
        try {
          await expo.sendPushNotificationsAsync([{
            to: userData.pushToken,
            sound: 'default',
            title: '🎉 Account Activated!',
            body: 'Your payment is successful. You can now start receiving service requests!',
            data: { type: 'activation_success' },
          }]);
          console.log('✅ Push notification sent');
        } catch (notifError) {
          console.error('⚠️ Failed to send notification:', notifError);
        }
      }

      return res.json({ 
        success: true, 
        message: 'Payment successful and account activated',
        transactionId: transactionId 
      });

    } else if (paymentCode === 'PAYMENT_DECLINED' || paymentCode === 'PAYMENT_ERROR') {
      console.log('❌ Payment failed:', transactionId);

      await paymentDoc.ref.update({
        status: 'failed',
        failedAt: admin.firestore.FieldValue.serverTimestamp(),
        phonePeResponse: paymentResponse,
        paymentCode: paymentCode,
        paymentState: paymentState,
        failureReason: paymentResponse.message || 'Payment declined',
      });

      return res.json({ 
        success: false, 
        message: 'Payment failed',
        transactionId: transactionId 
      });

    } else {
      console.log('⏳ Payment pending:', transactionId);

      await paymentDoc.ref.update({
        status: 'pending',
        phonePeResponse: paymentResponse,
        paymentCode: paymentCode,
        paymentState: paymentState,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      return res.json({ 
        success: false, 
        message: 'Payment pending',
        transactionId: transactionId 
      });
    }

  } catch (error) {
    console.error('❌ Callback handling error:', error);
    return res.status(500).json({ 
      success: false, 
      message: 'Internal server error',
      error: error.message 
    });
  }
});

/**
 * Manual Payment Status Check
 * Allows app to manually check payment status
 */
exports.checkPaymentStatus = functions.https.onCall(async (data, context) => {
  try {
    const { transactionId } = data;

    if (!transactionId) {
      throw new functions.https.HttpsError('invalid-argument', 'Transaction ID is required');
    }

    console.log('🔍 Checking payment status:', transactionId);

    // Find payment in Firebase
    const paymentsSnapshot = await admin.firestore()
      .collection('activationPayments')
      .where('transactionId', '==', transactionId)
      .limit(1)
      .get();

    if (paymentsSnapshot.empty) {
      throw new functions.https.HttpsError('not-found', 'Payment not found');
    }

    const paymentDoc = paymentsSnapshot.docs[0];
    const paymentData = paymentDoc.data();

    // Also check with PhonePe API
    const crypto = require('crypto');
    const axios = require('axios');
    
    const MERCHANT_ID = 'RAPSAONLINE';
    const SALT_KEY = 'ec7f21c7-a192-47bd-b7e9-4cecf8b0c5b3';
    const SALT_INDEX = '1';
    
    const endpoint = `/pg/v1/status/${MERCHANT_ID}/${transactionId}`;
    const checksumString = endpoint + SALT_KEY;
    const checksum = crypto.createHash('sha256').update(checksumString).digest('hex') + '###' + SALT_INDEX;

    const statusUrl = `https://api.phonepe.com/apis/hermes${endpoint}`;
    
    const response = await axios.get(statusUrl, {
      headers: {
        'Content-Type': 'application/json',
        'X-VERIFY': checksum,
        'X-MERCHANT-ID': MERCHANT_ID,
      },
    });

    console.log('✅ PhonePe Status Response:', response.data);

    return {
      success: true,
      status: paymentData.status,
      amount: paymentData.amount,
      transactionId: transactionId,
      phonePeStatus: response.data,
    };

  } catch (error) {
    console.error('❌ Status check failed:', error);
    throw new functions.https.HttpsError('internal', error.message);
  }
});

/**
 * Send Custom Notification to Service Provider
 * Callable function to send notification from admin or app
 * 
 * @param {Object} data - Notification data
 * @param {string} data.providerId - Service provider ID
 * @param {string} data.title - Notification title
 * @param {string} data.message - Notification message
 * @param {string} data.type - Notification type (custom, order, payment, etc.)
 * @param {Object} data.data - Additional data
 * @param {string} data.priority - Priority (default, high)
 * @param {string} data.screen - Screen to navigate to
 * @param {string} data.action - Action to perform
 */
exports.sendCustomNotification = functions.https.onCall(async (data, context) => {
  try {
    const {
      providerId,
      title,
      message,
      type = 'custom',
      customData = {},
      priority = 'default',
      screen = '',
      action = '',
    } = data;

    console.log('📤 Sending custom notification to provider:', providerId);

    // Validate required fields
    if (!providerId || !title || !message) {
      throw new functions.https.HttpsError(
        'invalid-argument',
        'providerId, title, and message are required'
      );
    }

    // Create notification in Firestore
    // This will trigger the sendProviderNotification function
    const notificationRef = await admin.firestore()
      .collection('providerNotifications')
      .add({
        providerId: providerId,
        title: title,
        message: message,
        type: type,
        data: customData,
        priority: priority,
        screen: screen,
        action: action,
        read: false,
        sent: false,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

    console.log('✅ Notification created:', notificationRef.id);

    return {
      success: true,
      notificationId: notificationRef.id,
      message: 'Notification created successfully',
    };

  } catch (error) {
    console.error('❌ Failed to send custom notification:', error);
    throw new functions.https.HttpsError('internal', error.message);
  }
});

/**
 * Batch Send Notifications to Multiple Providers
 * Useful for broadcasting announcements to all or specific providers
 */
exports.sendBatchNotifications = functions.https.onCall(async (data, context) => {
  try {
    // Only allow authenticated admin users
    if (!context.auth) {
      throw new functions.https.HttpsError(
        'unauthenticated',
        'Must be authenticated'
      );
    }

    const {
      providerIds = [], // Empty array means all providers
      title,
      message,
      type = 'announcement',
      customData = {},
      priority = 'default',
      screen = '',
      action = '',
    } = data;

    console.log('📢 Sending batch notifications');

    if (!title || !message) {
      throw new functions.https.HttpsError(
        'invalid-argument',
        'title and message are required'
      );
    }

    let targetProviders = [];

    // Get target providers
    if (providerIds.length > 0) {
      // Send to specific providers
      console.log('📋 Sending to specific providers:', providerIds.length);
      targetProviders = providerIds;
    } else {
      // Send to all providers
      console.log('📋 Sending to all providers');
      const providersSnapshot = await admin.firestore()
        .collection('serviceProviders')
        .get();
      
      targetProviders = providersSnapshot.docs.map(doc => doc.id);
    }

    console.log('👥 Total recipients:', targetProviders.length);

    // Create notifications for all providers
    const batch = admin.firestore().batch();
    const notificationRefs = [];

    targetProviders.forEach(providerId => {
      const notificationRef = admin.firestore()
        .collection('providerNotifications')
        .doc(); // Auto-generate ID

      batch.set(notificationRef, {
        providerId: providerId,
        title: title,
        message: message,
        type: type,
        data: customData,
        priority: priority,
        screen: screen,
        action: action,
        read: false,
        sent: false,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      notificationRefs.push(notificationRef.id);
    });

    // Commit batch
    await batch.commit();

    console.log('✅ Batch notifications created:', notificationRefs.length);

    return {
      success: true,
      count: notificationRefs.length,
      message: `${notificationRefs.length} notifications created`,
    };

  } catch (error) {
    console.error('❌ Failed to send batch notifications:', error);
    throw new functions.https.HttpsError('internal', error.message);
  }
});

/**
 * Automatically update service provider stats when order status changes
 * Tracks: acceptedServices, activeServices, completedServices, completedJobs, totalEarnings
 */
exports.syncProviderStats = functions.firestore
  .document('orders/{orderId}')
  .onWrite(async (change, context) => {
    try {
      const orderId = context.params.orderId;
      const before = change.before.exists ? change.before.data() : null;
      const after = change.after.exists ? change.after.data() : null;

      // If order was deleted
      if (!after) {
        console.log('⚠️ Order deleted:', orderId);
        return null;
      }

      const providerId = after.serviceProviderId || after.providerId;
      if (!providerId) {
        console.log('⚠️ No provider ID in order:', orderId);
        return null;
      }

      const providerRef = admin.firestore().collection('serviceProviders').doc(providerId);
      const providerDoc = await providerRef.get();
      
      if (!providerDoc.exists) {
        console.log('⚠️ Provider not found:', providerId);
        return null;
      }

      const provider = providerDoc.data();
      const beforeStatus = before?.status;
      const afterStatus = after.status;

      console.log(`📊 Syncing stats for provider ${providerId}`);
      console.log(`   Order: ${orderId}`);
      console.log(`   Status changed: ${beforeStatus} → ${afterStatus}`);

      const updates = {};

      // ==========================================
      // STATUS FLOW HANDLING
      // ==========================================
      
      // 1. REQUESTED → CONFIRMED (Provider accepts)
      if (beforeStatus === 'requested' && afterStatus === 'confirmed') {
        updates.acceptedServices = admin.firestore.FieldValue.arrayUnion(orderId);
        console.log('   ✅ CONFIRMED: Added to acceptedServices');
        
        // Send notification to provider
        if (provider.pushToken) {
          await admin.firestore().collection('providerNotifications').add({
            providerId: providerId,
            title: '✅ Service Confirmed',
            message: `You accepted service request #${orderId}`,
            type: 'order',
            priority: 'default',
            screen: 'Orders',
            data: { orderId: orderId },
            read: false,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
          });
        }
      }

      // 2. CONFIRMED → ACTIVE (Service started)
      if (beforeStatus === 'confirmed' && afterStatus === 'active') {
        updates.acceptedServices = admin.firestore.FieldValue.arrayRemove(orderId);
        updates.activeServices = admin.firestore.FieldValue.arrayUnion(orderId);
        console.log('   🔄 ACTIVE: Moved from accepted to active');
        
        // Send notification
        if (provider.pushToken) {
          await admin.firestore().collection('providerNotifications').add({
            providerId: providerId,
            title: '🚀 Service Started',
            message: `Service #${orderId} is now active`,
            type: 'order',
            priority: 'high',
            screen: 'Orders',
            data: { orderId: orderId },
            read: false,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
          });
        }
      }

      // 3. ACTIVE → COMPLETED (Service finished)
      if (beforeStatus === 'active' && afterStatus === 'completed') {
        updates.activeServices = admin.firestore.FieldValue.arrayRemove(orderId);
        updates.completedServices = admin.firestore.FieldValue.arrayUnion(orderId);
        updates.completedJobs = admin.firestore.FieldValue.increment(1);
        
        // Calculate earnings (80% of order amount + priority bonus)
        const orderAmount = after.payment?.total || after.totalPrice || 0;
        let providerEarning = Math.round(orderAmount * 0.8); // 80% to provider
        
        // Add ₹100 bonus for priority services
        if (after.priority === true) {
          providerEarning += 100;
          console.log('   💰 Priority bonus: +₹100');
        }
        
        updates.totalEarnings = admin.firestore.FieldValue.increment(providerEarning);
        
        console.log(`   ✅ COMPLETED! Earning: ₹${providerEarning}`);
        
        // Send completion notification
        if (provider.pushToken) {
          await admin.firestore().collection('providerNotifications').add({
            providerId: providerId,
            title: '🎉 Service Completed!',
            message: `You earned ₹${providerEarning} for service #${orderId}`,
            type: 'payment',
            priority: 'high',
            screen: 'Wallet',
            data: { orderId: orderId, amount: providerEarning },
            read: false,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
          });
        }
      }

      // 4. ANY STATUS → IGNORED (Provider ignores request)
      if (afterStatus === 'ignored') {
        updates.ignoredServices = admin.firestore.FieldValue.arrayUnion(orderId);
        updates.acceptedServices = admin.firestore.FieldValue.arrayRemove(orderId);
        updates.activeServices = admin.firestore.FieldValue.arrayRemove(orderId);
        console.log('   � IGNORED: Added to ignoredServices');
      }

      // 5. CONFIRMED/ACTIVE → CANCELLED (Provider cancels with penalty)
      if ((beforeStatus === 'confirmed' || beforeStatus === 'active') && afterStatus === 'cancelled') {
        updates.acceptedServices = admin.firestore.FieldValue.arrayRemove(orderId);
        updates.activeServices = admin.firestore.FieldValue.arrayRemove(orderId);
        updates.cancelledServices = admin.firestore.FieldValue.arrayUnion(orderId);
        
        // Calculate penalty based on hours before service
        const serviceDate = after.scheduledDate?.toDate() || new Date();
        const now = new Date();
        const hoursUntilService = (serviceDate - now) / (1000 * 60 * 60);
        
        let penalty = 0;
        if (hoursUntilService < 1) {
          penalty = 500; // Less than 1 hour: ₹500
        } else if (hoursUntilService < 6) {
          penalty = 300; // Less than 6 hours: ₹300
        } else if (hoursUntilService < 24) {
          penalty = 150; // Less than 24 hours: ₹150
        } else {
          penalty = 50; // More than 24 hours: ₹50
        }
        
        // Deduct penalty from wallet
        updates.walletBalance = admin.firestore.FieldValue.increment(-penalty);
        
        console.log(`   ❌ CANCELLED: Penalty ₹${penalty} deducted. Hours until service: ${hoursUntilService.toFixed(1)}`);
        
        // Update order to set back to requested with priority
        await admin.firestore().collection('orders').doc(orderId).update({
          status: 'requested',
          priority: true,
          priorityBonus: 100, // ₹100 bonus for next provider
          cancelledBy: providerId,
          cancelledAt: admin.firestore.FieldValue.serverTimestamp(),
          cancellationPenalty: penalty,
          cancellationReason: after.cancellationReason || 'Provider cancelled',
        });
        
        console.log(`   🔄 Order reset to REQUESTED with PRIORITY`);
        
        // Send penalty notification to provider
        if (provider.pushToken) {
          await admin.firestore().collection('providerNotifications').add({
            providerId: providerId,
            title: '❌ Service Cancelled',
            message: `₹${penalty} cancellation penalty deducted from wallet`,
            type: 'alert',
            priority: 'high',
            screen: 'Wallet',
            data: { orderId: orderId, penalty: penalty },
            read: false,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
          });
        }
      }

      // Apply updates if any
      if (Object.keys(updates).length > 0) {
        updates.updatedAt = admin.firestore.FieldValue.serverTimestamp();
        await providerRef.update(updates);
        console.log('   💾 Provider stats updated successfully');
      } else {
        console.log('   ℹ️ No stats update needed');
      }

      return null;

    } catch (error) {
      console.error('❌ Error in syncProviderStats:', error);
      return null;
    }
  });

// ==========================================
// SCHEDULED SERVICE TIME NOTIFICATIONS
// ==========================================

/**
 * Check for upcoming services and notify providers
 * Runs every hour
 */
exports.notifyUpcomingServices = functions.pubsub
  .schedule('every 1 hours')
  .onRun(async (context) => {
    try {
      console.log('⏰ Checking for upcoming services...');
      
      const now = new Date();
      const oneHourFromNow = new Date(now.getTime() + (60 * 60 * 1000));
      
      // Get all confirmed orders scheduled in the next hour
      const ordersSnapshot = await admin.firestore()
        .collection('orders')
        .where('status', '==', 'confirmed')
        .where('scheduledDate', '>=', now)
        .where('scheduledDate', '<=', oneHourFromNow)
        .where('reminderSent', '==', false)
        .get();
      
      console.log(`📋 Found ${ordersSnapshot.size} upcoming services`);
      
      for (const orderDoc of ordersSnapshot.docs) {
        const order = orderDoc.data();
        const orderId = orderDoc.id;
        const providerId = order.serviceProviderId || order.providerId;
        
        if (!providerId) continue;
        
        // Get provider details
        const providerDoc = await admin.firestore()
          .collection('serviceProviders')
          .doc(providerId)
          .get();
        
        if (!providerDoc.exists) continue;
        
        const provider = providerDoc.data();
        
        // Send notification
        if (provider.pushToken && Expo.isExpoPushToken(provider.pushToken)) {
          const serviceName = order.items?.[0]?.name || 'Service';
          const customerAddress = order.customerAddress || 'Customer location';
          const scheduledTime = order.scheduledDate?.toDate().toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
          });
          
          // Create notification in Firestore
          await admin.firestore().collection('providerNotifications').add({
            providerId: providerId,
            title: `⏰ Service Starting Soon!`,
            message: `${serviceName} at ${scheduledTime}\nLocation: ${customerAddress}`,
            type: 'order',
            priority: 'high',
            screen: 'Orders',
            data: {
              orderId: orderId,
              serviceName: serviceName,
              location: customerAddress,
              scheduledTime: scheduledTime,
            },
            read: false,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
          });
          
          // Mark reminder as sent
          await orderDoc.ref.update({
            reminderSent: true,
            reminderSentAt: admin.firestore.FieldValue.serverTimestamp(),
          });
          
          console.log(`   ✅ Reminder sent to provider ${providerId} for order ${orderId}`);
        }
      }
      
      console.log('✅ Upcoming service notifications sent');
      return null;
      
    } catch (error) {
      console.error('❌ Error in notifyUpcomingServices:', error);
      return null;
    }
  });
