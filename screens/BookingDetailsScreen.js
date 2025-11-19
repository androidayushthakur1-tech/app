// BookingDetailsScreen - Detailed view of service booking/request
// Shows complete information about a booking with action buttons

import React, { useState } from 'react';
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
import { Ionicons, MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { auth } from '../config/firebase';
import { startJob, completeJob, acceptRequest, ignoreRequest } from '../services/requestService';

const BookingDetailsScreen = ({ navigation, route }) => {
  const { booking } = route.params || {
    booking: {
      id: 1,
      customer: 'John Smith',
      customerPhone: '+1 234-567-8900',
      customerEmail: 'john.smith@email.com',
      service: 'Plumbing Repair',
      category: 'Home Services',
      location: '123 Main Street, Downtown, NYC',
      coordinates: { lat: 40.7128, lng: -74.0060 },
      time: '2:00 PM Today',
      date: 'November 3, 2025',
      price: '₹120',
      status: 'Scheduled',
      description: 'Need urgent plumbing repair for kitchen sink. Water is leaking and needs immediate attention.',
      specialInstructions: 'Please bring necessary tools. Parking available in front.',
      paymentMethod: 'Cash',
      bookingDate: 'November 2, 2025',
    }
  };

  const [currentStatus, setCurrentStatus] = useState(booking.status);

  const handleCall = () => {
    Linking.openURL(`tel:${booking.customerPhone}`);
  };

  const handleMessage = () => {
    Linking.openURL(`sms:${booking.customerPhone}`);
  };

  const handleEmail = () => {
    Linking.openURL(`mailto:${booking.customerEmail}`);
  };

  const handleNavigate = () => {
    const url = Platform.select({
      ios: `maps:${booking.coordinates.lat},${booking.coordinates.lng}`,
      android: `geo:${booking.coordinates.lat},${booking.coordinates.lng}`,
      web: `https://maps.google.com/?q=${booking.coordinates.lat},${booking.coordinates.lng}`,
    });
    Linking.openURL(url);
  };

  const handleStartJob = async () => {
    // Start the service by updating status to in-progress, then navigate to ServiceTimer
    try {
      const user = auth.currentUser;
      if (!user) {
        Alert.alert('Error', 'Please login to continue');
        return;
      }

      const orderId = booking.id || booking.orderId;
      
      // Update order status to in-progress before navigating
      console.log('▶️ Starting service for order:', orderId);
      const result = await startJob(orderId, user.uid);
      
      if (result.success) {
        console.log('✅ Service started, navigating to ServiceTimer');
        // Navigate to ServiceTimer with autoStart flag
        navigation.navigate('ServiceTimer', { 
          booking: booking,
          orderId: orderId,
          autoStart: true // Flag to automatically start the timer
        });
      } else {
        Alert.alert('Error', result.error || 'Failed to start service');
      }
    } catch (error) {
      console.error('Error starting service:', error);
      Alert.alert('Error', 'Failed to start service: ' + (error.message || error));
    }
  };

  const handleCompleteJob = async () => {
    Alert.alert(
      'Complete Service',
      'Mark this service as completed?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Complete',
          onPress: async () => {
            try {
              const user = auth.currentUser;
              if (!user) {
                Alert.alert('Error', 'Please login to continue');
                return;
              }

              console.log('✅ Completing service for order:', booking.id || booking.orderId);
              const result = await completeJob(booking.id || booking.orderId, user.uid);
              
              if (result.success) {
                setCurrentStatus('Completed');
                Alert.alert('Success! 🎉', 'Service completed! Your earnings have been updated and customer notified.');
                // Refresh the previous screen
                setTimeout(() => navigation.goBack(), 1500);
              } else {
                Alert.alert('Error', result.error || 'Failed to complete service');
              }
            } catch (error) {
              console.error('Error completing service:', error);
              Alert.alert('Error', 'Failed to complete service: ' + error.message);
            }
          }
        }
      ]
    );
  };

  const handleShareDetails = async () => {
    try {
      const { Share } = await import('react-native');
      const message = `Service Details:\n\n` +
        `Service: ${booking.serviceName || booking.name || booking.service}\n` +
        `Customer: ${booking.customerName || booking.customer}\n` +
        `Scheduled Date: ${booking.bookingDate || booking.date}\n` +
        `Scheduled Time: ${booking.bookingTime || booking.time}\n` +
        `Location: ${booking.address || booking.location}\n` +
        `Price: ₹${booking.totalPrice || booking.servicePrice || booking.price}\n` +
        `Status: ${currentStatus}\n` +
        `Order ID: ${booking.orderId || booking.id}`;
      
      await Share.share({
        message: message,
        title: 'Service Details'
      });
    } catch (error) {
      console.log('Share error:', error);
    }
  };

  const handleReportIssue = () => {
    navigation.navigate('HelpSupport', { 
      bookingId: booking.id || booking.orderId,
      issueType: 'booking_issue'
    });
  };

  const handleCancelJob = () => {
    Alert.alert(
      '⚠️ Cancel Service',
      'Are you sure you want to cancel this booking? This action cannot be undone.',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: () => {
            setCurrentStatus('Cancelled');
            Alert.alert('✅ Cancelled', 'Booking has been cancelled successfully.');
            setTimeout(() => navigation.goBack(), 1500);
          }
        }
      ]
    );
  };

  const handleAcceptRequest = async () => {
    Alert.alert(
      'Accept Service Request',
      'Do you want to accept this service request?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Accept',
          onPress: async () => {
            try {
              const user = auth.currentUser;
              if (!user) {
                Alert.alert('Error', 'Please login to continue');
                return;
              }

              const result = await acceptRequest(user.uid, booking.id || booking.orderId);
              
              if (result.success) {
                setCurrentStatus('Accepted');
                Alert.alert('Success! 🎉', 'Service request accepted successfully!');
                // Navigate back to dashboard
                setTimeout(() => {
                  navigation.navigate('MainApp', { 
                    screen: 'Dashboard', 
                    params: { initialTab: 'accepted' } 
                  });
                }, 1500);
              } else {
                Alert.alert('Error', result.error || 'Failed to accept request');
              }
            } catch (error) {
              console.error('Error accepting request:', error);
              Alert.alert('Error', 'Failed to accept request: ' + (error.message || error));
            }
          }
        }
      ]
    );
  };

  const handleIgnoreRequest = async () => {
    Alert.alert(
      'Ignore Service Request',
      'Are you sure you want to ignore this service request?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Ignore',
          style: 'default',
          onPress: async () => {
            try {
              const user = auth.currentUser;
              if (!user) {
                Alert.alert('Error', 'Please login to continue');
                return;
              }

              const result = await ignoreRequest(user.uid, booking.id || booking.orderId);
              
              if (result.success) {
                Alert.alert('✅ Ignored', 'Service request ignored successfully.');
                setTimeout(() => navigation.goBack(), 1000);
              } else {
                Alert.alert('Error', result.error || 'Failed to decline request');
              }
            } catch (error) {
              console.error('Error declining request:', error);
              Alert.alert('Error', 'Failed to decline request: ' + (error.message || error));
            }
          }
        }
      ]
    );
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Scheduled': return '#3B82F6';
      case 'In Progress': return '#F59E0B';
      case 'Completed': return '#10B981';
      case 'Cancelled': return '#EF4444';
      default: return '#6B7280';
    }
  };

  const InfoRow = ({ icon, label, value, iconColor, onPress }) => (
    <TouchableOpacity 
      style={styles.infoRow} 
      onPress={onPress}
      disabled={!onPress}
    >
      <View style={[styles.infoIcon, { backgroundColor: iconColor + '20' }]}>
        <Ionicons name={icon} size={20} color={iconColor} />
      </View>
      <View style={styles.infoContent}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
      {onPress && (
        <Ionicons name="chevron-forward" size={20} color="#94A3B8" />
      )}
    </TouchableOpacity>
  );

  const ActionButton = ({ icon, text, color, onPress, outlined }) => (
    <TouchableOpacity 
      style={[
        styles.actionBtn,
        outlined ? { ...styles.actionBtnOutlined, borderColor: color } : {}
      ]} 
      onPress={onPress}
    >
      {outlined ? (
        <>
          <Ionicons name={icon} size={20} color={color} />
          <Text style={[styles.actionBtnText, { color }]}>{text}</Text>
        </>
      ) : (
        <LinearGradient
          colors={[color, color + 'CC']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.actionBtnGradient}
        >
          <Ionicons name={icon} size={20} color="#FFF" />
          <Text style={styles.actionBtnTextWhite}>{text}</Text>
        </LinearGradient>
      )}
    </TouchableOpacity>
  );

  const [showMenu, setShowMenu] = React.useState(false);
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      {/* Header */}
      <LinearGradient colors={['#667eea', '#764ba2']} style={styles.header}>
        <View style={styles.headerContent}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Booking Details</Text>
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
            {/* Show cancel option for statuses that can be cancelled */}
            {(/scheduled|confirm|confirmed/i).test(currentStatus) && (
              <>
                <View style={styles.menuDivider} />
                <TouchableOpacity 
                  style={styles.menuItem}
                  onPress={() => {
                    setShowMenu(false);
                    handleCancelJob();
                  }}
                >
                  <Ionicons name="close-circle" size={20} color="#EF4444" />
                  <Text style={[styles.menuItemText, { color: '#EF4444' }]}>Cancel Booking</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        )}
        {/* Status badge removed as per design request */}
        {/* Order ID Badge - align with CompletedDetails header */}
        <View style={styles.orderIdContainer}>
          <Text style={styles.orderIdLabel}>Order ID</Text>
          <Text style={styles.orderIdValue}>{booking.orderId || booking.id || 'N/A'}</Text>
        </View>
      </LinearGradient>
      {/* Content */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Service Info Card */}
        {/* Service Info Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Service Information</Text>
          
          <View style={styles.serviceHeader}>
            <View style={styles.serviceIcon}>
              <Ionicons name="construct" size={32} color="#667eea" />
            </View>
            <View style={styles.serviceInfo}>
              <Text style={styles.serviceName}>{booking.serviceName || booking.name || booking.service}</Text>
              <Text style={styles.serviceCategory}>{booking.category || 'Service'}</Text>
            </View>
          </View>

          <View style={styles.priceContainer}>
            <Text style={styles.priceLabel}>Service Price</Text>
            <Text style={styles.priceValue}>₹{booking.totalPrice || booking.servicePrice || booking.price}</Text>
          </View>

          {booking.description && (
            <View style={styles.descriptionContainer}>
              <Text style={styles.descriptionLabel}>Description</Text>
              <Text style={styles.descriptionText}>{booking.description}</Text>
            </View>
          )}

          {booking.specialInstructions && (
            <View style={styles.instructionsContainer}>
              <Ionicons name="information-circle" size={20} color="#F59E0B" />
              <Text style={styles.instructionsText}>{booking.specialInstructions}</Text>
            </View>
          )}
        </View>        {/* Customer Info Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Customer Details</Text>
          
          <InfoRow
            icon="person"
            label="Customer Name"
            value={booking.customerName || booking.customer || 'N/A'}
            iconColor="#667eea"
          />
          
          <InfoRow
            icon="call"
            label="Phone Number"
            value={booking.customerPhone || 'N/A'}
            iconColor="#10B981"
            onPress={booking.customerPhone ? handleCall : null}
          />
          
          <InfoRow
            icon="mail"
            label="Email Address"
            value={booking.customerEmail || 'N/A'}
            iconColor="#3B82F6"
            onPress={booking.customerEmail ? handleEmail : null}
          />
        </View>

        {/* Schedule Info Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Schedule & Timeline</Text>
          
          <InfoRow
            icon="calendar"
            label="Scheduled Date"
            value={booking.bookingDate || booking.date || 'Not scheduled'}
            iconColor="#F59E0B"
          />
          
          <InfoRow
            icon="time"
            label="Scheduled Time"
            value={booking.bookingTime || booking.time || 'Not scheduled'}
            iconColor="#8B5CF6"
          />

          {booking.acceptedAt && (
            <InfoRow
              icon="checkmark-circle"
              label="Service Accepted On"
              value={booking.acceptedAt?.seconds 
                ? new Date(booking.acceptedAt.seconds * 1000).toLocaleString('en-IN', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true
                  })
                : booking.acceptedAt
              }
              iconColor="#3B82F6"
            />
          )}
          
          {booking.startedAt && (
            <InfoRow
              icon="play-circle"
              label="Service Started On"
              value={booking.startedAt?.seconds 
                ? new Date(booking.startedAt.seconds * 1000).toLocaleString('en-IN', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true
                  })
                : booking.startedAt
              }
              iconColor="#10B981"
            />
          )}

          {booking.completedAt && (
            <InfoRow
              icon="checkmark-done-circle"
              label="Service Completed On"
              value={booking.completedAt?.seconds 
                ? new Date(booking.completedAt.seconds * 1000).toLocaleString('en-IN', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true
                  })
                : booking.completedAt
              }
              iconColor="#10B981"
            />
          )}
          
          <InfoRow
            icon="location"
            label="Service Location"
            value={booking.address || booking.location || 'Not provided'}
            iconColor="#EF4444"
            onPress={(booking.coordinates || booking.address) ? handleNavigate : null}
          />
          
          {booking.paymentMethod && (
            <InfoRow
              icon="card"
              label="Payment Method"
              value={booking.paymentMethod}
              iconColor="#10B981"
            />
          )}
        </View>

        {/* Contact Actions */}
        <View style={styles.contactActions}>
          <TouchableOpacity style={styles.contactBtn} onPress={handleCall}>
            <View style={styles.contactBtnInner}>
              <Ionicons name="call" size={24} color="#10B981" />
              <Text style={styles.contactBtnText}>Call</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.contactBtn} onPress={handleMessage}>
            <View style={styles.contactBtnInner}>
              <Ionicons name="chatbubble" size={24} color="#3B82F6" />
              <Text style={styles.contactBtnText}>Message</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.contactBtn} onPress={handleNavigate}>
            <View style={styles.contactBtnInner}>
              <Ionicons name="navigate" size={24} color="#F59E0B" />
              <Text style={styles.contactBtnText}>Navigate</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Main Actions removed; Start Service button moved to bottom of content */}
        <View style={{ height: 20 }} />
        {/* Bottom spacer before footer button */}
        <View style={{ height: 20 }} />
      </ScrollView>
      {/* Footer: Action buttons based on service status */}
      <View style={styles.footerActionContainer}>
        {/* Show Accept/Ignore for new requests that haven't been accepted yet */}
        {(!booking.acceptedAt && 
          currentStatus !== 'Completed' && 
          currentStatus !== 'Cancelled' && 
          currentStatus !== 'confirmed' && 
          currentStatus !== 'in-progress' &&
          currentStatus !== 'completed') ? (
          <View style={styles.actionRow}>
            <TouchableOpacity 
              style={styles.declineBtn}
              onPress={handleIgnoreRequest}
              activeOpacity={0.7}
            >
              <Ionicons name="eye-off" size={22} color="#64748B" />
              <Text style={styles.declineBtnText}>Ignore</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.acceptBtn}
              onPress={handleAcceptRequest}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={['#667eea', '#764ba2']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.acceptBtnGradient}
              >
                <Ionicons name="checkmark-circle" size={22} color="#FFF" />
                <Text style={styles.acceptBtnText}>Accept Request</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        ) : (booking.acceptedAt && currentStatus !== 'Completed' && currentStatus !== 'Cancelled' && currentStatus !== 'completed') ? (
          <TouchableOpacity style={styles.footerStartBtn} onPress={handleStartJob}>
            <Text style={styles.footerStartBtnText}>Start Service</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
  header: {
    // align header spacing with CompletedDetails header for consistent top gap
    position: 'relative',
    zIndex: 50,
    elevation: 50,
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
    backgroundColor: 'rgba(255,255,255,0.2)',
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
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusContainer: {
    alignItems: 'center',
  },
  statusBadge: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  statusText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700',
  },
  content: {
    flex: 1,
    // leave a bit more space so header/menu doesn't overlap cards
    marginTop: 10,
  },
  card: {
    backgroundColor: '#FFF',
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 16,
    padding: 20,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 16,
  },
  serviceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  serviceIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#667eea20',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  serviceInfo: {
    flex: 1,
  },
  serviceName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 4,
  },
  serviceCategory: {
    fontSize: 14,
    color: '#64748B',
  },
  priceContainer: {
    alignItems: 'flex-end',
  },
  priceLabel: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 2,
  },
  priceValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#667eea',
  },
  descriptionContainer: {
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
  },
  descriptionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 6,
  },
  descriptionText: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 20,
  },
  instructionsContainer: {
    flexDirection: 'row',
    backgroundColor: '#FEF3C7',
    padding: 12,
    borderRadius: 12,
    alignItems: 'flex-start',
  },
  instructionsText: {
    flex: 1,
    fontSize: 13,
    color: '#92400E',
    marginLeft: 8,
    lineHeight: 18,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  infoIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E293B',
  },
  contactActions: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 20,
    gap: 12,
  },
  contactBtn: {
    flex: 1,
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  contactBtnInner: {
    alignItems: 'center',
  },
  contactBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1E293B',
    marginTop: 6,
  },
  mainActions: {
    marginHorizontal: 20,
    marginTop: 20,
  },
  actionBtn: {
    marginBottom: 12,
    borderRadius: 12,
    overflow: 'hidden',
  },
  actionBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  actionBtnOutlined: {
    backgroundColor: '#FFF',
    borderWidth: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  actionBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
  actionBtnTextWhite: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFF',
  },
  completedMessage: {
    alignItems: 'center',
    backgroundColor: '#FFF',
    padding: 32,
    borderRadius: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  completedOrderInfo: {
    backgroundColor: '#F0FDF4',
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  completedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
    marginBottom: 16,
  },
  completedBadgeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#16A34A',
  },
  orderIdSection: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  orderIdLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#6B7280',
    marginBottom: 4,
  },
  orderIdValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
    letterSpacing: 0.5,
  },
  /* Header Order ID container (match CompletedDetails) */
  orderIdContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    alignSelf: 'center',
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
  completedTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 16,
    marginBottom: 8,
  },
  completedText: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
  },
  secondaryActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
    gap: 8,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },
  /* Menu dropdown (header) */
  menuDropdown: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 110 : 100,
    right: 20,
    backgroundColor: '#FFF',
    borderRadius: 12,
    paddingVertical: 8,
    minWidth: 180,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 24,
    zIndex: 99999,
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
    fontWeight: '600',
    color: '#1E293B',
  },
  menuDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 4,
  },
  /* Bottom sticky bar */
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 12,
    backgroundColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  startBtn: {
    flex: 1,
    backgroundColor: '#10B981',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  startBtnText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
  },
  cancelSmallBtn: {
    width: 110,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#EF4444',
    backgroundColor: '#FFF',
  },
  cancelSmallText: {
    color: '#EF4444',
    fontWeight: '700',
  },
  /* Footer start button */
  footerActionContainer: {
    padding: 12,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    width: '94%',
    gap: 12,
  },
  declineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 2,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  declineBtnText: {
    color: '#64748B',
    fontSize: 16,
    fontWeight: '700',
  },
  acceptBtn: {
    flex: 2,
    borderRadius: 12,
    overflow: 'hidden',
  },
  acceptBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  acceptBtnText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
  },
  footerStartBtn: {
    width: '94%',
    backgroundColor: '#10B981',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerStartBtnText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
  },
});

export default BookingDetailsScreen;
