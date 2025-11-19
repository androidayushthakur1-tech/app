import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Share,
  Platform,
  Alert,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import FeedbackModal from '../components/FeedbackModal';
import { initiatePhonePePayment, openPhonePePayment, verifyPhonePePayment } from '../services/phonePeService';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../config/firebase';

const CompletedDetailsScreen = ({ route, navigation }) => {
  const { booking: initialBooking } = route.params;
  const [booking, setBooking] = React.useState(initialBooking);
  const [showMenu, setShowMenu] = React.useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = React.useState(false);
  const [isProcessingPayment, setIsProcessingPayment] = React.useState(false);

  // Format date and time
  const formatDate = (date) => {
    if (!date) return 'N/A';
    try {
      // Handle Firestore Timestamp
      if (date?.seconds) {
        const d = new Date(date.seconds * 1000);
        return d.toLocaleDateString('en-IN', { 
          day: 'numeric', 
          month: 'short', 
          year: 'numeric' 
        });
      }
      // Handle regular date string or Date object
      const d = new Date(date);
      if (isNaN(d.getTime())) return 'N/A';
      return d.toLocaleDateString('en-IN', { 
        day: 'numeric', 
        month: 'short', 
        year: 'numeric' 
      });
    } catch (error) {
      return 'N/A';
    }
  };

  const formatTime = (time) => {
    if (!time) return 'N/A';
    try {
      // Handle Firestore Timestamp
      if (time?.seconds) {
        const d = new Date(time.seconds * 1000);
        return d.toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        });
      }
      // Handle regular time string
      if (typeof time === 'string') return time;
      // Handle Date object
      const d = new Date(time);
      if (isNaN(d.getTime())) return 'N/A';
      return d.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    } catch (error) {
      return 'N/A';
    }
  };

  // Share details function
  const handleShareDetails = async () => {
    try {
      const message = `
Service Completed 

Order ID: ${booking.orderId || booking.id || 'N/A'}
Service: ${booking.serviceName || booking.name || 'N/A'}
Customer: ${booking.customerName || 'N/A'}
Date: ${formatDate(booking.bookingDate)}
Start Time: ${formatTime(booking.bookingTime)}
End Time: ${formatTime(booking.completedAt)}
Final Amount: ₹${booking.totalPrice || booking.servicePrice || 0}
Payment Status: ${booking.payment?.status || booking.paymentStatus || 'Pending'}
Location: ${booking.address || 'N/A'}
      `;

      await Share.share({
        message: message.trim(),
      });
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  // Report issue function
  const handleReportIssue = () => {
    navigation.navigate('HelpSupport', { 
      bookingId: booking.id,
      issueType: 'completed_service'
    });
  };

  // Payment handler
  const handleInitiatePayment = async () => {
    setIsProcessingPayment(true);

    try {
      const paymentAmount = parseFloat(booking.totalPrice || 0);
      
      if (paymentAmount <= 0) {
        Alert.alert('Error', 'Invalid payment amount');
        setIsProcessingPayment(false);
        return;
      }

      const paymentData = {
        amount: paymentAmount,
        orderId: booking.id || booking.orderId,
        customerName: booking.customerName || 'Customer',
        customerPhone: booking.customerPhone || booking.phone || '',
        customerEmail: booking.customerEmail || booking.email || '',
        description: `Payment for ${booking.serviceName || 'service'}`,
      };

      console.log('🚀 Initiating payment:', paymentData);

      const result = await initiatePhonePePayment(paymentData);

      if (!result.success) {
        throw new Error(result.error || 'Failed to initialize payment');
      }

      const transactionId = result.transactionId;
      const opened = await openPhonePePayment(result.paymentUrl);

      if (!opened) {
        throw new Error('Could not open PhonePe app');
      }

      Alert.alert(
        'Payment Initiated',
        'Complete payment in PhonePe and return here.',
        [
          {
            text: 'I completed payment',
            onPress: () => verifyPayment(transactionId),
          },
          {
            text: 'Cancel',
            style: 'cancel',
            onPress: () => setIsProcessingPayment(false),
          },
        ]
      );

    } catch (error) {
      console.error('❌ Payment error:', error);
      setIsProcessingPayment(false);
      Alert.alert('Payment Failed', error.message || 'Could not initiate payment');
    }
  };

  const verifyPayment = async (transactionId) => {
    try {
      const result = await verifyPhonePePayment(transactionId);
      
      if (result.success && result.status === 'SUCCESS') {
        await updatePaymentStatus();
      } else {
        Alert.alert(
          'Payment Verification',
          'Did you complete the payment successfully?',
          [
            {
              text: 'Yes',
              onPress: () => updatePaymentStatus(),
            },
            {
              text: 'No',
              onPress: () => setIsProcessingPayment(false),
            },
          ]
        );
      }
    } catch (error) {
      console.error('❌ Verification error:', error);
      setIsProcessingPayment(false);
      Alert.alert('Error', 'Failed to verify payment');
    }
  };

  const updatePaymentStatus = async () => {
    try {
      await updateDoc(doc(db, 'orders', booking.id), {
        paymentStatus: 'paid',
        paidAmount: booking.totalPrice,
        paidAt: serverTimestamp(),
        paidVia: 'PhonePe',
        updatedAt: serverTimestamp(),
      });

      setBooking({
        ...booking,
        paymentStatus: 'paid',
      });

      setIsProcessingPayment(false);

      Alert.alert(
        'Success! 🎉',
        'Payment received successfully.',
        [{ text: 'OK' }]
      );

    } catch (error) {
      console.error('Error updating payment:', error);
      setIsProcessingPayment(false);
      Alert.alert('Error', 'Failed to update payment status');
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <LinearGradient
        colors={['#667eea', '#764ba2']}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Completed Service</Text>
          <TouchableOpacity 
            style={styles.headerAction}
            onPress={() => setShowMenu(!showMenu)}
          >
            <Ionicons name="ellipsis-vertical" size={24} color="#FFF" />
          </TouchableOpacity>
        </View>

        {/* Dropdown Menu */}
        {showMenu && (
          <View style={styles.menuDropdown}>
            <TouchableOpacity 
              style={styles.menuItem}
              onPress={() => {
                setShowMenu(false);
                handleShareDetails();
              }}
            >
              <Ionicons name="share-social" size={20} color="#667eea" />
              <Text style={styles.menuItemText}>Share Details</Text>
            </TouchableOpacity>
            <View style={styles.menuDivider} />
            <TouchableOpacity 
              style={styles.menuItem}
              onPress={() => {
                setShowMenu(false);
                handleReportIssue();
              }}
            >
              <Ionicons name="flag" size={20} color="#ef4444" />
              <Text style={[styles.menuItemText, { color: '#ef4444' }]}>Report Issue</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Order ID Badge */}
        <View style={styles.orderIdContainer}>
          <Text style={styles.orderIdLabel}>Order ID</Text>
          <Text style={styles.orderIdValue}>{booking.orderId || booking.id || 'N/A'}</Text>
        </View>
      </LinearGradient>

      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Service Info Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="checkmark-done-circle" size={24} color="#10b981" />
            <Text style={styles.cardTitle}>Service Details</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Service</Text>
            <Text style={styles.infoValue}>{booking.serviceName || booking.name || 'N/A'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Scheduled Date</Text>
            <Text style={styles.infoValue}>{formatDate(booking.bookingDate)}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Scheduled Time</Text>
            <Text style={styles.infoValue}>{formatTime(booking.bookingTime)}</Text>
          </View>
        </View>

        {/* Timeline Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="time-outline" size={24} color="#667eea" />
            <Text style={styles.cardTitle}>Service Timeline</Text>
          </View>

          {/* Accepted Date */}
          {booking.acceptedAt && (
            <>
              <View style={styles.timelineItem}>
                <View style={styles.timelineDot}>
                  <View style={styles.dotOuter}>
                    <Ionicons name="checkmark" size={14} color="#667eea" />
                  </View>
                </View>
                <View style={styles.timelineContent}>
                  <Text style={styles.timelineLabel}>Service Accepted On</Text>
                  <Text style={styles.timelineTime}>
                    {booking.acceptedAt?.seconds 
                      ? new Date(booking.acceptedAt.seconds * 1000).toLocaleString('en-IN', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: true
                        })
                      : formatTime(booking.acceptedAt)
                    }
                  </Text>
                </View>
              </View>
              <View style={styles.timelineLine} />
            </>
          )}

          {/* Start Time */}
          <View style={styles.timelineItem}>
            <View style={styles.timelineDot}>
              <View style={styles.dotOuter}>
                <View style={styles.dotInner} />
              </View>
            </View>
            <View style={styles.timelineContent}>
              <Text style={styles.timelineLabel}>Service Started On</Text>
              <Text style={styles.timelineTime}>
                {booking.startedAt?.seconds 
                  ? new Date(booking.startedAt.seconds * 1000).toLocaleString('en-IN', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: true
                    })
                  : formatTime(booking.bookingTime) || 'N/A'
                }
              </Text>
            </View>
          </View>

          {/* Added Services (if any) */}
          {booking.addedServices && booking.addedServices.length > 0 && (
            <>
              <View style={styles.timelineLine} />
              {booking.addedServices.map((service, index) => (
                <View key={index}>
                  <View style={styles.timelineItem}>
                    <View style={styles.timelineDot}>
                      <View style={[styles.dotOuter, styles.dotSecondary]}>
                        <Ionicons name="add" size={12} color="#667eea" />
                      </View>
                    </View>
                    <View style={styles.timelineContent}>
                      <Text style={styles.timelineLabel}>Service Added</Text>
                      <Text style={styles.timelineService}>{service.name || 'Additional Service'}</Text>
                      <Text style={styles.timelineAmount}>+₹{(service.price || 0) * (service.quantity || 1)}</Text>
                      {service.timestamp && (
                        <Text style={styles.timelineTime}>{formatTime(service.timestamp)}</Text>
                      )}
                    </View>
                  </View>
                  {index < booking.addedServices.length - 1 && <View style={styles.timelineLine} />}
                </View>
              ))}
            </>
          )}

          {/* Service Addons (from order) */}
          {booking.serviceAddons && booking.serviceAddons.length > 0 && (
            <>
              <View style={styles.timelineLine} />
              {booking.serviceAddons.map((addon, index) => (
                <View key={`addon-${index}`}>
                  <View style={styles.timelineItem}>
                    <View style={styles.timelineDot}>
                      <View style={[styles.dotOuter, styles.dotSecondary]}>
                        <Ionicons name="add" size={12} color="#667eea" />
                      </View>
                    </View>
                    <View style={styles.timelineContent}>
                      <Text style={styles.timelineLabel}>Add-on Selected</Text>
                      <Text style={styles.timelineService}>{addon.name || 'Additional Add-on'}</Text>
                      <Text style={styles.timelineAmount}>+₹{addon.price || 0}</Text>
                    </View>
                  </View>
                  {index < booking.serviceAddons.length - 1 && <View style={styles.timelineLine} />}
                </View>
              ))}
            </>
          )}

          {/* End Time */}
          <View style={styles.timelineLine} />
          <View style={styles.timelineItem}>
            <View style={styles.timelineDot}>
              <View style={[styles.dotOuter, styles.dotCompleted]}>
                <Ionicons name="checkmark" size={14} color="#10b981" />
              </View>
            </View>
            <View style={styles.timelineContent}>
              <Text style={styles.timelineLabel}>Service Completed On</Text>
              <Text style={styles.timelineTime}>
                {booking.completedAt?.seconds 
                  ? new Date(booking.completedAt.seconds * 1000).toLocaleString('en-IN', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: true
                    })
                  : formatTime(booking.completedAt) || 'N/A'
                }
              </Text>
            </View>
          </View>
        </View>

        {/* Payment Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="wallet-outline" size={24} color="#667eea" />
            <Text style={styles.cardTitle}>Payment Details</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Base Amount</Text>
            <Text style={styles.infoValue}>₹{booking.servicePrice || booking.price || 0}</Text>
          </View>
          {booking.addedServices && booking.addedServices.length > 0 && (
            <>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Additional Services</Text>
                <Text style={styles.infoValue}>
                  +₹{booking.addedServices.reduce((sum, service) => {
                    const price = service.price || 0;
                    const quantity = service.quantity || 1;
                    return sum + (price * quantity);
                  }, 0)}
                </Text>
              </View>
            </>
          )}
          <View style={[styles.infoRow, styles.totalRow]}>
            <Text style={styles.totalLabel}>Final Amount</Text>
            <Text style={styles.totalValue}>
              ₹{booking.totalPrice || 0}
            </Text>
          </View>
          <View style={styles.paymentStatusContainer}>
            <View style={[
              styles.paymentStatusBadge,
              (booking.payment?.status === 'paid' || booking.paymentStatus === 'paid') ? styles.paidBadge : styles.pendingBadge
            ]}>
              <Ionicons 
                name={(booking.payment?.status === 'paid' || booking.paymentStatus === 'paid') ? 'checkmark-circle' : 'time'} 
                size={16} 
                color={(booking.payment?.status === 'paid' || booking.paymentStatus === 'paid') ? '#10b981' : '#f59e0b'} 
              />
              <Text style={[
                styles.paymentStatusText,
                (booking.payment?.status === 'paid' || booking.paymentStatus === 'paid') ? styles.paidText : styles.pendingText
              ]}>
                {(booking.payment?.status === 'paid' || booking.paymentStatus === 'paid') ? 'Paid' : 'Pending'}
              </Text>
            </View>
          </View>

          {/* Payment Reinitiation Button - Only show if payment is pending */}
          {(booking.paymentStatus !== 'paid' && booking.payment?.status !== 'paid') && (
            <TouchableOpacity
              style={styles.paymentButton}
              onPress={handleInitiatePayment}
              disabled={isProcessingPayment}
            >
              <LinearGradient
                colors={isProcessingPayment ? ['#CCC', '#999'] : ['#10B981', '#059669']}
                style={styles.paymentGradient}
              >
                {isProcessingPayment ? (
                  <Text style={styles.paymentButtonText}>Processing...</Text>
                ) : (
                  <>
                    <Ionicons name="card" size={22} color="#FFF" />
                    <Text style={styles.paymentButtonText}>
                      Collect Payment via PhonePe
                    </Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>
          )}
        </View>

        {/* Customer Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="person-outline" size={24} color="#667eea" />
            <Text style={styles.cardTitle}>Customer Details</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Name</Text>
            <Text style={styles.infoValue}>{booking.customerName || 'N/A'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Phone</Text>
            <Text style={styles.infoValue}>{booking.customerPhone || 'N/A'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Location</Text>
            <Text style={[styles.infoValue, { flex: 1 }]}>{booking.address || 'N/A'}</Text>
          </View>
        </View>

        {/* Customer Feedback Button */}
        {!booking.providerFeedbackSubmitted ? (
          <TouchableOpacity
            style={styles.feedbackButton}
            onPress={() => setShowFeedbackModal(true)}
          >
            <LinearGradient
              colors={['#667eea', '#764ba2']}
              style={styles.feedbackGradient}
            >
              <Ionicons name="star" size={24} color="#FFF" />
              <Text style={styles.feedbackButtonText}>Rate Customer & Platform</Text>
            </LinearGradient>
          </TouchableOpacity>
        ) : (
          <View style={styles.feedbackSubmittedCard}>
            <Ionicons name="checkmark-circle" size={28} color="#10B981" />
            <View style={styles.feedbackSubmittedContent}>
              <Text style={styles.feedbackSubmittedTitle}>Feedback Submitted ✓</Text>
              <Text style={styles.feedbackSubmittedText}>
                Thank you for rating this customer and the platform
              </Text>
            </View>
          </View>
        )}

        <View style={{ height: 30 }} />
      </ScrollView>

      {/* Feedback Modal */}
      <FeedbackModal
        visible={showFeedbackModal}
        onClose={() => setShowFeedbackModal(false)}
        orderId={booking.id || booking.orderId}
        customerId={booking.customerId || booking.userId}
        customerName={booking.customerName || 'Customer'}
        onSubmitSuccess={() => {
          setShowFeedbackModal(false);
          // Update booking to show feedback submitted
          setBooking({
            ...booking,
            providerFeedbackSubmitted: true,
          });
        }}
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
    paddingTop: Platform.OS === 'ios' ? 50 : 40,
    paddingBottom: 24,
    paddingHorizontal: 20,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFF',
  },
  headerAction: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderIdContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
  },
  orderIdLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: 4,
  },
  orderIdValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFF',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E293B',
    marginLeft: 10,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  infoLabel: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 14,
    color: '#1E293B',
    fontWeight: '600',
    textAlign: 'right',
  },
  timelineItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  timelineDot: {
    marginRight: 16,
    marginTop: 4,
  },
  dotOuter: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#667eea',
  },
  dotSecondary: {
    backgroundColor: '#EEF2FF',
  },
  dotCompleted: {
    backgroundColor: '#D1FAE5',
  },
  timelineContent: {
    flex: 1,
    paddingBottom: 4,
  },
  timelineLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 4,
  },
  timelineTime: {
    fontSize: 13,
    color: '#64748B',
  },
  timelineService: {
    fontSize: 14,
    color: '#475569',
    marginBottom: 2,
  },
  timelineAmount: {
    fontSize: 14,
    fontWeight: '700',
    color: '#10b981',
    marginBottom: 4,
  },
  timelineLine: {
    width: 2,
    height: 20,
    backgroundColor: '#E2E8F0',
    marginLeft: 13,
    marginVertical: 4,
  },
  totalRow: {
    borderBottomWidth: 0,
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 2,
    borderTopColor: '#E2E8F0',
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
  },
  totalValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#667eea',
  },
  paymentStatusContainer: {
    marginTop: 12,
    alignItems: 'center',
  },
  paymentStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  paidBadge: {
    backgroundColor: '#D1FAE5',
  },
  pendingBadge: {
    backgroundColor: '#FEF3C7',
  },
  paymentStatusText: {
    fontSize: 14,
    fontWeight: '600',
  },
  paidText: {
    color: '#10b981',
  },
  pendingText: {
    color: '#f59e0b',
  },
  menuDropdown: {
    position: 'absolute',
    top: 60,
    right: 20,
    backgroundColor: '#FFF',
    borderRadius: 12,
    paddingVertical: 8,
    minWidth: 180,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
    zIndex: 1000,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  menuItemText: {
    fontSize: 15,
    color: '#333',
    fontWeight: '500',
  },
  feedbackButton: {
    borderRadius: 16,
    overflow: 'hidden',
    marginHorizontal: 20,
    marginTop: 20,
    elevation: 6,
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  feedbackGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    gap: 12,
  },
  feedbackButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    fontWeight: '600',
    color: '#FFFFFF',
  },
  paymentButton: {
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 16,
    elevation: 4,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
  },
  paymentGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 10,
  },
  paymentButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  feedbackSubmittedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    marginHorizontal: 20,
    marginTop: 20,
    padding: 18,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#10B981',
    gap: 12,
  },
  feedbackSubmittedContent: {
    flex: 1,
  },
  feedbackSubmittedTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#10B981',
    marginBottom: 4,
  },
  feedbackSubmittedText: {
    fontSize: 13,
    color: '#059669',
    lineHeight: 18,
  },
  menuDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 4,
  },
});

export default CompletedDetailsScreen;
