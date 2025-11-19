// ServiceCard Component
// Displays a service request card with customer details, service info, and action buttons

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const ServiceCard = ({ request, onAccept, onReject, showActions = true }) => {
  const getStatusColor = (status) => {
    switch (status) {
      case 'pending': return '#FFA500';
      case 'accepted': return '#2196F3';
      case 'in-progress': return '#9C27B0';
      case 'completed': return '#4CAF50';
      default: return '#757575';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'pending': return 'time-outline';
      case 'accepted': return 'checkmark-circle-outline';
      case 'in-progress': return 'sync-outline';
      case 'completed': return 'checkmark-done-circle-outline';
      default: return 'help-circle-outline';
    }
  };

  return (
    <View style={styles.card}>
      {/* Header with service type and status */}
      <View style={styles.header}>
        <View style={styles.serviceTypeContainer}>
          <Ionicons name="construct-outline" size={20} color="#2196F3" />
          <Text style={styles.serviceType}>{request.serviceType}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(request.status) }]}>
          <Ionicons name={getStatusIcon(request.status)} size={14} color="#fff" />
          <Text style={styles.statusText}>{request.status.toUpperCase()}</Text>
        </View>
      </View>

      {/* Customer info */}
      <View style={styles.infoRow}>
        <Ionicons name="person-outline" size={18} color="#666" />
        <Text style={styles.infoText}>{request.customerName}</Text>
      </View>

      {/* Date and time */}
      <View style={styles.infoRow}>
        <Ionicons name="calendar-outline" size={18} color="#666" />
        <Text style={styles.infoText}>{request.date} at {request.time}</Text>
      </View>

      {/* Location */}
      <View style={styles.infoRow}>
        <Ionicons name="location-outline" size={18} color="#666" />
        <Text style={styles.infoText}>{request.location}</Text>
      </View>

      {/* Price and duration */}
      <View style={styles.bottomRow}>
        <View style={styles.priceContainer}>
          <Ionicons name="cash-outline" size={18} color="#4CAF50" />
          <Text style={styles.priceText}>₹{request.price}</Text>
        </View>
        <View style={styles.durationContainer}>
          <Ionicons name="time-outline" size={18} color="#666" />
          <Text style={styles.durationText}>~{request.estimatedDuration} mins</Text>
        </View>
      </View>

      {/* Action buttons - only show for pending requests */}
      {showActions && request.status === 'pending' && (
        <View style={styles.actions}>
          <TouchableOpacity 
            style={[styles.button, styles.rejectButton]} 
            onPress={() => onReject(request.id)}
          >
            <Ionicons name="close-circle-outline" size={20} color="#fff" />
            <Text style={styles.buttonText}>Reject</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.button, styles.acceptButton]} 
            onPress={() => onAccept(request.id)}
          >
            <Ionicons name="checkmark-circle-outline" size={20} color="#fff" />
            <Text style={styles.buttonText}>Accept</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  serviceTypeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  serviceType: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginLeft: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: 'bold',
    marginLeft: 4,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    color: '#666',
    marginLeft: 8,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 12,
  },
  priceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  priceText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4CAF50',
    marginLeft: 4,
  },
  durationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  durationText: {
    fontSize: 14,
    color: '#666',
    marginLeft: 4,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 6,
  },
  acceptButton: {
    backgroundColor: '#4CAF50',
  },
  rejectButton: {
    backgroundColor: '#f44336',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default ServiceCard;
