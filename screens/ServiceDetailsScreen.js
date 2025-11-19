// ServiceDetailsScreen - Detailed view and edit for a service
// Allows service providers to view/edit service pricing, description, availability

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
  StatusBar,
  TextInput,
  Alert,
  Switch,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db, auth } from '../config/firebase';

const ServiceDetailsScreen = ({ navigation, route }) => {
  const { service: rawService } = route.params || {};
  
  // Normalize service data to handle different field names from Firebase
  const normalizeService = (svc) => {
    if (!svc) {
      return {
        id: '1',
        name: 'Service',
        category: 'General',
        description: 'No description available',
        whatsIncluded: [],
        price: 0,
        duration: '30 min',
        isActive: true,
        icon: 'construct',
        addons: [],
      };
    }
    
    return {
      id: svc.id || '1',
      name: svc.name || svc.serviceName || 'Service',
      category: svc.category || 'General',
      description: svc.description || svc.serviceDescription || 'No description available',
      whatsIncluded: svc.whatsIncluded || svc.included || svc.features || [],
      price: svc.price || svc.priceRangeStart || 0,
      duration: svc.duration || svc.estimatedDuration || '30 min',
      isActive: svc.isActive !== undefined ? svc.isActive : true,
      icon: svc.icon || 'construct',
      addons: svc.addons || [],
    };
  };

  const initialService = normalizeService(rawService);
  const [service, setService] = useState(initialService);
  const [isEditing, setIsEditing] = useState(false);
  const [editedService, setEditedService] = useState({ ...initialService });
  
  // Real stats from Firebase
  const [stats, setStats] = useState({
    totalBookings: 0,
    averageRating: 0,
    totalRevenue: 0,
    loading: true,
  });

  useEffect(() => {
    fetchServiceStats();
  }, [service.id]);

  const fetchServiceStats = async () => {
    try {
      const user = auth.currentUser;
      if (!user || !service.id) return;

      console.log('🔍 Fetching stats for service:', service.name, 'Service ID:', service.id);

      // Query all orders accepted by this provider
      const ordersRef = collection(db, 'orders');
      const q = query(
        ordersRef,
        where('acceptedBy', '==', user.uid)
      );

      const ordersSnapshot = await getDocs(q);
      console.log('📦 Total orders by provider:', ordersSnapshot.size);
      
      let totalBookings = 0;
      let totalRatingSum = 0;
      let ratingCount = 0;
      let totalRevenue = 0;

      ordersSnapshot.forEach((doc) => {
        const orderData = doc.data();
        
        // Check if this order is for the current service
        // Match by service ID or service name
        const items = orderData.items || [];
        const serviceName = orderData.serviceName || '';
        const serviceId = orderData.serviceId || '';
        
        let isThisService = false;
        
        // Check if service ID matches
        if (serviceId === service.id) {
          isThisService = true;
        }
        
        // Check if service name matches (in items array or root level)
        if (serviceName === service.name) {
          isThisService = true;
        }
        
        // Check in items array
        items.forEach(item => {
          if (item.id === service.id || item.name === service.name) {
            isThisService = true;
          }
        });
        
        if (!isThisService) return; // Skip this order if not for this service
        
        // Count bookings
        totalBookings++;
        
        // Calculate rating
        if (orderData.rating && orderData.rating > 0) {
          totalRatingSum += orderData.rating;
          ratingCount++;
        }
        
        // Calculate revenue (100% to partner)
        const orderAmount = orderData.totalPrice || orderData.payment?.total || 0;
        totalRevenue += orderAmount;
        
        console.log('✅ Matched order:', doc.id, 'Amount:', orderAmount);
      });

      const averageRating = ratingCount > 0 ? (totalRatingSum / ratingCount) : 0;

      console.log('📊 Final stats:', { totalBookings, averageRating, totalRevenue });

      setStats({
        totalBookings,
        averageRating,
        totalRevenue,
        loading: false,
      });

    } catch (error) {
      console.error('❌ Error fetching service stats:', error);
      setStats({ totalBookings: 0, averageRating: 0, totalRevenue: 0, loading: false });
    }
  };

  const handleSave = () => {
    // In a real app, save to Firebase here
    Alert.alert(
      'Success',
      'Service details updated successfully!',
      [
        {
          text: 'OK',
          onPress: () => {
            setService(editedService);
            setIsEditing(false);
          }
        }
      ]
    );
  };

  const handleCancel = () => {
    setEditedService({ ...service });
    setIsEditing(false);
  };

  const handleRemoveService = () => {
    Alert.alert(
      'Remove Service',
      'Are you sure you want to remove this service from your portfolio?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            Alert.alert('Removed', 'Service removed from your portfolio');
            navigation.goBack();
          }
        }
      ]
    );
  };

  const InfoCard = ({ icon, title, value, color, onEdit }) => (
    <View style={styles.infoCard}>
      <View style={[styles.infoIcon, { backgroundColor: color + '20' }]}>
        <Ionicons name={icon} size={24} color={color} />
      </View>
      <View style={styles.infoContent}>
        <Text style={styles.infoTitle}>{title}</Text>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
    </View>
  );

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
          <Text style={styles.headerTitle}>Service Details</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Service Icon */}
        <View style={styles.serviceIconContainer}>
          <View style={styles.serviceIconCircle}>
            <Ionicons name={service.icon || 'construct'} size={48} color="#667eea" />
          </View>
          <Text style={styles.serviceName}>{service.name || 'Service'}</Text>
          <Text style={styles.serviceCategory}>{service.category || 'General'}</Text>
        </View>
      </LinearGradient>

      {/* Content */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Status Display */}
        <View style={styles.statusCard}>
          <View style={styles.statusRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.statusLabel}>Service Status</Text>
              <Text style={styles.statusSubtext}>
                {service.isActive ? 'Accepting bookings' : 'Not accepting bookings'}
              </Text>
            </View>
            <View style={[styles.statusBadge, service.isActive ? styles.activeBadge : styles.inactiveBadge]}>
              <Text style={[styles.statusBadgeText, service.isActive ? styles.activeText : styles.inactiveText]}>
                {service.isActive ? 'Active' : 'Inactive'}
              </Text>
            </View>
          </View>
        </View>

        {/* Pricing Information */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Pricing Details</Text>
          
          <View style={styles.pricingRow}>
            <View style={styles.pricingInfo}>
              <Ionicons name="cash-outline" size={20} color="#667eea" />
              <Text style={styles.pricingLabel}>Base Price</Text>
            </View>
            <Text style={styles.priceValue}>
              {service.price > 0 ? `₹${service.price}` : '₹-'}
            </Text>
          </View>

          <View style={styles.pricingRow}>
            <View style={styles.pricingInfo}>
              <Ionicons name="hourglass-outline" size={20} color="#F59E0B" />
              <Text style={styles.pricingLabel}>Estimated Duration</Text>
            </View>
            <Text style={styles.priceValue}>
              {service.duration || 'Not specified'}
            </Text>
          </View>
        </View>

        {/* Addons Section */}
        {service.addons && service.addons.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Available Add-ons</Text>
            {service.addons.map((addon, index) => (
              <View key={index} style={styles.addonRow}>
                <View style={styles.addonInfo}>
                  <Ionicons name="add-circle-outline" size={18} color="#10B981" />
                  <Text style={styles.addonName}>{addon.name || 'Add-on'}</Text>
                </View>
                <Text style={styles.addonPrice}>₹{addon.price || 0}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Description */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Service Description</Text>
          <Text style={styles.descriptionText}>
            {service.description || 'No description available'}
          </Text>
        </View>

        {/* What's Included */}
        {service.whatsIncluded && service.whatsIncluded.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>What's Included</Text>
            {service.whatsIncluded.map((item, index) => (
              <View key={index} style={styles.includedItem}>
                <Ionicons name="checkmark-circle" size={20} color="#10B981" />
                <Text style={styles.includedText}>{item}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Quick Stats */}
        {stats.loading ? (
          <View style={styles.statsLoadingContainer}>
            <ActivityIndicator size="large" color="#667eea" />
            <Text style={styles.statsLoadingText}>Loading statistics...</Text>
          </View>
        ) : (
          <View style={styles.statsContainer}>
            <InfoCard
              icon="people"
              title="Total Bookings"
              value={String(stats.totalBookings)}
              color="#667eea"
            />
            <InfoCard
              icon="star"
              title="Rating"
              value={stats.averageRating > 0 ? stats.averageRating.toFixed(1) : 'No ratings yet'}
              color="#F59E0B"
            />
            <InfoCard
              icon="cash"
              title="Total Earned"
              value={stats.totalRevenue > 0 ? `₹${stats.totalRevenue.toLocaleString('en-IN')}` : '₹0'}
              color="#10B981"
            />
          </View>
        )}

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
  editButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceIconContainer: {
    alignItems: 'center',
  },
  serviceIconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
  },
  serviceName: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFF',
    marginBottom: 4,
  },
  serviceCategory: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.9)',
  },
  content: {
    flex: 1,
    marginTop: -20,
  },
  statusCard: {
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
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 4,
  },
  statusSubtext: {
    fontSize: 13,
    color: '#64748B',
  },
  statusBadge: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeBadge: {
    backgroundColor: '#D1FAE5',
  },
  inactiveBadge: {
    backgroundColor: '#FEE2E2',
  },
  statusBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  activeText: {
    color: '#059669',
  },
  inactiveText: {
    color: '#DC2626',
  },
  card: {
    backgroundColor: '#FFF',
    marginHorizontal: 20,
    marginTop: 16,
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
  pricingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  pricingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pricingLabel: {
    fontSize: 14,
    color: '#475569',
    fontWeight: '600',
  },
  priceValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
  },
  priceInput: {
    fontSize: 16,
    fontWeight: '700',
    color: '#667eea',
    borderWidth: 2,
    borderColor: '#667eea',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    minWidth: 80,
    textAlign: 'right',
  },
  durationInput: {
    fontSize: 14,
    color: '#667eea',
    borderWidth: 2,
    borderColor: '#667eea',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    minWidth: 120,
    textAlign: 'right',
  },
  descriptionText: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 22,
  },
  descriptionInput: {
    fontSize: 14,
    color: '#1E293B',
    borderWidth: 2,
    borderColor: '#667eea',
    borderRadius: 12,
    padding: 12,
    minHeight: 120,
    lineHeight: 20,
  },
  addonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  addonInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  addonName: {
    fontSize: 14,
    color: '#475569',
    fontWeight: '500',
  },
  addonPrice: {
    fontSize: 15,
    fontWeight: '700',
    color: '#10B981',
  },
  statsLoadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    marginHorizontal: 20,
    marginTop: 16,
  },
  statsLoadingText: {
    fontSize: 14,
    color: '#64748B',
    marginTop: 12,
  },
  includedItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 12,
  },
  includedText: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 20,
    flex: 1,
  },
  statsContainer: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 16,
    gap: 10,
  },
  infoCard: {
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
  infoIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  infoContent: {
    alignItems: 'center',
  },
  infoTitle: {
    fontSize: 11,
    color: '#64748B',
    marginBottom: 4,
    textAlign: 'center',
  },
  infoValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1E293B',
  },
  actionButtons: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 24,
    gap: 12,
  },
  actionBtn: {
    flex: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  cancelBtn: {
    backgroundColor: '#FFF',
    borderWidth: 2,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 14,
  },
  cancelBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#64748B',
  },
  saveBtnGradient: {
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFF',
  },
  removeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF',
    marginHorizontal: 20,
    marginTop: 24,
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#FEE2E2',
    gap: 8,
  },
  removeButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#EF4444',
  },
});

export default ServiceDetailsScreen;
