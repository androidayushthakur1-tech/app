// ServiceTimerScreen - Active service tracking with timer
// Shows countdown, allows adding services, handles completion
// SERVER-SYNCED: Timer syncs with Firestore for real-time accuracy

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
  Modal,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { doc, getDoc, updateDoc, onSnapshot, collection, getDocs, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '../config/firebase';
import { checkNetwork, showNetworkError } from '../utils/networkHandler';

const ServiceTimerScreen = ({ navigation, route }) => {
  const { booking, providerId, autoStart } = route.params || {};
  
  const [timeRemaining, setTimeRemaining] = useState(0); // in seconds
  const [isRunning, setIsRunning] = useState(false);
  const [serviceStartTime, setServiceStartTime] = useState(null); // Server timestamp
  const [showExtendModal, setShowExtendModal] = useState(false);
  const [showServicesMenu, setShowServicesMenu] = useState(false);
  const [showAddonsModal, setShowAddonsModal] = useState(false);
  const [selectedService, setSelectedService] = useState(null);
  const [selectedAddons, setSelectedAddons] = useState([]);
  const [includeBaseService, setIncludeBaseService] = useState(true); // NEW: Base service toggle
  const [addedServices, setAddedServices] = useState([]);
  const [providerServices, setProviderServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [autoStartTriggered, setAutoStartTriggered] = useState(false);

  // Helper to safely convert any value to string
  const safeString = (value, fallback = '') => {
    if (value === null || value === undefined) return fallback;
    if (typeof value === 'string') return value;
    if (typeof value === 'number') return value.toString();
    if (typeof value === 'boolean') return value.toString();
    if (typeof value === 'object') {
      // For address objects
      if (value.streetAddress || value.city) {
        return `${value.houseNumber || ''} ${value.streetAddress || ''}, ${value.landmark || ''}, ${value.city || ''}, ${value.state || ''} ${value.pincode || ''}`.replace(/\s+/g, ' ').trim();
      }
      // For other objects, try to extract useful info
      if (value.fullName) return value.fullName;
      if (value.name) return value.name;
      return fallback;
    }
    return String(value);
  };

  // Fetch provider's portfolio services from Firestore
  useEffect(() => {
    const fetchProviderServices = async () => {
      try {
        const user = auth.currentUser;
        if (!user) return;

        // Get provider's selected service IDs
        const providerDoc = await getDoc(doc(db, 'serviceProviders', user.uid));
        if (!providerDoc.exists()) {
          if (__DEV__) {
            console.error('Provider not found');
          }
          setLoading(false);
          return;
        }

        const selectedServiceIds = providerDoc.data().selectedServices || [];
        
        if (selectedServiceIds.length === 0) {
          console.log('No services in portfolio');
          setProviderServices([]);
          setLoading(false);
          return;
        }

        // Fetch full service details from services collection
        const servicesSnapshot = await getDocs(collection(db, 'services'));
        const allServices = [];
        
        servicesSnapshot.forEach((doc) => {
          if (selectedServiceIds.includes(doc.id)) {
            allServices.push({
              id: doc.id,
              ...doc.data(),
            });
          }
        });

        console.log('✅ Loaded portfolio services:', allServices.length);
        setProviderServices(allServices);
        setLoading(false);
      } catch (error) {
        console.error('Error fetching services:', error);
        setLoading(false);
      }
    };

    fetchProviderServices();
  }, []);

  // Listen to real-time booking updates from Firestore
  useEffect(() => {
    if (!booking?.id) return;

    const unsubscribe = onSnapshot(
      doc(db, 'orders', booking.id),
      (docSnapshot) => {
        if (docSnapshot.exists()) {
          const data = docSnapshot.data();
          
          // Sync service start time from server
          if (data.serviceStartTime) {
            setServiceStartTime(data.serviceStartTime);
            setIsRunning(true);
          }
          
          // Sync added services
          if (data.addedServices) {
            setAddedServices(data.addedServices);
          }
        }
      },
      (error) => {
        console.error('Error listening to booking:', error);
      }
    );

    return () => unsubscribe();
  }, [booking?.id]);

  // Calculate time remaining from server timestamp
  useEffect(() => {
    if (!serviceStartTime || !booking?.duration) return;

    const calculateTimeRemaining = () => {
      const now = Date.now();
      const startTime = serviceStartTime.toMillis ? serviceStartTime.toMillis() : serviceStartTime;
      const totalDuration = parseInt(booking.duration) * 60 * 1000; // Convert to milliseconds
      
      // Add time from added services
      const additionalTime = addedServices.reduce((sum, service) => {
        return sum + (parseInt(service.duration || 0) * 60 * 1000);
      }, 0);
      
      const elapsedTime = now - startTime;
      const remainingTime = Math.max(0, (totalDuration + additionalTime - elapsedTime) / 1000);
      
      return Math.floor(remainingTime);
    };

    // Initial calculation
    setTimeRemaining(calculateTimeRemaining());

    // Update every second
    const interval = setInterval(() => {
      const remaining = calculateTimeRemaining();
      setTimeRemaining(remaining);
      
      // Check if 5 minutes remaining
      if (remaining === 300 && !showExtendModal) {
        setShowExtendModal(true);
      }
      
      // Check if time is up
      if (remaining <= 0) {
        handleServiceComplete();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [serviceStartTime, booking?.duration, addedServices]);

  // Initialize timer from booking duration (if not started)
  useEffect(() => {
    if (booking && booking.duration && !serviceStartTime) {
      const minutes = parseInt(booking.duration) || 30;
      setTimeRemaining(minutes * 60);
    }
  }, [booking, serviceStartTime]);

  // Auto-start timer if autoStart flag is passed
  useEffect(() => {
    if (autoStart && !autoStartTriggered && !isRunning && booking?.id) {
      console.log('🚀 Auto-starting timer for order:', booking.id);
      setAutoStartTriggered(true);
      handleStartService();
    }
  }, [autoStart, autoStartTriggered, isRunning, booking?.id]);

  const formatTime = (seconds) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleStartService = async () => {
    if (!booking?.id) return;

    try {
      // Save service start time to Firestore
      await updateDoc(doc(db, 'orders', booking.id), {
        serviceStartTime: serverTimestamp(),
        status: 'in-progress',
        updatedAt: serverTimestamp(),
      });

      setIsRunning(true);
      
      if (Platform.OS === 'web') {
        alert('✅ Service started! Timer is now running.');
      } else {
        Alert.alert('Service Started', 'Timer is now running and synced with server.');
      }
    } catch (error) {
      console.error('Error starting service:', error);
      if (Platform.OS === 'web') {
        alert('❌ Error starting service. Please try again.');
      } else {
        Alert.alert('Error', 'Failed to start service. Please try again.');
      }
    }
  };

  const handleAddService = async (service) => {
    // Filter addons to only show enabled ones
    const enabledAddons = service.addons?.filter(addon => 
      service.enabledAddons?.includes(addon.name)
    ) || [];

    // Check if service has enabled addons
    if (enabledAddons.length > 0) {
      // Create a modified service with only enabled addons
      const serviceWithEnabledAddons = {
        ...service,
        addons: enabledAddons
      };
      
      // Show addon selection modal
      setSelectedService(serviceWithEnabledAddons);
      setSelectedAddons([]);
      setIncludeBaseService(true); // Default to including base service
      setShowServicesMenu(false);
      setShowAddonsModal(true);
      return;
    }

    // No enabled addons, add service directly
    await addServiceWithAddons(service, [], true);
  };

  const toggleAddon = (addon) => {
    setSelectedAddons(prev => {
      const exists = prev.find(a => a.name === addon.name);
      if (exists) {
        return prev.filter(a => a.name !== addon.name);
      } else {
        return [...prev, addon];
      }
    });
  };

  const addServiceWithAddons = async (service, addons, includeBase = true) => {
    if (!booking?.id) return;

    // Validate selection
    if (!includeBase && addons.length === 0) {
      if (Platform.OS === 'web') {
        alert('❌ Please select at least the base service or one addon.');
      } else {
        Alert.alert('Selection Required', 'Please select at least the base service or one addon.');
      }
      return;
    }

    try {
      let updatedServices;
      let totalMinutes;
      let successMessage;
      let addedServiceDetails = [];

      if (includeBase) {
        // Original behavior: Add base service with addons
        const addonMinutes = addons.reduce((sum, addon) => sum + parseInt(addon.duration || 0), 0);
        totalMinutes = parseInt(service.duration || 30) + addonMinutes;

        const newService = {
          id: service.id,
          name: service.name,
          price: service.price || service.basePrice,
          duration: service.duration,
          quantity: 1,
          selectedAddons: addons,
        };

        updatedServices = [...addedServices, newService];
        successMessage = `${service.name}${addons.length > 0 ? ' with ' + addons.length + ' addon(s)' : ''} added (+${totalMinutes} min)`;
        
        // Track added service with timestamp
        addedServiceDetails.push({
          serviceId: service.id,
          serviceName: service.name,
          basePrice: service.price || service.basePrice,
          addons: addons.map(addon => ({
            name: addon.name,
            price: addon.price || 0,
            duration: addon.duration || 0,
          })),
          addedAt: new Date().toISOString(),
          paymentStatus: 'pending',
          paymentRequired: true,
        });
      } else {
        // New behavior: Add only addons without base service
        totalMinutes = addons.reduce((sum, addon) => sum + parseInt(addon.duration || 0), 0);
        
        const addonServices = addons.map(addon => ({
          id: `${service.id}-addon-${addon.name}`,
          name: `${service.name} - ${addon.name}`,
          price: addon.price || 0,
          duration: addon.duration || 0,
          quantity: 1,
          selectedAddons: [],
          isAddonOnly: true,
          parentService: service.name,
        }));

        updatedServices = [...addedServices, ...addonServices];
        successMessage = `${addons.length} addon(s) added (+${totalMinutes} min)`;
        
        // Track addons with timestamp
        addedServiceDetails.push({
          serviceId: service.id,
          serviceName: service.name,
          basePrice: 0,
          addons: addons.map(addon => ({
            name: addon.name,
            price: addon.price || 0,
            duration: addon.duration || 0,
          })),
          addedAt: new Date().toISOString(),
          paymentStatus: 'pending',
          paymentRequired: true,
          addonOnly: true,
        });
      }
      
      // Get existing order data
      const bookingDoc = await getDoc(doc(db, 'orders', booking.id));
      const orderData = bookingDoc.data() || {};
      const existingTrackedAddons = orderData.trackedAddons || [];
      const existingAdditionalServices = orderData.additionalServices || [];
      
      // Calculate price for new additions
      let newAdditionalPrice = 0;
      addedServiceDetails.forEach(item => {
        newAdditionalPrice += item.basePrice || 0;
        item.addons.forEach(addon => {
          newAdditionalPrice += addon.price || 0;
        });
      });
      
      // Transform to unified additionalServices format
      const user = auth.currentUser;
      const newAdditionalServices = addedServiceDetails.map(item => ({
        id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        serviceId: item.serviceId,
        name: item.serviceName + (item.addonOnly ? ' (Addons Only)' : ''),
        price: item.basePrice + item.addons.reduce((sum, a) => sum + (a.price || 0), 0),
        duration: parseInt(service.duration || 30) + item.addons.reduce((sum, a) => sum + parseInt(a.duration || 0), 0),
        quantity: 1,
        addons: item.addons,
        addedAt: serverTimestamp(),
        addedBy: user?.uid || '',
        payment: {
          status: 'pending',
          method: null,
          transactionId: null,
          paidAt: null,
          collectedBy: null,
        },
      }));
      
      // Calculate new totals
      const currentAdditionalTotal = orderData.additionalTotal || 0;
      const newAdditionalTotal = currentAdditionalTotal + newAdditionalPrice;
      const baseTotal = orderData.total || orderData.payment?.total || 0;
      const newGrandTotal = baseTotal + newAdditionalTotal;
      const currentAmountPaid = orderData.amountPaid || 0;
      const newAmountDue = newGrandTotal - currentAmountPaid;
      
      // Update Firestore with unified tracking
      await updateDoc(doc(db, 'orders', booking.id), {
        addedServices: updatedServices,
        trackedAddons: [...existingTrackedAddons, ...addedServiceDetails],
        additionalServices: [...existingAdditionalServices, ...newAdditionalServices],
        additionalTotal: newAdditionalTotal,
        grandTotal: newGrandTotal,
        amountDue: newAmountDue,
        requiresAddonPayment: true,
        updatedAt: serverTimestamp(),
      });

      setAddedServices(updatedServices);
      setShowServicesMenu(false);
      setShowAddonsModal(false);
      setSelectedService(null);
      setSelectedAddons([]);
      setIncludeBaseService(true);
      
      if (Platform.OS === 'web') {
        alert(`✅ ${successMessage}\n💳 Payment required for added services`);
      } else {
        Alert.alert('Service Added', `${successMessage}\n\n💳 Payment required for added services`);
      }
    } catch (error) {
      console.error('Error adding service:', error);
      if (Platform.OS === 'web') {
        alert('❌ Error adding service. Please try again.');
      } else {
        Alert.alert('Error', 'Failed to add service. Please try again.');
      }
    }
  };

  const handleExtendTime = async (minutes) => {
    if (!booking?.id) return;

    try {
      // Calculate new extended end time
      const extendedDuration = parseInt(booking.duration) + minutes;
      
      await updateDoc(doc(db, 'orders', booking.id), {
        duration: extendedDuration.toString(),
        extendedMinutes: minutes,
        updatedAt: serverTimestamp(),
      });

      setShowExtendModal(false);
      
      if (Platform.OS === 'web') {
        alert(`⏱️ Extended by ${minutes} minutes`);
      } else {
        Alert.alert('Time Extended', `Added ${minutes} minutes to service`);
      }
    } catch (error) {
      console.error('Error extending time:', error);
      if (Platform.OS === 'web') {
        alert('❌ Error extending time. Please try again.');
      } else {
        Alert.alert('Error', 'Failed to extend time. Please try again.');
      }
    }
  };

  const handleNoExtension = () => {
    setShowExtendModal(false);
  };

  const handleServiceComplete = async () => {
    const totalAmount = calculateTotalAmount();
    const hasAdditionalCharges = addedServices.length > 0;
    
    // Fetch latest tracked addons from Firestore before navigation
    let trackedAddons = [];
    try {
      const bookingDoc = await getDoc(doc(db, 'orders', booking.id));
      if (bookingDoc.exists()) {
        trackedAddons = bookingDoc.data().trackedAddons || [];
      }
    } catch (error) {
      if (__DEV__) {
        console.error('Error fetching tracked addons:', error);
      }
    }
    
    navigation.replace('ServiceCompletion', {
      booking: {
        ...booking,
        trackedAddons: trackedAddons, // Pass tracked addons
      },
      addedServices,
      totalAmount,
      hasAdditionalCharges,
    });
  };

  const calculateTotalAmount = () => {
    const baseAmount = parseFloat(booking?.totalPrice || 0);
    const additionalAmount = addedServices.reduce((sum, service) => {
      return sum + (service.price * service.quantity);
    }, 0);
    return baseAmount + additionalAmount;
  };

  const getTimerColor = () => {
    if (timeRemaining > 600) return '#10B981'; // Green > 10 min
    if (timeRemaining > 300) return '#F59E0B'; // Orange > 5 min
    return '#EF4444'; // Red < 5 min
  };

  if (!booking) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <Ionicons name="alert-circle" size={64} color="#EF4444" />
        <Text style={{ fontSize: 18, color: '#64748B', marginTop: 16 }}>No booking data found</Text>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginTop: 20 }}>
          <Text style={{ color: '#667eea', fontSize: 16, fontWeight: '600' }}>← Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <Ionicons name="hourglass-outline" size={64} color="#667eea" />
        <Text style={{ fontSize: 18, color: '#64748B', marginTop: 16 }}>Loading services...</Text>
      </View>
    );
  }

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
          <View style={styles.headerTextContainer}>
            <Text style={styles.headerTitle}>Service In Progress</Text>
            <Text style={styles.headerSubtitle}>{booking.service || booking.name}</Text>
          </View>
          <View style={styles.headerAction} />
        </View>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Timer Display - Ultra Attractive Card */}
        <View style={styles.timerSection}>
          <LinearGradient
            colors={[getTimerColor() + '15', getTimerColor() + '05']}
            style={styles.timerCardGradientBg}
          >
            <View style={styles.timerCard}>
              {/* Animated Icon Wrapper */}
              <View style={styles.timerIconWrapper}>
                <LinearGradient
                  colors={[getTimerColor(), getTimerColor() + 'DD']}
                  style={styles.timerIconBg}
                >
                  <Ionicons name="time-outline" size={40} color="#FFF" />
                </LinearGradient>
              </View>
              
              {/* Timer Label with Emoji */}
              <Text style={styles.timerLabel}>
                ⏱️ TIME REMAINING
              </Text>
              
              {/* Large Timer Display */}
              <LinearGradient
                colors={[getTimerColor(), getTimerColor() + 'EE']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.timerTextGradient}
              >
                <Text style={styles.timerText}>
                  {formatTime(timeRemaining)}
                </Text>
              </LinearGradient>
              
              {/* Progress Bar with Animation */}
              <View style={styles.progressBarContainer}>
                <View style={styles.progressBarBg}>
                  <LinearGradient
                    colors={[getTimerColor(), getTimerColor() + 'AA']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[
                      styles.progressBarFill,
                      { 
                        width: `${Math.max(2, Math.min(100, (timeRemaining / (parseFloat(booking.duration) * 60 + addedServices.reduce((sum, s) => sum + parseInt(s.duration || 0) * 60, 0))) * 100))}%` 
                      }
                    ]}
                  />
                </View>
                
                {/* Progress Percentage */}
                <Text style={styles.progressText}>
                  {Math.round((timeRemaining / (parseFloat(booking.duration) * 60 + addedServices.reduce((sum, s) => sum + parseInt(s.duration || 0) * 60, 0))) * 100)}% remaining
                </Text>
              </View>
              
              {/* Dynamic Status Message - Only show when running */}
              {isRunning && (
                <View style={[styles.statusBadge, { backgroundColor: getTimerColor() + '20', borderColor: getTimerColor() }]}>
                  <Text style={[styles.timerSubtext, { color: getTimerColor() }]}>
                    {timeRemaining > 1800 
                      ? '✨ Service running smoothly' 
                      : timeRemaining > 600 
                        ? '🚀 Halfway there - Great job!' 
                        : timeRemaining > 300 
                          ? '💪 Almost done - Keep going!' 
                          : '⏰ Finishing up soon'}
                  </Text>
                </View>
              )}
            </View>
          </LinearGradient>
        </View>

        {/* Control Buttons - Only Start (No Pause) */}
        <View style={styles.controlSection}>
          {!isRunning ? (
            <TouchableOpacity 
              style={styles.primaryControlBtn} 
              onPress={handleStartService}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={['#10B981', '#059669']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.controlBtnGradient}
              >
                <Ionicons name="play-circle" size={28} color="#FFF" />
                <Text style={styles.controlBtnText}>Start Service</Text>
                <Ionicons name="arrow-forward" size={20} color="#FFF" />
              </LinearGradient>
            </TouchableOpacity>
          ) : (
            <View style={styles.runningIndicator}>
              <LinearGradient
                colors={['#10B981', '#059669']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.runningBadge}
              >
                <View style={styles.pulseCircle} />
                <Text style={styles.runningText}>⚡ Service in Progress</Text>
              </LinearGradient>
              <Text style={styles.runningSubtext}>Timer is synced with server and cannot be paused</Text>
            </View>
          )}
        </View>

        {/* Customer Info - Elegant Card */}
        <View style={styles.infoCard}>
          <View style={styles.cardHeader}>
            <Ionicons name="person-circle" size={24} color="#667eea" />
            <Text style={styles.cardHeaderText}>Customer Details</Text>
          </View>
          
          <View style={styles.infoRow}>
            <View style={styles.infoIconWrapper}>
              <Ionicons name="person" size={18} color="#667eea" />
            </View>
            <View style={styles.infoTextContainer}>
              <Text style={styles.infoLabel}>Name</Text>
              <Text style={styles.infoValue}>{booking.customer || booking.customerName}</Text>
            </View>
          </View>
          
          <View style={styles.infoDivider} />
          
          <View style={styles.infoRow}>
            <View style={styles.infoIconWrapper}>
              <Ionicons name="location" size={18} color="#EF4444" />
            </View>
            <View style={styles.infoTextContainer}>
              <Text style={styles.infoLabel}>Location</Text>
              <Text style={styles.infoValue}>{safeString(booking.location || booking.address, 'Location not provided')}</Text>
            </View>
          </View>
        </View>

        {/* Add Services - Elegant Button */}
        <TouchableOpacity 
          style={styles.addServicesCard}
          onPress={() => setShowServicesMenu(true)}
          activeOpacity={0.8}
        >
          <View style={styles.addServicesIconBg}>
            <Ionicons name="add-circle" size={28} color="#667eea" />
          </View>
          <View style={styles.addServicesContent}>
            <Text style={styles.addServicesTitle}>Add More Services</Text>
            <Text style={styles.addServicesSubtitle}>Increase earnings & extend duration</Text>
          </View>
          <Ionicons name="chevron-forward" size={24} color="#CBD5E1" />
        </TouchableOpacity>

        {/* Added Services List - Elegant Cards */}
        {addedServices.length > 0 && (
          <View style={styles.addedServicesSection}>
            <View style={styles.sectionHeader}>
              <Ionicons name="checkmark-circle" size={20} color="#10B981" />
              <Text style={styles.sectionHeaderText}>Added Services</Text>
            </View>
            
            {addedServices.map((service, index) => (
              <View key={index} style={styles.addedServiceCard}>
                <View style={styles.addedServiceDot} />
                <View style={styles.addedServiceInfo}>
                  <Text style={styles.addedServiceName}>{service.name}</Text>
                  <Text style={styles.addedServiceDuration}>+{service.duration} min</Text>
                  
                  {/* Show selected addons if any */}
                  {service.selectedAddons && service.selectedAddons.length > 0 && (
                    <View style={styles.selectedAddonsContainer}>
                      {service.selectedAddons.map((addon, addonIndex) => (
                        <View key={addonIndex} style={styles.selectedAddonItem}>
                          <Ionicons name="add" size={10} color="#667eea" />
                          <Text style={styles.selectedAddonText}>
                            {addon.name}
                            {addon.price ? ` (+₹${addon.price})` : ''}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
                <Text style={styles.addedServicePrice}>₹{service.price}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Complete Button - Elegant */}
        <TouchableOpacity 
          style={styles.completeCard}
          onPress={handleServiceComplete}
          activeOpacity={0.8}
        >
          <LinearGradient
            colors={['#10B981', '#059669']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.completeGradient}
          >
            <Ionicons name="checkmark-circle" size={28} color="#FFF" />
            <Text style={styles.completeText}>Complete Service</Text>
            <Ionicons name="arrow-forward" size={24} color="#FFF" />
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>

      {/* Extend Time Modal */}
      <Modal
        visible={showExtendModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowExtendModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Ionicons name="time-outline" size={60} color="#F59E0B" />
            <Text style={styles.modalTitle}>5 Minutes Remaining!</Text>
            <Text style={styles.modalText}>
              Does the customer want to extend the service?
            </Text>
            
            <View style={styles.modalButtons}>
              <TouchableOpacity 
                style={styles.modalBtn}
                onPress={() => setShowServicesMenu(true) || setShowExtendModal(false)}
              >
                <Text style={styles.modalBtnTextPrimary}>Add Services</Text>
              </TouchableOpacity>
              
              <View style={styles.extendOptions}>
                <TouchableOpacity 
                  style={styles.timeBtn}
                  onPress={() => handleExtendTime(10)}
                >
                  <Text style={styles.timeBtnText}>+10 min</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={styles.timeBtn}
                  onPress={() => handleExtendTime(15)}
                >
                  <Text style={styles.timeBtnText}>+15 min</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={styles.timeBtn}
                  onPress={() => handleExtendTime(20)}
                >
                  <Text style={styles.timeBtnText}>+20 min</Text>
                </TouchableOpacity>
              </View>
            </View>
            
            <TouchableOpacity onPress={handleNoExtension}>
              <Text style={styles.modalSkipText}>No, Continue</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Services Menu Modal - Redesigned */}
      <Modal
        visible={showServicesMenu}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowServicesMenu(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.servicesModalContainer}>
            <View style={styles.modalHandle} />
            
            <View style={styles.servicesModalHeader}>
              <View>
                <Text style={styles.servicesModalTitle}>Add More Services</Text>
                <Text style={styles.servicesModalSubtitle}>
                  {providerServices.length} service{providerServices.length !== 1 ? 's' : ''} available
                </Text>
              </View>
              <TouchableOpacity 
                onPress={() => setShowServicesMenu(false)}
                style={styles.closeButton}
              >
                <Ionicons name="close-circle" size={32} color="#64748B" />
              </TouchableOpacity>
            </View>
            
            <ScrollView 
              style={styles.servicesScrollView}
              showsVerticalScrollIndicator={false}
            >
              {providerServices.length === 0 ? (
                <View style={styles.emptyServicesState}>
                  <View style={styles.emptyIconCircle}>
                    <Ionicons name="file-tray-outline" size={64} color="#94A3B8" />
                  </View>
                  <Text style={styles.emptyStateTitle}>No Services Available</Text>
                  <Text style={styles.emptyStateText}>
                    Add services to your portfolio from Services screen
                  </Text>
                </View>
              ) : (
                providerServices.map((service, index) => (
                  <TouchableOpacity 
                    key={service.id}
                    style={[
                      styles.serviceCard,
                      index === providerServices.length - 1 && styles.lastServiceCard
                    ]}
                    onPress={() => handleAddService(service)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.serviceCardLeft}>
                      <LinearGradient
                        colors={['#667eea', '#764ba2']}
                        style={styles.serviceIconBg}
                      >
                        <Ionicons name="construct" size={24} color="#FFF" />
                      </LinearGradient>
                      
                      <View style={styles.serviceCardInfo}>
                        <Text style={styles.serviceCardName}>{service.name}</Text>
                        <View style={styles.serviceCardMeta}>
                          <View style={styles.serviceMetaItem}>
                            <Ionicons name="time-outline" size={14} color="#667eea" />
                            <Text style={styles.serviceCardDuration}>{service.duration} min</Text>
                          </View>
                          <View style={styles.serviceMetaDivider} />
                          <View style={styles.serviceMetaItem}>
                            <Ionicons name="cash-outline" size={14} color="#10B981" />
                            <Text style={styles.serviceCardPrice}>₹{service.price || service.basePrice}</Text>
                          </View>
                        </View>
                        
                        {service.addons && service.addons.length > 0 && (
                          <View style={styles.addonsBadge}>
                            <Ionicons name="add-circle" size={12} color="#667eea" />
                            <Text style={styles.addonsBadgeText}>
                              {service.addons.length} addon{service.addons.length !== 1 ? 's' : ''} available
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                    
                    <Ionicons name="arrow-forward-circle" size={32} color="#667eea" />
                  </TouchableOpacity>
                ))
              )}
              
              <View style={{ height: 20 }} />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Addons Selection Modal */}
      <Modal
        visible={showAddonsModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowAddonsModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.addonsModalContainer}>
            <View style={styles.modalHandle} />
            
            <View style={styles.addonsModalHeader}>
              <View>
                <Text style={styles.addonsModalTitle}>Customize Service</Text>
                <Text style={styles.addonsModalSubtitle}>
                  {selectedService?.name}
                </Text>
              </View>
              <TouchableOpacity 
                onPress={() => {
                  setShowAddonsModal(false);
                  setShowServicesMenu(true);
                }}
                style={styles.closeButton}
              >
                <Ionicons name="close-circle" size={32} color="#64748B" />
              </TouchableOpacity>
            </View>
            
            <ScrollView 
              style={styles.addonsScrollView}
              showsVerticalScrollIndicator={false}
            >
              {/* Base Service */}
              <View style={styles.baseServiceSection}>
                <Text style={styles.sectionLabel}>BASE SERVICE (OPTIONAL)</Text>
                <TouchableOpacity 
                  style={[
                    styles.baseServiceCard,
                    includeBaseService && styles.baseServiceCardSelected
                  ]}
                  onPress={() => setIncludeBaseService(!includeBaseService)}
                  activeOpacity={0.7}
                >
                  <View style={styles.baseServiceInfo}>
                    <View style={styles.addonCheckbox}>
                      {includeBaseService ? (
                        <LinearGradient
                          colors={['#667eea', '#764ba2']}
                          style={styles.checkboxChecked}
                        >
                          <Ionicons name="checkmark" size={16} color="#FFF" />
                        </LinearGradient>
                      ) : (
                        <View style={styles.checkboxUnchecked} />
                      )}
                    </View>
                    <View style={styles.baseServiceText}>
                      <Text style={styles.baseServiceName}>{selectedService?.name}</Text>
                      <View style={styles.baseServiceMeta}>
                        <Text style={styles.baseServiceDuration}>{selectedService?.duration} min</Text>
                        <Text style={styles.baseServiceDivider}>•</Text>
                        <Text style={styles.baseServicePrice}>₹{selectedService?.price || selectedService?.basePrice}</Text>
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
              </View>

              {/* Addons */}
              {selectedService?.addons && selectedService.addons.length > 0 && (
                <View style={styles.addonsSection}>
                  <Text style={styles.sectionLabel}>
                    OPTIONAL ADD-ONS ({selectedService.addons.length})
                  </Text>
                  
                  {selectedService.addons.map((addon, index) => {
                    const isSelected = selectedAddons.find(a => a.name === addon.name);
                    return (
                      <TouchableOpacity 
                        key={index}
                        style={[
                          styles.addonCard,
                          isSelected && styles.addonCardSelected
                        ]}
                        onPress={() => toggleAddon(addon)}
                        activeOpacity={0.7}
                      >
                        <View style={styles.addonCheckbox}>
                          {isSelected ? (
                            <LinearGradient
                              colors={['#667eea', '#764ba2']}
                              style={styles.checkboxChecked}
                            >
                              <Ionicons name="checkmark" size={16} color="#FFF" />
                            </LinearGradient>
                          ) : (
                            <View style={styles.checkboxUnchecked} />
                          )}
                        </View>
                        
                        <View style={styles.addonInfo}>
                          <Text style={styles.addonName}>{addon.name}</Text>
                          {addon.description && (
                            <Text style={styles.addonDescription}>{addon.description}</Text>
                          )}
                          <View style={styles.addonMeta}>
                            {addon.duration && (
                              <>
                                <Ionicons name="time-outline" size={12} color="#667eea" />
                                <Text style={styles.addonDuration}>+{addon.duration} min</Text>
                              </>
                            )}
                            {addon.price && (
                              <>
                                <Text style={styles.addonMetaDivider}>•</Text>
                                <Ionicons name="cash-outline" size={12} color="#10B981" />
                                <Text style={styles.addonPrice}>+₹{addon.price}</Text>
                              </>
                            )}
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
              
              <View style={{ height: 100 }} />
            </ScrollView>

            {/* Fixed Footer */}
            <View style={styles.addonsModalFooter}>
              <View style={styles.addonsSummary}>
                <Text style={styles.summaryLabel}>Total</Text>
                <View style={styles.summaryDetails}>
                  <Text style={styles.summaryTime}>
                    {(includeBaseService ? parseInt(selectedService?.duration || 0) : 0) + selectedAddons.reduce((sum, a) => sum + parseInt(a.duration || 0), 0)} min
                  </Text>
                  <Text style={styles.summaryDivider}>•</Text>
                  <Text style={styles.summaryPrice}>
                    ₹{(includeBaseService ? parseInt(selectedService?.price || selectedService?.basePrice || 0) : 0) + selectedAddons.reduce((sum, a) => sum + parseInt(a.price || 0), 0)}
                  </Text>
                </View>
              </View>
              
              <TouchableOpacity
                style={[
                  styles.confirmButton,
                  (!includeBaseService && selectedAddons.length === 0) && styles.confirmButtonDisabled
                ]}
                onPress={() => addServiceWithAddons(selectedService, selectedAddons, includeBaseService)}
                activeOpacity={0.8}
                disabled={!includeBaseService && selectedAddons.length === 0}
              >
                <LinearGradient
                  colors={(!includeBaseService && selectedAddons.length === 0) ? ['#94A3B8', '#64748B'] : ['#10B981', '#059669']}
                  style={styles.confirmButtonGradient}
                >
                  <Ionicons name="checkmark-circle" size={24} color="#FFF" />
                  <Text style={styles.confirmButtonText}>
                    {!includeBaseService && selectedAddons.length === 0 
                      ? 'Select at least one'
                      : `Add ${includeBaseService ? 'Service' : ''}${includeBaseService && selectedAddons.length > 0 ? ' + ' : ''}${selectedAddons.length > 0 ? `${selectedAddons.length} addon${selectedAddons.length !== 1 ? 's' : ''}` : ''}`
                    }
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    paddingBottom: 16,
    paddingHorizontal: 20,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextContainer: {
    flex: 1,
    marginLeft: 12,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFF',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#FFF',
    opacity: 0.9,
    marginTop: 2,
  },
  headerAction: {
    width: 40,
  },
  content: {
    flex: 1,
  },
  
  // Timer Section - Elegant Design
  timerSection: {
    padding: 20,
  },
  timerCard: {
    backgroundColor: '#FFF',
    borderRadius: 24,
    padding: 32,
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
  },
  timerIconWrapper: {
    marginBottom: 16,
  },
  timerIconBg: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Timer Section - Ultra Attractive Design
  timerSection: {
    padding: 20,
  },
  timerCardGradientBg: {
    borderRadius: 28,
    padding: 4,
  },
  timerCard: {
    backgroundColor: '#FFF',
    borderRadius: 24,
    padding: 32,
    alignItems: 'center',
    elevation: 12,
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
  },
  timerIconWrapper: {
    marginBottom: 20,
  },
  timerIconBg: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  timerLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '700',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 2,
  },
  timerTextGradient: {
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 20,
    marginBottom: 24,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
  },
  timerText: {
    fontSize: 64,
    fontWeight: '900',
    color: '#FFF',
    letterSpacing: 4,
    textAlign: 'center',
  },
  progressBarContainer: {
    width: '100%',
    marginBottom: 16,
  },
  progressBarBg: {
    width: '100%',
    height: 10,
    backgroundColor: '#F1F5F9',
    borderRadius: 5,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 5,
  },
  progressText: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 8,
    fontWeight: '600',
  },
  statusBadge: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 20,
    borderWidth: 2,
    marginTop: 8,
  },
  timerSubtext: {
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  
  // Control Buttons - Elegant
  controlSection: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  primaryControlBtn: {
    borderRadius: 16,
    overflow: 'hidden',
    elevation: 8,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
  },
  controlBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    gap: 14,
  },
  controlBtnText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFF',
    letterSpacing: 0.5,
  },
  runningIndicator: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  runningBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    gap: 12,
  },
  pulseCircle: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#FFF',
  },
  runningText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFF',
  },
  runningSubtext: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
    fontStyle: 'italic',
  },
  secondaryControlBtn: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    gap: 12,
    borderWidth: 2,
    borderColor: '#F59E0B',
  },
  secondaryControlBtnText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#F59E0B',
  },
  
  // Info Card - Elegant
  infoCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 20,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 10,
  },
  cardHeaderText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoIconWrapper: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  infoTextContainer: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  infoValue: {
    fontSize: 15,
    color: '#1E293B',
    fontWeight: '600',
  },
  infoDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 12,
  },
  
  // Add Services Card - Elegant
  addServicesCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    borderWidth: 2,
    borderColor: '#EEF2FF',
  },
  addServicesIconBg: {
    marginRight: 16,
  },
  addServicesContent: {
    flex: 1,
  },
  addServicesTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 4,
  },
  addServicesSubtitle: {
    fontSize: 13,
    color: '#64748B',
  },
  
  // Added Services Section - Elegant
  addedServicesSection: {
    marginHorizontal: 20,
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  sectionHeaderText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E293B',
  },
  addedServiceCard: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    borderLeftWidth: 4,
    borderLeftColor: '#10B981',
  },
  addedServiceDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10B981',
    marginRight: 12,
  },
  addedServiceInfo: {
    flex: 1,
  },
  addedServiceName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 4,
  },
  addedServiceDuration: {
    fontSize: 12,
    color: '#10B981',
    fontWeight: '600',
  },
  addedServicePrice: {
    fontSize: 17,
    fontWeight: '700',
    color: '#10B981',
  },
  selectedAddonsContainer: {
    marginTop: 6,
    gap: 4,
  },
  selectedAddonItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  selectedAddonText: {
    fontSize: 11,
    color: '#667eea',
    fontWeight: '600',
  },
  
  // Complete Button - Elegant
  completeCard: {
    marginHorizontal: 20,
    marginBottom: 32,
    borderRadius: 16,
    overflow: 'hidden',
    elevation: 8,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
  },
  completeGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    gap: 12,
  },
  completeText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFF',
    letterSpacing: 0.5,
  },
  
  // Modal Styles - Elegant
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24,
    maxHeight: '80%',
  },
  modalHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#CBD5E1',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 20,
  },
  modalHeader: {
    paddingHorizontal: 24,
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1E293B',
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#64748B',
  },
  modalContent: {
    paddingHorizontal: 24,
  },
  serviceOption: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 18,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  serviceOptionActive: {
    backgroundColor: '#EEF2FF',
    borderColor: '#667eea',
  },
  serviceOptionLeft: {
    flex: 1,
    marginRight: 12,
  },
  serviceOptionName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 6,
  },
  serviceOptionDuration: {
    fontSize: 13,
    color: '#667eea',
    fontWeight: '600',
    marginBottom: 2,
  },
  serviceOptionDescription: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 18,
  },
  serviceOptionPrice: {
    fontSize: 20,
    fontWeight: '800',
    color: '#10B981',
  },
  modalFooter: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    marginTop: 20,
    gap: 12,
  },
  modalCancelBtn: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  modalCancelBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#64748B',
  },
  modalAddBtn: {
    flex: 1,
    borderRadius: 14,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  modalAddBtnGradient: {
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalAddBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFF',
  },
  
  // Extension Modal Styles - Elegant
  extensionOption: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  extensionOptionActive: {
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
  },
  extensionTime: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1E293B',
  },
  extensionPrice: {
    fontSize: 16,
    fontWeight: '700',
    color: '#F59E0B',
  },

  // Services Modal - New Styles
  servicesModalContainer: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24,
    maxHeight: '85%',
    elevation: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
  },
  servicesModalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  servicesModalTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1E293B',
    marginBottom: 4,
  },
  servicesModalSubtitle: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '500',
  },
  closeButton: {
    padding: 4,
  },
  servicesScrollView: {
    paddingHorizontal: 24,
    paddingTop: 20,
  },
  emptyServicesState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyIconCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 8,
  },
  emptyStateText: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 40,
  },
  serviceCard: {
    backgroundColor: '#FFF',
    borderRadius: 20,
    padding: 18,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 3,
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    borderWidth: 2,
    borderColor: '#F1F5F9',
  },
  lastServiceCard: {
    marginBottom: 0,
  },
  serviceCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  serviceIconBg: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
    elevation: 4,
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  serviceCardInfo: {
    flex: 1,
  },
  serviceCardName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 6,
  },
  serviceCardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  serviceMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  serviceCardDuration: {
    fontSize: 13,
    color: '#667eea',
    fontWeight: '600',
  },
  serviceMetaDivider: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    marginHorizontal: 8,
  },
  serviceCardPrice: {
    fontSize: 13,
    color: '#10B981',
    fontWeight: '700',
  },
  addonsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 6,
    alignSelf: 'flex-start',
    gap: 4,
  },
  addonsBadgeText: {
    fontSize: 11,
    color: '#667eea',
    fontWeight: '600',
  },

  // Addons Modal Styles
  addonsModalContainer: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingTop: 8,
    maxHeight: '90%',
    elevation: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
  },
  addonsModalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  addonsModalTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1E293B',
    marginBottom: 4,
  },
  addonsModalSubtitle: {
    fontSize: 14,
    color: '#667eea',
    fontWeight: '600',
  },
  addonsScrollView: {
    paddingHorizontal: 24,
    paddingTop: 20,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 1,
    marginBottom: 12,
  },
  baseServiceSection: {
    marginBottom: 24,
  },
  baseServiceCard: {
    backgroundColor: '#F0FDF4',
    borderRadius: 16,
    padding: 16,
    borderWidth: 2,
    borderColor: '#BBF7D0',
  },
  baseServiceInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  baseServiceText: {
    flex: 1,
  },
  baseServiceName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 4,
  },
  baseServiceMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  baseServiceDuration: {
    fontSize: 13,
    color: '#667eea',
    fontWeight: '600',
  },
  baseServiceDivider: {
    fontSize: 13,
    color: '#CBD5E1',
  },
  baseServicePrice: {
    fontSize: 13,
    color: '#10B981',
    fontWeight: '700',
  },
  addonsSection: {
    marginBottom: 24,
  },
  addonCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 16,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  addonCardSelected: {
    backgroundColor: '#EEF2FF',
    borderColor: '#667eea',
  },
  addonCheckbox: {
    marginRight: 12,
    marginTop: 2,
  },
  checkboxUnchecked: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFF',
  },
  checkboxChecked: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addonInfo: {
    flex: 1,
  },
  addonName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 4,
  },
  addonDescription: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 6,
    lineHeight: 18,
  },
  addonMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  addonDuration: {
    fontSize: 12,
    color: '#667eea',
    fontWeight: '600',
  },
  addonMetaDivider: {
    fontSize: 12,
    color: '#CBD5E1',
    marginHorizontal: 4,
  },
  addonPrice: {
    fontSize: 12,
    color: '#10B981',
    fontWeight: '700',
  },
  addonsModalFooter: {
    backgroundColor: '#FFF',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 16,
    elevation: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  addonsSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },
  summaryDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  summaryTime: {
    fontSize: 16,
    fontWeight: '700',
    color: '#667eea',
  },
  summaryDivider: {
    fontSize: 16,
    color: '#CBD5E1',
  },
  summaryPrice: {
    fontSize: 18,
    fontWeight: '800',
    color: '#10B981',
  },
  confirmButton: {
    borderRadius: 16,
    overflow: 'hidden',
    elevation: 6,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  confirmButtonDisabled: {
    opacity: 0.6,
    shadowOpacity: 0.1,
  },
  confirmButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    gap: 10,
  },
  confirmButtonText: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFF',
  },
  baseServiceCardSelected: {
    borderColor: '#667eea',
    borderWidth: 2,
  },
});

export default ServiceTimerScreen;
