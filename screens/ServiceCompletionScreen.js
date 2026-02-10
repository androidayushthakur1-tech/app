// ServiceCompletionScreen - Order completion with payment
// Shows order summary and handles payment for additional services

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
  StatusBar,
  Alert,
  Linking,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { initiatePhonePePayment, openPhonePePayment, verifyPhonePePayment } from '../services/phonePeService';
import FeedbackModal from '../components/FeedbackModal';
import { checkNetwork, showNetworkError } from '../utils/networkHandler';

const ServiceCompletionScreen = ({ navigation, route }) => {
  const { booking, addedServices = [], totalAmount = 0, hasAdditionalCharges = false } = route.params || {};
  
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentCompleted, setPaymentCompleted] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [trackedAddons, setTrackedAddons] = useState([]);

  useEffect(() => {
    // Fetch tracked addons from booking
    const loadTrackedAddons = async () => {
      if (booking?.trackedAddons) {
        setTrackedAddons(booking.trackedAddons);
      } else if (booking?.id) {
        // Fetch from Firestore if not passed in params
        try {
          const { doc, getDoc } = require('firebase/firestore');
          const { db } = require('../config/firebase');
          const bookingDoc = await getDoc(doc(db, 'orders', booking.id));
          if (bookingDoc.exists()) {
            setTrackedAddons(bookingDoc.data().trackedAddons || []);
          }
        } catch (error) {
          if (__DEV__) {
            console.error('Error fetching tracked addons:', error);
          }
        }
      }
    };
    loadTrackedAddons();
  }, [booking]);

  // Use unified amountDue field if available, otherwise calculate
  const baseAmount = parseFloat(booking?.total || booking?.totalPrice || booking?.payment?.total || 0);
  const additionalAmount = addedServices.reduce((sum, service) => {
    return sum + (service.price * (service.quantity || 1));
  }, 0);

  // Calculate addon charges from tracked addons (for display purposes)
  const addonCharges = trackedAddons.reduce((total, item) => {
    if (item.paymentStatus === 'paid') return total; // Skip already paid
    const addonTotal = item.addons.reduce((sum, addon) => sum + (addon.price || 0), 0);
    return total + (item.basePrice || 0) + addonTotal;
  }, 0);
  
  // Check if payment method is PAS (Pay After Service)
  const paymentMethod = booking?.paymentMethod || booking?.payment?.method || '';
  const isPAS = paymentMethod.toLowerCase() === 'pas' || paymentMethod.toLowerCase() === 'pay after service';
  const isPrepaid = paymentMethod.toLowerCase() === 'phonepe' && (booking?.payment?.status === 'completed' || booking?.paymentStatus === 'completed');
  
  // Use unified amountDue if available, otherwise calculate
  // For prepaid orders: only additional services need payment
  // For PAS orders: full amount needs payment
  let paymentRequired;
  if (booking?.amountDue !== undefined && booking?.amountDue !== null) {
    // Use unified tracking
    paymentRequired = parseFloat(booking.amountDue);
  } else {
    // Calculate manually for backwards compatibility
    paymentRequired = isPAS 
      ? (baseAmount + additionalAmount + addonCharges) 
      : (additionalAmount + addonCharges);
  }
  
  // Amount already paid
  const amountPaid = booking?.amountPaid || (isPrepaid ? baseAmount : 0);
  
  // Payment is ALWAYS required for PAS or when there are addons/tracked addons with pending payment
  const needsPayment = paymentRequired > 0;

  const handlePhonePePayment = async () => {
    // Check network before initiating payment
    const isConnected = await checkNetwork();
    if (!isConnected) {
      return;
    }

    setIsProcessing(true);

    try {
      // Prepare payment data
      const paymentData = {
        amount: paymentRequired,
        orderId: booking.id || booking.orderId,
        customerName: booking.customerName || booking.customer || 'Customer',
        customerPhone: booking.customerPhone || booking.phone || '',
        customerEmail: booking.customerEmail || booking.email || '',
        description: `Payment for ${booking.serviceName || booking.service || booking.name} ${isPAS ? '(Full Payment)' : '(Additional Services)'}`,
      };

      if (__DEV__) {
        console.log('🚀 Initiating PhonePe payment:', paymentData);
      }

      // Initialize PhonePe payment
      const result = await initiatePhonePePayment(paymentData);

      if (!result.success) {
        throw new Error(result.error || 'Failed to initialize payment');
      }

      if (__DEV__) {
        console.log('✅ Payment initialized:', result.transactionId);
      }

      // Store transaction ID for verification
      const transactionId = result.transactionId;

      // Open PhonePe payment page
      const opened = await openPhonePePayment(result.paymentUrl);

      if (!opened) {
        throw new Error('Could not open PhonePe app. Please ensure PhonePe is installed.');
      }

      // Show message to user
      Alert.alert(
        'Payment Initiated',
        'PhonePe app/page has been opened. Complete the payment and return to this app.',
        [
          {
            text: 'I have completed payment',
            onPress: () => verifyAndCompletePayment(transactionId),
          },
          {
            text: 'Cancel',
            style: 'cancel',
            onPress: () => setIsProcessing(false),
          },
        ]
      );

    } catch (error) {
      if (__DEV__) {
        console.error('❌ Payment error:', error);
      }
      setIsProcessing(false);
      
      if (Platform.OS === 'web') {
        alert('Payment failed: ' + error.message);
      } else {
        Alert.alert('Payment Failed', error.message || 'Unable to process payment. Please try again.');
      }
    }
  };

  const verifyAndCompletePayment = async (transactionId) => {
    try {
      if (__DEV__) {
        console.log('🔍 Verifying payment:', transactionId);
      }

      // For demo purposes, we'll assume payment is successful
      // In production, verify with backend
      const verification = await verifyPhonePePayment(transactionId);

      if (verification.success && verification.status === 'success') {
        await handlePaymentSuccess();
      } else {
        // Ask user to confirm
        Alert.alert(
          'Verify Payment',
          'Could not automatically verify payment. Did you complete the payment successfully?',
          [
            {
              text: 'Yes, I paid',
              onPress: async () => await handlePaymentSuccess(),
            },
            {
              text: 'No, try again',
              onPress: () => setIsProcessing(false),
            },
          ]
        );
      }
    } catch (error) {
      if (__DEV__) {
        console.error('❌ Verification error:', error);
      }
      setIsProcessing(false);
      Alert.alert('Error', 'Failed to verify payment. Please contact support if payment was deducted.');
    }
  };

  const handlePaymentSuccess = async () => {
    setPaymentCompleted(true);
    setIsProcessing(false);

    // Show feedback modal after successful payment
    Alert.alert(
      'Payment Successful! 🎉',
      'Please provide feedback before completing the service.',
      [
        {
          text: 'Continue',
          onPress: () => setShowFeedbackModal(true),
        }
      ]
    );
  };

  const navigateToHome = () => {
    // Navigate to the Dashboard tab in MainApp
    try {
      navigation.reset({
        index: 0,
        routes: [
          {
            name: 'MainApp',
            state: {
              routes: [{ name: 'Dashboard' }],
              index: 0,
            },
          },
        ],
      });
    } catch (error) {
      if (__DEV__) {
        console.log('Navigation reset failed, trying simple navigate');
      }
      navigation.navigate('MainApp', { screen: 'Dashboard' });
    }
  };

  const handleCompleteWithoutPayment = async () => {
    // Payment is MANDATORY - no cash option for PAS or addons
    if (needsPayment && !paymentCompleted) {
      Alert.alert(
        'Online Payment Required',
        `Payment of ₹${paymentRequired.toFixed(2)} must be completed via PhonePe. Cash payment is not allowed for ${isPAS ? 'Pay After Service' : 'addon services'}.`,
        [{ text: 'OK' }]
      );
      return;
    }
    
    // Show feedback modal before completing
    setShowFeedbackModal(true);
  };

  const completeServiceNow = async () => {
    // Check network before completing service
    const isConnected = await checkNetwork();
    if (!isConnected) {
      return;
    }

    setIsProcessing(true);
    
    try {
      const { doc, updateDoc, serverTimestamp } = require('firebase/firestore');
      const { db, auth } = require('../config/firebase');
      const user = auth.currentUser;
      
      // Mark service as completed
      // Payment status: if payment was required and done, mark as paid
      const paymentStatus = needsPayment ? (paymentCompleted ? 'paid' : 'unpaid') : 'paid';
      
      const updateData = {
        status: 'completed',
        completedAt: serverTimestamp(),
        paymentStatus: paymentStatus,
        addedServices: addedServices,
        updatedAt: serverTimestamp(),
      };

      // Update tracked addons payment status
      if (paymentCompleted && trackedAddons.length > 0) {
        const updatedTrackedAddons = trackedAddons.map(addon => ({
          ...addon,
          paymentStatus: 'paid',
          paidAt: new Date().toISOString(),
          paidVia: 'PhonePe',
        }));
        updateData.trackedAddons = updatedTrackedAddons;
      }

      // Add payment details if payment was completed
      if (paymentCompleted) {
        updateData.paidAmount = paymentRequired;
        updateData.paidAt = serverTimestamp();
        updateData.paidVia = 'PhonePe';
        updateData.requiresAddonPayment = false; // Payment completed
      }
      
      await updateDoc(doc(db, 'orders', booking.id), updateData);
      
      if (__DEV__) {
        console.log('✅ Service completed, payment status:', paymentStatus);
      }
      
      if (Platform.OS === 'web') {
        alert('Service completed successfully!');
        navigateToHome();
      } else {
        Alert.alert(
          'Service Completed',
          'Great job! The service has been marked as completed.',
          [
            {
              text: 'OK',
              onPress: () => navigateToHome(),
            }
          ]
        );
      }
    } catch (error) {
      if (__DEV__) {
        console.error('Error completing service:', error);
      }
      showNetworkError(error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFeedbackSubmitSuccess = () => {
    setShowFeedbackModal(false);
    // Complete the service after feedback is submitted
    completeServiceNow();
  };

  if (!booking) {
    return (
      <View style={styles.container}>
        <Text>No booking data found</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      
      {/* Header */}
      <LinearGradient colors={['#10B981', '#059669']} style={styles.header}>
        <View style={styles.headerContent}>
          <View style={styles.checkmarkContainer}>
            <Ionicons name="checkmark-circle" size={80} color="#FFF" />
          </View>
          <Text style={styles.headerTitle}>Service Completed!</Text>
          <Text style={styles.headerSubtitle}>
            Great job finishing the service
          </Text>
        </View>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Order Summary */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Order Summary</Text>
          
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Order ID:</Text>
            <Text style={styles.summaryValue}>{booking.orderId || booking.id}</Text>
          </View>
          
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Customer:</Text>
            <Text style={styles.summaryValue}>{booking.customer || booking.customerName}</Text>
          </View>
          
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Service:</Text>
            <Text style={styles.summaryValue}>{booking.service || booking.name}</Text>
          </View>
          
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Date:</Text>
            <Text style={styles.summaryValue}>{booking.date || booking.bookingDate}</Text>
          </View>
        </View>

        {/* Payment Breakdown */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Payment Details</Text>
          
          <View style={styles.paymentRow}>
            <Text style={styles.paymentLabel}>Base Service</Text>
            <Text style={styles.paymentValue}>₹{baseAmount.toFixed(2)}</Text>
          </View>

          {addedServices.length > 0 && (
            <>
              <View style={styles.divider} />
              <Text style={styles.addedServicesTitle}>Additional Services:</Text>
              {addedServices.map((service, index) => (
                <View key={index} style={styles.paymentRow}>
                  <Text style={styles.paymentLabel}>+ {service.name}</Text>
                  <Text style={styles.paymentValue}>₹{service.price.toFixed(2)}</Text>
                </View>
              ))}
            </>
          )}

          {trackedAddons.length > 0 && (
            <>
              <View style={styles.divider} />
              <Text style={styles.addedServicesTitle}>Services Added During Session:</Text>
              {trackedAddons.map((item, index) => (
                <View key={index}>
                  <View style={styles.paymentRow}>
                    <Text style={styles.paymentLabel}>+ {item.serviceName}</Text>
                    <Text style={styles.paymentValue}>₹{item.basePrice.toFixed(2)}</Text>
                  </View>
                  {item.addons && item.addons.map((addon, addonIdx) => (
                    <View key={addonIdx} style={[styles.paymentRow, { paddingLeft: 16 }]}>
                      <Text style={[styles.paymentLabel, { fontSize: 13 }]}>  • {addon.name}</Text>
                      <Text style={[styles.paymentValue, { fontSize: 13 }]}>₹{addon.price.toFixed(2)}</Text>
                    </View>
                  ))}
                </View>
              ))}
            </>
          )}

          <View style={styles.totalDivider} />
          
          <View style={styles.paymentRow}>
            <Text style={styles.totalLabel}>Total Amount</Text>
            <Text style={styles.totalValue}>₹{(baseAmount + additionalAmount + addonCharges).toFixed(2)}</Text>
          </View>

          {needsPayment && (
            <View style={styles.paymentNote}>
              <Ionicons name="alert-circle" size={20} color="#DC2626" />
              <Text style={styles.paymentNoteText}>
                {isPAS 
                  ? `₹${paymentRequired.toFixed(2)} payment required via PhonePe (Pay After Service - Cash NOT accepted)`
                  : `₹${paymentRequired.toFixed(2)} payment required via PhonePe for addon services (Cash NOT accepted)`
                }
              </Text>
            </View>
          )}
        </View>

        {/* Action Buttons */}
        {needsPayment && !paymentCompleted ? (
          <>
            <TouchableOpacity 
              style={styles.paymentBtn}
              onPress={handlePhonePePayment}
              disabled={isProcessing}
            >
              <LinearGradient
                colors={['#5F259F', '#4B1D7F']}
                style={styles.paymentBtnGradient}
              >
                {isProcessing ? (
                  <Text style={styles.paymentBtnText}>Processing...</Text>
                ) : (
                  <>
                    <Ionicons name="logo-google" size={24} color="#FFF" />
                    <Text style={styles.paymentBtnText}>Pay ₹{paymentRequired.toFixed(2)} via PhonePe</Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>
            
            <View style={styles.mandatoryPaymentNote}>
              <Ionicons name="shield-checkmark" size={18} color="#059669" />
              <Text style={styles.mandatoryPaymentText}>
                Online payment is mandatory. Cash payment not accepted for {isPAS ? 'Pay After Service' : 'addon services'}.
              </Text>
            </View>
          </>
        ) : (
          <TouchableOpacity 
            style={styles.completeBtn}
            onPress={handleCompleteWithoutPayment}
            disabled={isProcessing}
          >
            <LinearGradient
              colors={['#10B981', '#059669']}
              style={styles.completeBtnGradient}
            >
              {isProcessing ? (
                <Text style={styles.completeBtnText}>Processing...</Text>
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={24} color="#FFF" />
                  <Text style={styles.completeBtnText}>Complete Order</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        )}

        {paymentCompleted && (
          <View style={styles.successMessage}>
            <Ionicons name="checkmark-circle" size={60} color="#10B981" />
            <Text style={styles.successTitle}>Payment Received!</Text>
            <Text style={styles.successText}>
              Order completed successfully. Redirecting to dashboard...
            </Text>
          </View>
        )}

        {/* Customer Feedback Option */}
        <TouchableOpacity style={styles.feedbackBtn}>
          <Ionicons name="star-outline" size={20} color="#667eea" />
          <Text style={styles.feedbackText}>Request Customer Feedback</Text>
        </TouchableOpacity>

        {/* Home Button */}
        <TouchableOpacity 
          style={styles.homeBtn}
          onPress={navigateToHome}
        >
          <Ionicons name="home-outline" size={20} color="#64748B" />
          <Text style={styles.homeBtnText}>Back to Home</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Feedback Modal */}
      <FeedbackModal
        visible={showFeedbackModal}
        onClose={() => setShowFeedbackModal(false)}
        orderId={booking?.id || booking?.orderId}
        customerId={booking?.customerId || booking?.userId}
        customerName={booking?.customer || booking?.customerName || 'Customer'}
        onSubmitSuccess={handleFeedbackSubmitSuccess}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    paddingBottom: 32,
    alignItems: 'center',
  },
  headerContent: {
    alignItems: 'center',
  },
  checkmarkContainer: {
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFF',
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 16,
    color: '#FFF',
    opacity: 0.9,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  card: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  summaryLabel: {
    fontSize: 14,
    color: '#64748B',
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E293B',
  },
  paymentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  paymentLabel: {
    fontSize: 15,
    color: '#475569',
  },
  paymentValue: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E293B',
  },
  divider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 12,
  },
  addedServicesTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 8,
  },
  totalDivider: {
    height: 2,
    backgroundColor: '#CBD5E1',
    marginVertical: 16,
  },
  totalLabel: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E293B',
  },
  totalValue: {
    fontSize: 24,
    fontWeight: '800',
    color: '#10B981',
  },
  paymentNote: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    padding: 12,
    borderRadius: 8,
    marginTop: 16,
    gap: 8,
  },
  paymentNoteText: {
    flex: 1,
    fontSize: 13,
    color: '#991B1B',
    fontWeight: '600',
  },
  mandatoryPaymentNote: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D1FAE5',
    padding: 12,
    borderRadius: 8,
    marginTop: 12,
    marginBottom: 16,
    gap: 8,
  },
  mandatoryPaymentText: {
    flex: 1,
    fontSize: 12,
    color: '#065F46',
    fontWeight: '500',
  },
  paymentBtn: {
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 16,
    elevation: 4,
    shadowColor: '#5F259F',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  paymentBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    gap: 12,
  },
  paymentBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFF',
  },
  completeBtn: {
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 16,
    elevation: 4,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  completeBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    gap: 12,
  },
  completeBtnText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFF',
  },
  successMessage: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 32,
    alignItems: 'center',
    marginBottom: 16,
    elevation: 4,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  successTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 16,
    marginBottom: 8,
  },
  successText: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
  },
  feedbackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF',
    borderRadius: 12,
    paddingVertical: 14,
    gap: 8,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  feedbackText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#667eea',
  },
  homeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingVertical: 14,
    gap: 8,
    marginBottom: 32,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  homeBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },
});

export default ServiceCompletionScreen;
