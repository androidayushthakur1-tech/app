// TransactionDetailsScreen - Detailed view of a wallet transaction
// Shows complete transaction information with receipt and status

import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
  StatusBar,
  Share,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

const TransactionDetailsScreen = ({ navigation, route }) => {
  const { transaction } = route.params || {
    transaction: {
      id: 'TXN123456789',
      type: 'credit', // 'credit' or 'debit'
      amount: 150,
      title: 'Service Payment',
      description: 'Plumbing repair for John Smith',
      date: 'November 3, 2025',
      time: '2:30 PM',
      status: 'Completed',
      customer: 'John Smith',
      service: 'Plumbing Repair',
      location: 'Downtown, NYC',
      paymentMethod: 'Cash',
      bookingId: 'BK123456',
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Transaction Receipt
ID: ${transaction.id}
Amount: ₹${transaction.amount}
Service: ${transaction.service}
Customer: ${transaction.customer}
Date: ${transaction.date}
Status: ${transaction.status}`,
      });
    } catch (error) {
      Alert.alert('Error', 'Failed to share receipt');
    }
  };

  const handleDownload = () => {
    Alert.alert('Download Receipt', 'Receipt downloaded successfully!');
  };

  const DetailRow = ({ label, value, icon, iconColor }) => (
    <View style={styles.detailRow}>
      <View style={styles.detailLabel}>
        {icon && (
          <View style={[styles.detailIcon, { backgroundColor: iconColor + '20' }]}>
            <Ionicons name={icon} size={18} color={iconColor} />
          </View>
        )}
        <Text style={styles.detailLabelText}>{label}</Text>
      </View>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );

  const getStatusColor = () => {
    switch (transaction.status) {
      case 'Completed': return '#10B981';
      case 'Pending': return '#F59E0B';
      case 'Failed': return '#EF4444';
      default: return '#6B7280';
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      
      {/* Header */}
      <LinearGradient 
        colors={transaction.type === 'credit' ? ['#10B981', '#059669'] : ['#EF4444', '#DC2626']} 
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Transaction Details</Text>
          <TouchableOpacity 
            style={styles.shareButton}
            onPress={handleShare}
          >
            <Ionicons name="share-outline" size={24} color="#FFF" />
          </TouchableOpacity>
        </View>

        {/* Amount Display */}
        <View style={styles.amountContainer}>
          <Text style={styles.amountLabel}>
            {transaction.type === 'credit' ? 'Received' : 'Paid'}
          </Text>
          <View style={styles.amountRow}>
            <Ionicons 
              name={transaction.type === 'credit' ? 'arrow-down' : 'arrow-up'} 
              size={28} 
              color="#FFF" 
            />
            <Text style={styles.amountValue}>₹{transaction.amount}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor() }]}>
            <Text style={styles.statusText}>{transaction.status}</Text>
          </View>
        </View>
      </LinearGradient>

      {/* Content */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Transaction Info Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Transaction Information</Text>
          
          <DetailRow
            label="Transaction ID"
            value={transaction.id}
            icon="barcode"
            iconColor="#667eea"
          />
          
          <DetailRow
            label="Service"
            value={transaction.service}
            icon="construct"
            iconColor="#3B82F6"
          />
          
          <DetailRow
            label="Customer"
            value={transaction.customer}
            icon="person"
            iconColor="#10B981"
          />
          
          <DetailRow
            label="Location"
            value={transaction.location}
            icon="location"
            iconColor="#EF4444"
          />
          
          <DetailRow
            label="Payment Method"
            value={transaction.paymentMethod}
            icon="card"
            iconColor="#F59E0B"
          />
        </View>

        {/* Date & Time Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Date & Time</Text>
          
          <DetailRow
            label="Date"
            value={transaction.date}
            icon="calendar"
            iconColor="#8B5CF6"
          />
          
          <DetailRow
            label="Time"
            value={transaction.time}
            icon="time"
            iconColor="#EC4899"
          />
          
          <DetailRow
            label="Booking ID"
            value={transaction.bookingId}
            icon="document-text"
            iconColor="#06B6D4"
          />
        </View>

        {/* Description Card */}
        {transaction.description && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Description</Text>
            <Text style={styles.descriptionText}>{transaction.description}</Text>
          </View>
        )}

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity style={styles.actionButton} onPress={handleDownload}>
            <LinearGradient
              colors={['#667eea', '#764ba2']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.actionButtonGradient}
            >
              <Ionicons name="download-outline" size={20} color="#FFF" />
              <Text style={styles.actionButtonText}>Download Receipt</Text>
            </LinearGradient>
          </TouchableOpacity>

          {transaction.bookingId && (
            <TouchableOpacity 
              style={[styles.actionButton, styles.outlinedButton]}
              onPress={() => navigation.navigate('BookingDetails', { 
                booking: { id: transaction.bookingId } 
              })}
            >
              <Ionicons name="eye-outline" size={20} color="#667eea" />
              <Text style={styles.outlinedButtonText}>View Booking</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Help Section */}
        <View style={styles.helpCard}>
          <Ionicons name="help-circle" size={48} color="#667eea" />
          <Text style={styles.helpTitle}>Need Help?</Text>
          <Text style={styles.helpText}>
            If you have any questions about this transaction, contact our support team.
          </Text>
          <TouchableOpacity style={styles.helpButton}>
            <Text style={styles.helpButtonText}>Contact Support</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
  header: {
    paddingTop: Platform.OS === 'ios' ? 60 : StatusBar.currentHeight + 20,
    paddingBottom: 40,
    paddingHorizontal: 20,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 30,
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
  shareButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  amountContainer: {
    alignItems: 'center',
  },
  amountLabel: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.9)',
    marginBottom: 8,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 8,
  },
  amountValue: {
    fontSize: 48,
    fontWeight: '900',
    color: '#FFF',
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
    fontSize: 13,
    fontWeight: '700',
  },
  content: {
    flex: 1,
    marginTop: -20,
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
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  detailLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  detailIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  detailLabelText: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '600',
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
    textAlign: 'right',
    flex: 1,
  },
  descriptionText: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 22,
  },
  actionButtons: {
    marginHorizontal: 20,
    marginTop: 20,
  },
  actionButton: {
    marginBottom: 12,
    borderRadius: 12,
    overflow: 'hidden',
  },
  actionButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFF',
  },
  outlinedButton: {
    backgroundColor: '#FFF',
    borderWidth: 2,
    borderColor: '#667eea',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  outlinedButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#667eea',
  },
  helpCard: {
    backgroundColor: '#FFF',
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  helpTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 16,
    marginBottom: 8,
  },
  helpText: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
  },
  helpButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#667eea',
  },
  helpButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#667eea',
  },
});

export default TransactionDetailsScreen;
