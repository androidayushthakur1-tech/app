// ServicesScreen - Service Provider's Portfolio Management
// Allows service providers to select and manage services from Firebase database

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
  Modal,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { collection, getDocs, doc, updateDoc, arrayUnion, arrayRemove, getDoc } from 'firebase/firestore';
import { db, auth } from '../config/firebase';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../constants/theme';

const ServicesScreen = ({ navigation }) => {
  const [myServices, setMyServices] = useState([]);
  const [availableServices, setAvailableServices] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadServices();
  }, []);

  // Load services from Firebase
  const loadServices = async () => {
    try {
      setLoading(true);
      const user = auth.currentUser;
      
      if (!user) {
        Alert.alert('Error', 'Please login to view services');
        return;
      }

      // Get all available services from the 'services' collection in Firebase
      const servicesSnapshot = await getDocs(collection(db, 'services'));
      const allServices = servicesSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      
      // Get service provider's selected services
      const providerDoc = await getDoc(doc(db, 'serviceProviders', user.uid));
      const providerData = providerDoc.data();
      const selectedServiceIds = providerData?.selectedServices || [];
      
      // Separate services into "my services" and "available services"
      const myServicesList = allServices.filter(service => 
        selectedServiceIds.includes(service.id)
      );
      
      const availableServicesList = allServices.filter(service => 
        !selectedServiceIds.includes(service.id)
      );
      
      setMyServices(myServicesList);
      setAvailableServices(availableServicesList);
      
    } catch (error) {
      if (__DEV__) {
        console.error('Error loading services:', error);
      }
      Alert.alert('Error', 'Failed to load services. Please check your connection.');
    } finally {
      setLoading(false);
    }
  };

  // Add service to provider's portfolio
  const handleAddService = async (service) => {
    try {
      const user = auth.currentUser;
      if (!user) return;

      const providerRef = doc(db, 'serviceProviders', user.uid);
      
      // Add service ID to selectedServices array
      await updateDoc(providerRef, {
        selectedServices: arrayUnion(service.id)
      });

      // Update local state
      setMyServices([...myServices, service]);
      setAvailableServices(availableServices.filter(s => s.id !== service.id));
      
      Alert.alert('Success', `${service.name} added to your portfolio!`);
      setShowAddModal(false);
      
    } catch (error) {
      console.error('Error adding service:', error);
      Alert.alert('Error', 'Failed to add service');
    }
  };

  // Remove service from provider's portfolio
  const handleRemoveService = async (service) => {
    Alert.alert(
      'Remove Service',
      `Are you sure you want to remove "${service.name}" from your portfolio?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              const user = auth.currentUser;
              if (!user) return;

              const providerRef = doc(db, 'serviceProviders', user.uid);
              
              // Remove service ID from selectedServices array
              await updateDoc(providerRef, {
                selectedServices: arrayRemove(service.id)
              });

              // Update local state
              setMyServices(myServices.filter(s => s.id !== service.id));
              setAvailableServices([...availableServices, service]);
              
              Alert.alert('Success', `${service.name} removed from your portfolio`);
              
            } catch (error) {
              console.error('Error removing service:', error);
              Alert.alert('Error', 'Failed to remove service');
            }
          }
        }
      ]
    );
  };

  // Filter services based on search query
  const filteredAvailableServices = availableServices.filter(service =>
    service.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    service.category?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getServiceIcon = (category) => {
    const icons = {
      'Plumbing': 'build',
      'Electrical': 'flash',
      'HVAC': 'snow',
      'Carpentry': 'hammer',
      'Painting': 'brush',
      'Cleaning': 'water',
      'Appliance Repair': 'cog',
      'default': 'construct'
    };
    return icons[category] || icons.default;
  };

  const renderServiceCard = (service, isInPortfolio = false) => (
    <TouchableOpacity 
      key={service.id} 
      style={styles.serviceCard}
      onPress={() => isInPortfolio && navigation.navigate('ServiceDetails', { service })}
      disabled={!isInPortfolio}
    >
      <View style={styles.serviceHeader}>
        <View style={[styles.serviceIconContainer, { backgroundColor: COLORS.primaryLight + '20' }]}>
          <Ionicons name={getServiceIcon(service.category)} size={28} color={COLORS.primary} />
        </View>
        <View style={styles.serviceInfo}>
          <Text style={styles.serviceName}>{service.name}</Text>
          <Text style={styles.serviceCategory}>{service.category || 'General'}</Text>
        </View>
        {(service.price || service.basePrice || service.priceRangeStart) && (
          <Text style={styles.servicePrice}>
            ₹{service.price || service.basePrice || service.priceRangeStart}
          </Text>
        )}
      </View>
      
      {service.description && (
        <Text style={styles.serviceDescription}>{service.description}</Text>
      )}
      
      <View style={styles.serviceActions}>
        {isInPortfolio ? (
          <>
            <TouchableOpacity
              style={[styles.actionButton, styles.viewButton]}
              onPress={() => navigation.navigate('ServiceDetails', { service })}
            >
              <Ionicons name="eye-outline" size={18} color={COLORS.primary} />
              <Text style={[styles.actionButtonText, { color: COLORS.primary }]}>View Details</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionButton, styles.removeButton]}
              onPress={() => handleRemoveService(service)}
            >
              <Ionicons name="trash-outline" size={18} color={COLORS.error} />
              <Text style={[styles.actionButtonText, { color: COLORS.error }]}>Remove</Text>
            </TouchableOpacity>
          </>
        ) : (
          <TouchableOpacity
            style={[styles.actionButton, styles.addButton]}
            onPress={() => handleAddService(service)}
          >
            <Ionicons name="add-circle-outline" size={18} color={COLORS.white} />
            <Text style={[styles.actionButtonText, { color: COLORS.white }]}>Add to Portfolio</Text>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading services...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      
      {/* Header */}
      <LinearGradient
        colors={[COLORS.primary, COLORS.secondary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <Text style={styles.headerTitle}>My Services</Text>
        <Text style={styles.headerSubtitle}>Manage your service portfolio</Text>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Stats */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{myServices.length}</Text>
            <Text style={styles.statLabel}>Active Services</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{availableServices.length}</Text>
            <Text style={styles.statLabel}>Available</Text>
          </View>
        </View>

        {/* My Services Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>My Portfolio</Text>
          {myServices.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="briefcase-outline" size={64} color={COLORS.gray300} />
              <Text style={styles.emptyStateText}>No services in your portfolio</Text>
              <Text style={styles.emptyStateSubtext}>Add services from available options below</Text>
            </View>
          ) : (
            myServices.map(service => renderServiceCard(service, true))
          )}
        </View>

        {/* Add Services Button */}
        <TouchableOpacity
          style={styles.addServicesButton}
          onPress={() => setShowAddModal(true)}
        >
          <LinearGradient
            colors={[COLORS.primary, COLORS.secondary]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.addServicesButtonGradient}
          >
            <Ionicons name="add-circle" size={24} color={COLORS.white} />
            <Text style={styles.addServicesButtonText}>Add New Service</Text>
          </LinearGradient>
        </TouchableOpacity>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Add Service Modal */}
      <Modal
        visible={showAddModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowAddModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Service</Text>
              <TouchableOpacity onPress={() => setShowAddModal(false)}>
                <Ionicons name="close" size={28} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            {/* Search */}
            <View style={styles.searchContainer}>
              <Ionicons name="search" size={20} color={COLORS.textSecondary} style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search services..."
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholderTextColor={COLORS.textTertiary}
              />
            </View>

            <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
              {filteredAvailableServices.length === 0 ? (
                <View style={styles.emptyState}>
                  <Ionicons name="search-outline" size={64} color={COLORS.gray300} />
                  <Text style={styles.emptyStateText}>No services found</Text>
                </View>
              ) : (
                filteredAvailableServices.map(service => renderServiceCard(service, false))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  loadingText: {
    marginTop: SPACING.lg,
    fontSize: TYPOGRAPHY.body1,
    color: COLORS.textSecondary,
  },
  header: {
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: SPACING.xl,
    paddingHorizontal: SPACING.lg,
  },
  headerTitle: {
    fontSize: TYPOGRAPHY.h2,
    fontWeight: '800',
    color: COLORS.white,
    marginBottom: SPACING.xs,
  },
  headerSubtitle: {
    fontSize: TYPOGRAPHY.body2,
    color: COLORS.white,
    opacity: 0.9,
  },
  content: {
    flex: 1,
    padding: SPACING.lg,
  },
  statsContainer: {
    flexDirection: 'row',
    marginBottom: SPACING.xl,
    gap: SPACING.md,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    padding: SPACING.lg,
    borderRadius: BORDER_RADIUS.lg,
    alignItems: 'center',
    ...SHADOWS.card,
  },
  statValue: {
    fontSize: TYPOGRAPHY.h2,
    fontWeight: '800',
    color: COLORS.primary,
    marginBottom: SPACING.xs,
  },
  statLabel: {
    fontSize: TYPOGRAPHY.body3,
    color: COLORS.textSecondary,
  },
  section: {
    marginBottom: SPACING.xl,
  },
  sectionTitle: {
    fontSize: TYPOGRAPHY.h4,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.lg,
  },
  serviceCard: {
    backgroundColor: COLORS.white,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    ...SHADOWS.card,
  },
  serviceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  serviceIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  serviceInfo: {
    flex: 1,
  },
  serviceName: {
    fontSize: TYPOGRAPHY.h6,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  serviceCategory: {
    fontSize: TYPOGRAPHY.body3,
    color: COLORS.textSecondary,
  },
  servicePrice: {
    fontSize: TYPOGRAPHY.h5,
    fontWeight: '700',
    color: COLORS.primary,
  },
  serviceDescription: {
    fontSize: TYPOGRAPHY.body2,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginBottom: SPACING.md,
  },
  serviceActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    gap: SPACING.xs,
  },
  addButton: {
    backgroundColor: COLORS.primary,
  },
  viewButton: {
    backgroundColor: COLORS.white,
    borderWidth: 2,
    borderColor: COLORS.primary,
    flex: 1,
    marginRight: SPACING.xs,
  },
  removeButton: {
    backgroundColor: COLORS.errorLight,
    borderWidth: 1,
    borderColor: COLORS.error,
    flex: 1,
  },
  actionButtonText: {
    fontSize: TYPOGRAPHY.body2,
    fontWeight: '600',
  },
  addServicesButton: {
    marginVertical: SPACING.lg,
  },
  addServicesButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.lg,
    borderRadius: BORDER_RADIUS.lg,
    gap: SPACING.sm,
    ...SHADOWS.medium,
  },
  addServicesButtonText: {
    fontSize: TYPOGRAPHY.h6,
    fontWeight: '700',
    color: COLORS.white,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.huge,
  },
  emptyStateText: {
    fontSize: TYPOGRAPHY.body1,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: SPACING.lg,
  },
  emptyStateSubtext: {
    fontSize: TYPOGRAPHY.body2,
    color: COLORS.textTertiary,
    marginTop: SPACING.xs,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: BORDER_RADIUS.xl,
    borderTopRightRadius: BORDER_RADIUS.xl,
    paddingTop: SPACING.xl,
    paddingHorizontal: SPACING.lg,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  modalTitle: {
    fontSize: TYPOGRAPHY.h3,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.gray100,
    borderRadius: BORDER_RADIUS.md,
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.lg,
  },
  searchIcon: {
    marginRight: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    paddingVertical: SPACING.md,
    fontSize: TYPOGRAPHY.body1,
    color: COLORS.textPrimary,
  },
  modalScroll: {
    maxHeight: 500,
  },
});

export default ServicesScreen;
