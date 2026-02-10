// RapsApp Partner Portal - Dashboard Screen
// Main Partner Dashboard with Smart Service Request Matching

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
  StatusBar,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Linking,
  Dimensions,
  Image,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { auth, db } from '../config/firebase';
import { doc, getDoc } from 'firebase/firestore';
import {
  getMatchingRequests,
  getAcceptedRequests,
  getCompletedRequests,
  acceptRequest,
  ignoreRequest,
  getProviderStats,
} from '../services/requestService';
import { getCustomerAverageRating } from '../services/feedbackService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Helper for development-only logging
const DEV_LOG = __DEV__ ? console.log : () => {};
const DEV_ERROR = __DEV__ ? console.error : () => {};

const DashboardScreen = ({ navigation, route }) => {
  const [activeTab, setActiveTab] = useState(route.params?.initialTab || 'new'); // new, accepted, active, completed
  const [newRequests, setNewRequests] = useState([]);
  const [acceptedRequests, setAcceptedRequests] = useState([]);
  const [activeRequests, setActiveRequests] = useState([]);
  const [completedRequests, setCompletedRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState({
    activeRequests: 0,
    completedRequests: 0,
    totalEarnings: 0,
  });
  const [userData, setUserData] = useState({ fullName: 'Partner', profilePicture: null });
  
  const scrollViewRef = useRef(null);
  const tabScrollRef = useRef(null);
  const newScrollRef = useRef(null);
  const acceptedScrollRef = useRef(null);
  const activeScrollRef = useRef(null);
  const completedScrollRef = useRef(null);
  const [itemLayouts, setItemLayouts] = useState({}); // { [id]: y }

  useEffect(() => {
    loadAllData();
  }, []);

  // Update tab when route params change
  useEffect(() => {
    if (route.params?.initialTab) {
      setActiveTab(route.params.initialTab);
    }
  }, [route.params?.initialTab]);

  // Auto-scroll to highlighted order if provided via navigation params
  useEffect(() => {
    const highlightId = route.params?.highlightOrderId || null;
    if (!highlightId) return;
    // Only attempt if active tab is 'active'
    if (activeTab !== 'active') return;

    // Wait a tick for layouts to be measured
    const t = setTimeout(() => {
      const y = itemLayouts[highlightId];
      if (y != null && activeScrollRef.current) {
        try {
          activeScrollRef.current.scrollTo({ y: Math.max(0, y - 10), animated: true });
        } catch (e) {
          DEV_ERROR('Scroll error:', e);
        }
      }
    }, 300);

    return () => clearTimeout(t);
  }, [route.params?.highlightOrderId, activeTab, itemLayouts]);

  // Load all dashboard data
  const loadAllData = async () => {
    try {
      setLoading(true);
      const user = auth.currentUser;
      
      if (!user) {
        Alert.alert('Error', 'Please login to continue');
        return;
      }

      // Load user profile data
      try {
        const userDoc = await getDoc(doc(db, 'serviceProviders', user.uid));
        if (userDoc.exists()) {
          const data = userDoc.data();
          setUserData({
            fullName: data.fullName || 'Partner',
            profilePicture: data.profilePicture || data.photoURL || null,
          });
        }
      } catch (error) {
        DEV_ERROR('Error loading user data:', error);
      }
      
      if (!user) {
        Alert.alert('Error', 'Please login to continue');
        return;
      }

      const providerId = user.uid;

      // Load all data in parallel with error handling
      const [newResult, activeResult, completedResult, statsResult] = await Promise.all([
        getMatchingRequests(providerId).catch(err => {
          DEV_ERROR('Error in getMatchingRequests:', err);
          return { success: false, data: [], error: err.message };
        }),
        getAcceptedRequests(providerId).catch(err => {
          DEV_ERROR('Error in getAcceptedRequests:', err);
          return { success: false, data: [], error: err.message };
        }),
        getCompletedRequests(providerId).catch(err => {
          DEV_ERROR('Error in getCompletedRequests:', err);
          return { success: false, data: [], error: err.message };
        }),
        getProviderStats(providerId).catch(err => {
          DEV_ERROR('Error in getProviderStats:', err);
          return { success: false, data: {}, error: err.message };
        }),
      ]);

      DEV_LOG('📊 Results:', { 
        new: newResult?.success, 
        active: activeResult?.success, 
        completed: completedResult?.success 
      });

      if (newResult && newResult.success) {
        setNewRequests(newResult.data || []);
        DEV_LOG('✅ Loaded new requests:', newResult.data?.length || 0);
      } else {
        setNewRequests([]);
        DEV_LOG('⚠️ No new requests or error:', newResult?.error);
      }

      if (activeResult && activeResult.success) {
        const allAcceptedOrders = activeResult.data || [];
        
        // Separate based on service status, NOT time
        const accepted = [];
        const active = [];
        
        allAcceptedOrders.forEach(order => {
          // Only move to "Active" if service has actually STARTED
          if (order.status === 'in-progress') {
            active.push(order);
          } else {
            // Keep in "Accepted" until service starts
            accepted.push(order);
          }
        });
        
        setAcceptedRequests(accepted);
        setActiveRequests(active);
        DEV_LOG('✅ Separated requests - Accepted:', accepted.length, 'Active:', active.length);
      } else {
        setAcceptedRequests([]);
        setActiveRequests([]);
      }

      if (completedResult && completedResult.success) {
        setCompletedRequests(completedResult.data || []);
        DEV_LOG('✅ Loaded completed requests:', completedResult.data?.length || 0);
      } else {
        setCompletedRequests([]);
      }

      if (statsResult && statsResult.success) {
        setStats(statsResult.data || {});
      }

    } catch (error) {
      DEV_ERROR('❌ Error loading dashboard data:', error);
      Alert.alert('Error', 'Failed to load dashboard data: ' + error.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Handle pull to refresh
  const onRefresh = () => {
    setRefreshing(true);
    loadAllData();
  };

  // Handle accept request
  const handleAcceptRequest = async (requestId) => {
    try {
      DEV_LOG('🎯 Accept button clicked for order:', requestId);
      
      Alert.alert(
        'Accept Request',
        'Do you want to accept this service request?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Accept',
            onPress: async () => {
              DEV_LOG('✅ User confirmed acceptance for:', requestId);
              const user = auth.currentUser;
              if (!user) {
                DEV_LOG('❌ No user logged in');
                return;
              }

              DEV_LOG('📤 Calling acceptRequest with provider:', user.uid, 'order:', requestId);
              const result = await acceptRequest(user.uid, requestId);

              DEV_LOG('📥 Result from acceptRequest:', result);
              if (result.success) {
                Alert.alert('Success! 🎉', 'Request accepted successfully!');
                loadAllData(); // Refresh data
              } else {
                Alert.alert('Error', result.error || 'Failed to accept request');
              }
            },
          },
        ]
      );
    } catch (error) {
      DEV_ERROR('❌ Error accepting request:', error);
      Alert.alert('Error', 'Failed to accept request');
    }
  };

  // Handle ignore request
  const handleIgnoreRequest = async (requestId) => {
    try {
      const user = auth.currentUser;
      if (!user) return;

      const result = await ignoreRequest(user.uid, requestId);

      if (result.success) {
        // Remove from UI immediately
        setNewRequests(prev => prev.filter(req => req.id !== requestId));
      } else {
        Alert.alert('Error', result.error || 'Failed to ignore request');
      }
    } catch (error) {
      DEV_ERROR('❌ Error ignoring request:', error);
    }
  };

  // Handle start service
  const handleStartService = async (request) => {
    try {
      const user = auth.currentUser;
      if (!user) {
        Alert.alert('Error', 'Please login to continue');
        return;
      }

      // Navigate directly to ServiceTimer to start the service
      navigation.navigate('ServiceTimer', { 
        booking: request,
        orderId: request.id || request.orderId 
      });
    } catch (error) {
      DEV_ERROR('❌ Error starting service:', error);
      Alert.alert('Error', 'Failed to start service');
    }
  };

  // Get current requests based on active tab
  const getCurrentRequests = () => {
    switch (activeTab) {
      case 'new':
        return newRequests;
      case 'accepted':
        return acceptedRequests;
      case 'active':
        return activeRequests;
      case 'completed':
        return completedRequests;
      default:
        return [];
    }
  };

  // Handle tab change with scroll
  const handleTabChange = (tab) => {
    setActiveTab(tab);
    // Scroll to the appropriate position
    const tabs = ['new', 'accepted', 'active', 'completed'];
    const index = tabs.indexOf(tab);
    if (scrollViewRef.current && index !== -1) {
      scrollViewRef.current.scrollTo({
        x: index * SCREEN_WIDTH,
        animated: true,
      });
    }
  };

  // Handle swipe scroll end
  const handleScrollEnd = (event) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    const index = Math.round(offsetX / SCREEN_WIDTH);
    const tabs = ['new', 'accepted', 'active', 'completed'];
    if (tabs[index] && tabs[index] !== activeTab) {
      setActiveTab(tabs[index]);
    }
  };

  const requests = getCurrentRequests();

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#667eea" translucent={false} />
      
      {/* Header */}
      <LinearGradient
        colors={['#667eea', '#764ba2']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <View style={styles.headerLeft}>
            <Text style={styles.headerTitle}>Requests</Text>
            <Text style={styles.headerSubtitle}>Manage your service orders</Text>
          </View>
          <TouchableOpacity 
            style={styles.profileButton}
            onPress={() => navigation.navigate('Account')}
            activeOpacity={0.8}
          >
            {userData.profilePicture ? (
              <Image 
                source={{ uri: userData.profilePicture }} 
                style={styles.profileImage}
              />
            ) : (
              <View style={styles.profilePlaceholder}>
                <Text style={styles.profileInitial}>
                  {userData.fullName ? userData.fullName.charAt(0).toUpperCase() : 'P'}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {/* Content Section */}
      <View style={styles.contentSection}>
        {/* Modern Tab Switcher */}
        <View style={styles.tabContainer}>
          <View style={styles.tabWrapper}>
            <TouchableOpacity
              style={[styles.tab, activeTab === 'new' && styles.activeTab]}
              onPress={() => handleTabChange('new')}
              activeOpacity={0.7}
            >
              <View style={[styles.tabIconBadge, activeTab === 'new' && styles.activeTabIconBadge]}>
                <Ionicons 
                  name="megaphone" 
                  size={16} 
                  color={activeTab === 'new' ? '#FFF' : '#94A3B8'} 
                />
              </View>
              <Text style={[styles.tabText, activeTab === 'new' && styles.activeTabText]}>
                New
              </Text>
              {newRequests.length > 0 && (
                <View style={styles.tabBadge}>
                  <Text style={styles.tabBadgeText}>{newRequests.length}</Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tab, activeTab === 'accepted' && styles.activeTab]}
              onPress={() => handleTabChange('accepted')}
              activeOpacity={0.7}
            >
              <View style={[styles.tabIconBadge, activeTab === 'accepted' && styles.activeTabIconBadge]}>
                <Ionicons 
                  name="checkmark-circle" 
                  size={16} 
                  color={activeTab === 'accepted' ? '#FFF' : '#94A3B8'} 
                />
              </View>
              <Text style={[styles.tabText, activeTab === 'accepted' && styles.activeTabText]}>
                Accepted
              </Text>
              {acceptedRequests.length > 0 && (
                <View style={styles.tabBadge}>
                  <Text style={styles.tabBadgeText}>{acceptedRequests.length}</Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tab, activeTab === 'active' && styles.activeTab]}
              onPress={() => handleTabChange('active')}
              activeOpacity={0.7}
            >
              <View style={[styles.tabIconBadge, activeTab === 'active' && styles.activeTabIconBadge]}>
                <Ionicons 
                  name="play-circle" 
                  size={16} 
                  color={activeTab === 'active' ? '#FFF' : '#94A3B8'} 
                />
              </View>
              <Text style={[styles.tabText, activeTab === 'active' && styles.activeTabText]}>
                Active
              </Text>
              {activeRequests.length > 0 && (
                <View style={styles.tabBadge}>
                  <Text style={styles.tabBadgeText}>{activeRequests.length}</Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tab, activeTab === 'completed' && styles.activeTab]}
              onPress={() => handleTabChange('completed')}
              activeOpacity={0.7}
            >
              <View style={[styles.tabIconBadge, activeTab === 'completed' && styles.activeTabIconBadge]}>
                <Ionicons 
                  name="checkmark-done-circle" 
                  size={16} 
                  color={activeTab === 'completed' ? '#FFF' : '#94A3B8'} 
                />
              </View>
              <Text style={[styles.tabText, activeTab === 'completed' && styles.activeTabText]}>
                Completed
              </Text>
              {completedRequests.length > 0 && (
                <View style={styles.tabBadge}>
                  <Text style={styles.tabBadgeText}>{completedRequests.length}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Loading State */}
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#667eea" />
            <Text style={styles.loadingText}>Loading requests...</Text>
          </View>
        ) : (
          <ScrollView
            ref={scrollViewRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={handleScrollEnd}
            scrollEventThrottle={16}
            style={styles.horizontalScrollView}
          >
            {/* New Requests Tab */}
            <ScrollView
              style={[styles.scrollView, { width: SCREEN_WIDTH }]}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#667eea']} />
              }
            >
            {newRequests.length === 0 ? (
              <View style={styles.emptyContainer}>
                <LinearGradient
                  colors={['#667eea', '#764ba2']}
                  style={styles.emptyIconContainer}
                >
                  <Ionicons name="document-text-outline" size={50} color="#FFF" />
                </LinearGradient>
                <Text style={styles.emptyTitle}>No New Requests</Text>
                <Text style={styles.emptyText}>
                  New service requests matching your services will appear here
                </Text>
                <TouchableOpacity
                  style={styles.emptyButton}
                  onPress={() => navigation.navigate('Services')}
                >
                  <LinearGradient
                    colors={['#667eea', '#764ba2']}
                    style={styles.emptyButtonGradient}
                  >
                    <Text style={styles.emptyButtonText}>Manage Services</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            ) : (
              newRequests.map((request, index) => (
                <RequestCard
                  key={request.id || index}
                  request={request}
                  type="new"
                  onAccept={() => handleAcceptRequest(request.id)}
                  onIgnore={() => handleIgnoreRequest(request.id)}
                  onViewDetails={() => navigation.navigate('BookingDetails', { booking: request })}
                />
              ))
            )}
            </ScrollView>

            {/* Accepted Requests Tab */}
            <ScrollView
              ref={activeScrollRef}
              style={[styles.scrollView, { width: SCREEN_WIDTH }]}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
            {acceptedRequests.length === 0 ? (
              <View style={styles.emptyContainer}>
                <LinearGradient
                  colors={['#667eea', '#764ba2']}
                  style={styles.emptyIconContainer}
                >
                  <Ionicons name="checkmark-circle-outline" size={50} color="#FFF" />
                </LinearGradient>
                <Text style={styles.emptyTitle}>No Accepted Orders</Text>
                <Text style={styles.emptyText}>
                  Orders you accept will appear here until service time
                </Text>
              </View>
            ) : (
              acceptedRequests.map((request, index) => (
                <RequestCard
                  key={request.id || index}
                  request={request}
                  type="accepted"
                  onAccept={() => handleAcceptRequest(request.id)}
                  onIgnore={() => handleIgnoreRequest(request.id)}
                  onViewDetails={() => navigation.navigate('BookingDetails', { booking: request })}
                  onStartService={() => handleStartService(request)}
                />
              ))
            )}
            </ScrollView>

            {/* Active Requests Tab */}
            <ScrollView
              style={[styles.scrollView, { width: SCREEN_WIDTH }]}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
            {activeRequests.length === 0 ? (
              <View style={styles.emptyContainer}>
                <LinearGradient
                  colors={['#667eea', '#764ba2']}
                  style={styles.emptyIconContainer}
                >
                  <Ionicons name="time-outline" size={50} color="#FFF" />
                </LinearGradient>
                <Text style={styles.emptyTitle}>No Active Jobs</Text>
                <Text style={styles.emptyText}>
                  Jobs will move here automatically when service time arrives
                </Text>
              </View>
            ) : (
              activeRequests.map((request, index) => (
                <View
                  key={request.id || index}
                  onLayout={(e) => {
                    const y = e.nativeEvent.layout.y;
                    setItemLayouts(prev => ({ ...prev, [request.id]: y }));
                  }}
                >
                  <RequestCard
                    request={request}
                    type="active"
                    onAccept={() => handleAcceptRequest(request.id)}
                    onIgnore={() => handleIgnoreRequest(request.id)}
                    onViewDetails={() => navigation.navigate('ServiceTimer', { 
                      booking: request,
                      orderId: request.id || request.orderId 
                    })}
                    onStartService={() => handleStartService(request)}
                  />
                </View>
              ))
            )}
            </ScrollView>

            {/* Completed Requests Tab */}
            <ScrollView
              style={[styles.scrollView, { width: SCREEN_WIDTH }]}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
            {completedRequests.length === 0 ? (
              <View style={styles.emptyContainer}>
                <LinearGradient
                  colors={['#667eea', '#764ba2']}
                  style={styles.emptyIconContainer}
                >
                  <Ionicons name="checkmark-done-outline" size={50} color="#FFF" />
                </LinearGradient>
                <Text style={styles.emptyTitle}>No Completed Jobs</Text>
                <Text style={styles.emptyText}>
                  Your completed jobs will be listed here
                </Text>
              </View>
            ) : (
              completedRequests.map((request, index) => (
                <RequestCard
                  key={request.id || index}
                  request={request}
                  type="completed"
                  onAccept={() => handleAcceptRequest(request.id)}
                  onIgnore={() => handleIgnoreRequest(request.id)}
                  onViewDetails={() => navigation.navigate('CompletedDetails', { booking: request })}
                />
              ))
            )}
            </ScrollView>
          </ScrollView>
        )}
      </View>
    </View>
  );
};

// Countdown Timer Component - Shows time until service starts (for accepted orders)
const CountdownTimer = ({ bookingDate, bookingTime }) => {
  const [timeLeft, setTimeLeft] = useState('');
  const [canStart, setCanStart] = useState(false);

  useEffect(() => {
    const calculateCountdown = () => {
      try {
        if (!bookingDate || !bookingTime) {
          setTimeLeft('Time not set');
          return;
        }

        const [year, month, day] = bookingDate.split('-');
        const [hrs, mins] = bookingTime.split(':');
        const serviceTime = new Date(year, month - 1, day, hrs, mins);
        const now = new Date();
        const diff = serviceTime - now;

        if (diff < 0) {
          setTimeLeft('Service time passed');
          setCanStart(true);
          return;
        }

        // Check if within 10 minutes
        const tenMinutes = 10 * 60 * 1000;
        setCanStart(diff <= tenMinutes);

        // Calculate time components
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

        if (days > 0) {
          setTimeLeft(`${days}d ${hours}h ${minutes}m`);
        } else if (hours > 0) {
          setTimeLeft(`${hours}h ${minutes}m`);
        } else {
          setTimeLeft(`${minutes} minutes`);
        }
      } catch (error) {
        DEV_ERROR('Countdown error:', error);
        setTimeLeft('Invalid time');
      }
    };

    calculateCountdown();
    const interval = setInterval(calculateCountdown, 30000); // Update every 30 seconds

    return () => clearInterval(interval);
  }, [bookingDate, bookingTime]);

  return (
    <View style={styles.countdownContainer}>
      <View style={styles.countdownContent}>
        <Ionicons name="time" size={18} color={canStart ? '#10B981' : '#667eea'} />
        <View style={styles.countdownTextContainer}>
          <Text style={styles.countdownLabel}>
            {canStart ? 'Ready to start' : 'Service starts in'}
          </Text>
          <Text style={[styles.countdownTime, canStart && styles.countdownTimeReady]}>
            {timeLeft}
          </Text>
        </View>
      </View>
      {canStart && (
        <View style={styles.canStartBadge}>
          <Ionicons name="checkmark-circle" size={16} color="#10B981" />
        </View>
      )}
    </View>
  );
};

// Service Timer Component - Shows elapsed time and progress
const ServiceTimer = ({ bookingDate, bookingTime, duration }) => {
  const [elapsedTime, setElapsedTime] = useState('');
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const calculateTime = () => {
      try {
        if (!bookingDate || !bookingTime) return;

        const [year, month, day] = bookingDate.split('-');
        const [hours, minutes] = bookingTime.split(':');
        const startTime = new Date(year, month - 1, day, hours, minutes);
        const now = new Date();
        
        const elapsed = now - startTime;
        const elapsedMinutes = Math.floor(elapsed / 60000);
        
        // Parse duration (e.g., "30 min" -> 30)
        const durationMatch = duration?.match(/\d+/);
        const totalMinutes = durationMatch ? parseInt(durationMatch[0]) : 30;
        
        // Calculate progress percentage
        const progressPercent = Math.min((elapsedMinutes / totalMinutes) * 100, 100);
        setProgress(progressPercent);
        
        // Format elapsed time
        if (elapsedMinutes < 0) {
          setElapsedTime('Starting soon');
        } else if (elapsedMinutes < 60) {
          setElapsedTime(`${elapsedMinutes} min`);
        } else {
          const hrs = Math.floor(elapsedMinutes / 60);
          const mins = elapsedMinutes % 60;
          setElapsedTime(`${hrs}h ${mins}m`);
        }
      } catch (error) {
        DEV_ERROR('Timer error:', error);
      }
    };

    calculateTime();
    const interval = setInterval(calculateTime, 30000); // Update every 30 seconds

    return () => clearInterval(interval);
  }, [bookingDate, bookingTime, duration]);

  return (
    <View style={styles.timerContainer}>
      <View style={styles.timerHeader}>
        <View style={styles.timerInfo}>
          <Ionicons name="time" size={20} color="#10B981" />
          <Text style={styles.timerLabel}>Service In Progress</Text>
        </View>
        <Text style={styles.timerValue}>{elapsedTime}</Text>
      </View>
      <View style={styles.progressBarContainer}>
        <View style={[styles.progressBar, { width: `${progress}%` }]} />
      </View>
      <Text style={styles.timerSubtext}>
        {progress >= 100 ? 'Expected duration completed' : `${Math.round(progress)}% of expected time`}
      </Text>
    </View>
  );
};

// Request Card Component - Redesigned
const RequestCard = ({ request, type, onAccept, onIgnore, onViewDetails, onStartService }) => {
  const [canStart, setCanStart] = useState(false);
  const [customerRating, setCustomerRating] = useState({ averageRating: 0, totalRatings: 0 });
  const [loadingRating, setLoadingRating] = useState(true);

  useEffect(() => {
    if (type === 'accepted' && request.bookingDate && request.bookingTime) {
      const checkTime = () => {
        try {
          const [year, month, day] = request.bookingDate.split('-');
          const [hrs, mins] = request.bookingTime.split(':');
          const serviceTime = new Date(year, month - 1, day, hrs, mins);
          const now = new Date();
          const diff = serviceTime - now;
          const tenMinutes = 10 * 60 * 1000;
          setCanStart(diff <= tenMinutes);
        } catch (error) {
          DEV_ERROR('Time check error:', error);
        }
      };

      checkTime();
      const interval = setInterval(checkTime, 30000);
      return () => clearInterval(interval);
    }
  }, [type, request.bookingDate, request.bookingTime]);

  // Fetch customer rating
  useEffect(() => {
    const fetchCustomerRating = async () => {
      try {
        const customerId = request.userId || request.customerId;
        if (customerId) {
          const rating = await getCustomerAverageRating(customerId);
          setCustomerRating(rating);
        }
      } catch (error) {
        DEV_ERROR('Error fetching customer rating:', error);
      } finally {
        setLoadingRating(false);
      }
    };

    fetchCustomerRating();
  }, [request.userId, request.customerId]);

  const formatDate = (timestamp) => {
    if (!timestamp) return 'Just now';
    
    try {
      let date;
      if (timestamp.toDate) {
        date = timestamp.toDate();
      } else if (timestamp.seconds) {
        date = new Date(timestamp.seconds * 1000);
      } else {
        date = new Date(timestamp);
      }
      
      const now = new Date();
      const diff = now - date;
      const minutes = Math.floor(diff / 60000);
      const hours = Math.floor(diff / 3600000);
      const days = Math.floor(diff / 86400000);
      
      if (minutes < 1) return 'Just now';
      if (minutes < 60) return `${minutes}m ago`;
      if (hours < 24) return `${hours}h ago`;
      if (days < 7) return `${days}d ago`;
      
      return date.toLocaleDateString();
    } catch (error) {
      return 'Recently';
    }
  };

  return (
    <TouchableOpacity 
      style={styles.requestCard}
      onPress={onViewDetails}
      activeOpacity={0.95}
    >
      {/* Header Section */}
      <View style={styles.requestHeader}>
        <View style={styles.requestHeaderLeft}>
          <View style={[styles.serviceIcon, type === 'new' && styles.serviceIconNew]}>
            <Ionicons 
              name={type === 'new' ? 'notifications' : type === 'accepted' ? 'checkmark-circle' : 'timer'} 
              size={22} 
              color="#FFF" 
            />
          </View>
          <View style={styles.requestHeaderInfo}>
            <Text style={styles.requestService} numberOfLines={1}>
              {typeof request.name === 'string' ? request.name : 
               request.serviceName || 'Service Request'}
            </Text>
            <View style={styles.customerNameRow}>
              <Text style={styles.requestCustomer} numberOfLines={1}>
                {typeof request.customerName === 'string' ? request.customerName : 
                 typeof request.userName === 'string' ? request.userName :
                 request.customer?.fullName || request.customer?.name || 'Customer'}
              </Text>
              {!loadingRating && customerRating.totalRatings > 0 && (
                <View style={styles.ratingBadge}>
                  <Ionicons name="star" size={12} color="#F59E0B" />
                  <Text style={styles.ratingText}>
                    {customerRating.averageRating.toFixed(1)}
                  </Text>
                  <Text style={styles.ratingCount}>
                    ({customerRating.totalRatings})
                  </Text>
                </View>
              )}
            </View>
          </View>
        </View>
        
        <View style={styles.headerRight}>
          {request.totalPrice && (
            <View style={styles.priceBadge}>
              <Text style={styles.priceText}>₹{request.totalPrice}</Text>
            </View>
          )}
          <Ionicons name="chevron-forward-circle" size={24} color="#667eea" style={{ marginLeft: 8 }} />
        </View>
      </View>

      {/* Service Details Grid */}
      <View style={styles.detailsGrid}>
        {request.bookingDate && request.bookingDate !== 'Not scheduled' && (
          <View style={styles.gridItem}>
            <Ionicons name="calendar" size={18} color="#667eea" />
            <View style={styles.gridItemText}>
              <Text style={styles.gridLabel}>Date & Time</Text>
              <Text style={styles.gridValue}>
                {typeof request.bookingDate === 'string' ? request.bookingDate : 
                 request.bookingDate?.toDate ? request.bookingDate.toDate().toLocaleDateString() :
                 'Date not set'}
              </Text>
              {request.bookingTime && request.bookingTime !== 'Not scheduled' && (
                <Text style={styles.gridValueSmall}>
                  {typeof request.bookingTime === 'string' ? request.bookingTime : 'Time not set'}
                </Text>
              )}
            </View>
          </View>
        )}
        
        {request.address && request.address !== 'Not provided' && (
          <View style={styles.gridItem}>
            <Ionicons name="location" size={18} color="#10B981" />
            <View style={styles.gridItemText}>
              <Text style={styles.gridLabel}>Location</Text>
              <Text style={styles.gridValue} numberOfLines={2}>
                {typeof request.address === 'string' ? request.address : 
                 request.address?.streetAddress || request.address?.address || 
                 'Address not available'}
              </Text>
            </View>
          </View>
        )}
        
        {request.customerPhone && request.customerPhone !== 'Not provided' && (
          <TouchableOpacity 
            style={styles.gridItem}
            onPress={() => Linking.openURL(`tel:${typeof request.customerPhone === 'string' ? request.customerPhone : request.customer?.phone || ''}`)}
            activeOpacity={0.7}
          >
            <Ionicons name="call" size={18} color="#10B981" />
            <View style={styles.gridItemText}>
              <Text style={styles.gridLabel}>Contact</Text>
              <Text style={[styles.gridValue, { color: '#10B981' }]}>
                {typeof request.customerPhone === 'string' ? request.customerPhone : 
                 request.customer?.phone || 'Not available'}
              </Text>
            </View>
          </TouchableOpacity>
        )}
        
        {request.duration && (
          <View style={styles.gridItem}>
            <Ionicons name="time" size={18} color="#F59E0B" />
            <View style={styles.gridItemText}>
              <Text style={styles.gridLabel}>Duration</Text>
              <Text style={styles.gridValue}>
                {typeof request.duration === 'string' ? request.duration : 
                 typeof request.duration === 'number' ? `${request.duration} min` :
                 'Duration not set'}
              </Text>
            </View>
          </View>
        )}
      </View>

      {/* Service Breakdown (if addons exist) */}
      {request.serviceAddons && request.serviceAddons.length > 0 && (
        <View style={styles.breakdownSection}>
          <Text style={styles.breakdownTitle}>Service Details</Text>
          <View style={styles.breakdownItem}>
            <Text style={styles.breakdownName}>
              {typeof request.name === 'string' ? request.name : 
               request.serviceName || 'Service Request'}
            </Text>
            <Text style={styles.breakdownPrice}>₹{request.servicePrice || 0}</Text>
          </View>
          {request.serviceAddons.slice(0, 2).map((addon, index) => (
            <View key={index} style={styles.breakdownItem}>
              <Text style={styles.breakdownAddon}>
                + {typeof addon === 'object' ? addon.name : addon}
              </Text>
              <Text style={styles.breakdownAddonPrice}>
                {typeof addon === 'object' && addon.price ? `₹${addon.price}` : ''}
              </Text>
            </View>
          ))}
          {request.serviceAddons.length > 2 && (
            <Text style={styles.breakdownMore}>
              +{request.serviceAddons.length - 2} more items
            </Text>
          )}
        </View>
      )}

      {/* Payment Information */}
      <View style={styles.paymentInfoSection}>
        <View style={styles.paymentInfoRow}>
          <View style={styles.paymentInfoItem}>
            <Ionicons name="wallet-outline" size={16} color="#667eea" />
            <Text style={styles.paymentInfoLabel}>Payment Method</Text>
          </View>
          <Text style={styles.paymentInfoValue}>
            {(request.paymentMethod || request.payment?.method || 'pas').toUpperCase() === 'PHONEPE' ? '💳 PhonePe (Prepaid)' : 
             (request.paymentMethod || request.payment?.method || 'pas').toUpperCase() === 'PAS' ? '💵 Pay After Service' : 
             request.paymentMethod || request.payment?.method || 'Pay After Service'}
          </Text>
        </View>
        <View style={styles.paymentInfoRow}>
          <View style={styles.paymentInfoItem}>
            <Ionicons name="information-circle-outline" size={16} color="#667eea" />
            <Text style={styles.paymentInfoLabel}>Payment Status</Text>
          </View>
          <View style={[
            styles.paymentStatusBadge,
            (request.isPrepaid || request.paymentStatus === 'completed' || request.payment?.status === 'completed') 
              ? styles.paidBadge 
              : styles.unpaidBadge
          ]}>
            <Text style={[
              styles.paymentStatusText,
              (request.isPrepaid || request.paymentStatus === 'completed' || request.payment?.status === 'completed')
                ? styles.paidText
                : styles.unpaidText
            ]}>
              {(request.isPrepaid || request.paymentStatus === 'completed' || request.payment?.status === 'completed') ? '✅ Paid' : '⚠️ Payment Pending'}
            </Text>
          </View>
        </View>
        {/* Show amount due if any */}
        {request.amountDue > 0 && (
          <View style={[styles.paymentInfoRow, { backgroundColor: '#FEF3C7', padding: 8, borderRadius: 8, marginTop: 8 }]}>
            <View style={styles.paymentInfoItem}>
              <Ionicons name="alert-circle" size={16} color="#D97706" />
              <Text style={[styles.paymentInfoLabel, { color: '#D97706' }]}>Amount Due</Text>
            </View>
            <Text style={[styles.paymentInfoValue, { color: '#D97706', fontWeight: '700' }]}>
              ₹{request.amountDue.toLocaleString()}
            </Text>
          </View>
        )}
      </View>

      {/* Action Buttons */}
      {type === 'new' ? (
        <View style={styles.actionRow}>
          <TouchableOpacity 
            style={styles.ignoreBtn}
            onPress={(e) => {
              e.stopPropagation();
              onIgnore();
            }}
            activeOpacity={0.7}
          >
            <Ionicons name="eye-off" size={20} color="#64748B" />
            <Text style={styles.ignoreBtnText}>Ignore</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.acceptBtn}
            onPress={(e) => {
              e.stopPropagation();
              onAccept();
            }}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={['#667eea', '#764ba2']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.acceptBtnGradient}
            >
              <Ionicons name="checkmark" size={20} color="#FFF" />
              <Text style={styles.acceptBtnText}>Accept Order</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      ) : type === 'accepted' ? (
        <>
          <CountdownTimer bookingDate={request.bookingDate} bookingTime={request.bookingTime} />
          
          {canStart ? (
            <TouchableOpacity 
              style={styles.startServiceBtn}
              onPress={(e) => {
                e.stopPropagation();
                if (onStartService) {
                  onStartService();
                }
              }}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={['#10B981', '#059669']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.startServiceBtnGradient}
              >
                <Ionicons name="play-circle" size={22} color="#FFF" />
                <Text style={styles.startServiceBtnText}>Start Service</Text>
                <Ionicons name="arrow-forward" size={18} color="#FFF" style={{ marginLeft: 'auto' }} />
              </LinearGradient>
            </TouchableOpacity>
          ) : null}
        </>
      ) : type === 'active' ? (
        <>
          <ServiceTimer bookingDate={request.bookingDate} bookingTime={request.bookingTime} duration={request.duration} />
        </>
      ) : (
        // Completed Services Card
        <>
          {/* Completion Info */}
          <View style={styles.completionInfo}>
            {/* Order ID Badge */}
            <View style={styles.orderIdBadge}>
              <Ionicons name="document-text" size={14} color="#667eea" />
              <Text style={styles.orderIdText}>
                Order #{request.orderId || request.id || 'N/A'}
              </Text>
            </View>

            <View style={styles.completionRow}>
              <View style={styles.completionItem}>
                <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                <Text style={styles.completionLabel}>Completed</Text>
              </View>
              {request.completedAt && (
                <Text style={styles.completionTime}>
                  {typeof request.completedAt === 'string' ? request.completedAt :
                   request.completedAt?.toDate ? 
                   new Date(request.completedAt.toDate()).toLocaleString('en-IN', {
                     day: '2-digit',
                     month: 'short',
                     hour: '2-digit',
                     minute: '2-digit',
                     hour12: true
                   }) : 
                   new Date().toLocaleString('en-IN', {
                     day: '2-digit',
                     month: 'short',
                     hour: '2-digit',
                     minute: '2-digit',
                     hour12: true
                   })}
                </Text>
              )}
            </View>
            
            {/* Service Breakdown for Completed */}
            {(request.addedServices && request.addedServices.length > 0) && (
              <View style={styles.completedBreakdownSection}>
                <Text style={styles.completedBreakdownTitle}>Service Breakdown</Text>
                
                {/* Base Service */}
                <View style={styles.completedBreakdownItem}>
                  <Text style={styles.completedBreakdownName}>
                    {request.serviceName || request.name || 'Base Service'}
                  </Text>
                  <Text style={styles.completedBreakdownPrice}>₹{request.servicePrice || 0}</Text>
                </View>
                
                {/* Additional Services */}
                {request.addedServices.map((service, index) => (
                  <View key={index} style={styles.completedBreakdownItem}>
                    <Text style={styles.completedBreakdownAddon}>
                      + {service.name} {service.quantity > 1 ? `x${service.quantity}` : ''}
                    </Text>
                    <Text style={styles.completedBreakdownAddonPrice}>
                      ₹{(service.price || 0) * (service.quantity || 1)}
                    </Text>
                  </View>
                ))}
                
                {/* Total Line */}
                <View style={styles.completedBreakdownTotal}>
                  <Text style={styles.completedBreakdownTotalLabel}>Total Amount</Text>
                  <Text style={styles.completedBreakdownTotalValue}>₹{request.totalPrice || 0}</Text>
                </View>
              </View>
            )}
            
            {/* Amount Earned */}
            <View style={styles.amountEarned}>
              <Text style={styles.amountLabel}>Amount Earned</Text>
              <Text style={styles.amountValue}>
                ₹{typeof request.totalPrice === 'number' ? request.totalPrice :
                   typeof request.totalPrice === 'string' ? parseFloat(request.totalPrice) || 0 :
                   request.servicePrice || 0}
              </Text>
            </View>
          </View>
        </>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    paddingTop: Platform.OS === 'ios' ? 50 : StatusBar.currentHeight || 40,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  headerSimple: {
    paddingTop: Platform.OS === 'ios' ? 50 : StatusBar.currentHeight || 40,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeft: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.85)',
  },
  profileButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  profileImage: {
    width: '100%',
    height: '100%',
  },
  profilePlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInitial: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatarContainer: {
    marginRight: 12,
  },
  avatarGradient: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  avatarText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  greeting: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.85)',
    marginBottom: 4,
  },
  partnerName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  headerRightButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  notificationButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  notificationBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#667eea',
  },
  notificationBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    backdropFilter: 'blur(10px)',
  },
  statIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.85)',
    fontWeight: '600',
  },
  contentSection: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    marginTop: -10,
    paddingTop: 5,
  },
  tabContainer: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  tabWrapper: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  tab: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    gap: 6,
    position: 'relative',
  },
  activeTab: {
    backgroundColor: '#667eea',
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  tabIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  activeTabIconBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    textAlign: 'center',
  },
  activeTabText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  tabBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 50,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 15,
    color: '#64748B',
    fontWeight: '500',
  },
  horizontalScrollView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 30,
  },
  requestCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  requestHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  customerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  requestCustomer: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    gap: 2,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#92400E',
  },
  ratingCount: {
    fontSize: 10,
    color: '#B45309',
  },
  requestService: {
    fontSize: 14,
    color: '#64748B',
  },
  orderIdText: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
    fontFamily: 'monospace',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#FEF3C7',
  },
  statusBadgeCompleted: {
    backgroundColor: '#D1FAE5',
  },
  statusBadgeInProgress: {
    backgroundColor: '#DBEAFE',
  },
  statusBadgeAccepted: {
    backgroundColor: '#E0E7FF',
  },
  priceBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  priceText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#16A34A',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#92400E',
  },
  requestDetails: {
    marginBottom: 15,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  detailIcon: {
    fontSize: 16,
    marginRight: 10,
    width: 20,
  },
  detailText: {
    fontSize: 14,
    color: '#475569',
  },
  requestActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  // Ignore Button - Equal width with Accept
  ignoreButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1.5,
    borderColor: '#FEE2E2',
  },
  ignoreButtonText: {
    color: '#EF4444',
    fontSize: 14,
    fontWeight: '600',
  },
  // Accept Button - Equal width with Ignore
  acceptButton: {
    flex: 1,
    borderRadius: 10,
    overflow: 'hidden',
  },
  acceptButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  acceptButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  
  // New Redesigned Styles
  requestHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 12,
  },
  serviceIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#667eea',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  serviceIconNew: {
    backgroundColor: '#F59E0B',
  },
  requestHeaderInfo: {
    flex: 1,
  },
  
  // Details Grid
  detailsGrid: {
    gap: 12,
    marginBottom: 16,
  },
  gridItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 8,
  },
  gridItemText: {
    flex: 1,
  },
  gridLabel: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  gridValue: {
    fontSize: 14,
    color: '#334155',
    fontWeight: '500',
  },
  gridValueSmall: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  
  // Breakdown Section
  breakdownSection: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  breakdownTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  breakdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  breakdownName: {
    fontSize: 14,
    color: '#1E293B',
    fontWeight: '600',
    flex: 1,
  },
  breakdownPrice: {
    fontSize: 14,
    color: '#1E293B',
    fontWeight: '600',
  },
  breakdownAddon: {
    fontSize: 13,
    color: '#64748B',
    flex: 1,
  },
  breakdownAddonPrice: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  breakdownMore: {
    fontSize: 12,
    color: '#667eea',
    fontStyle: 'italic',
    marginTop: 4,
  },

  // Payment Information
  paymentInfoSection: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  paymentInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  paymentInfoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  paymentInfoLabel: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  paymentInfoValue: {
    fontSize: 14,
    color: '#1E293B',
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  paymentStatusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  paidBadge: {
    backgroundColor: '#D1FAE5',
  },
  unpaidBadge: {
    backgroundColor: '#FEF3C7',
  },
  paymentStatusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  paidText: {
    color: '#059669',
  },
  unpaidText: {
    color: '#D97706',
  },
  
  // Action Buttons
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  ignoreBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  ignoreBtnText: {
    color: '#64748B',
    fontSize: 15,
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
    gap: 8,
    paddingVertical: 14,
  },
  acceptBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  startServiceBtn: {
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: 8,
  },
  startServiceBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    gap: 10,
  },
  startServiceBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  detailsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    marginTop: 8,
  },
  detailsBtnText: {
    color: '#667eea',
    fontSize: 15,
    fontWeight: '700',
  },
  
  // Completed Service Styles
  completionInfo: {
    backgroundColor: '#F0FDF4',
    borderRadius: 12,
    padding: 14,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  orderIdBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginBottom: 10,
  },
  orderIdText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#667eea',
  },
  completionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  completionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  completionLabel: {
    fontSize: 13,
    color: '#10B981',
    fontWeight: '600',
  },
  completionTime: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  
  // Completed Service Breakdown Styles
  completedBreakdownSection: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  completedBreakdownTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  completedBreakdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  completedBreakdownName: {
    fontSize: 14,
    color: '#334155',
    fontWeight: '600',
    flex: 1,
  },
  completedBreakdownPrice: {
    fontSize: 14,
    color: '#1E293B',
    fontWeight: '700',
  },
  completedBreakdownAddon: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
    flex: 1,
    paddingLeft: 8,
  },
  completedBreakdownAddonPrice: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '600',
  },
  completedBreakdownTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  completedBreakdownTotalLabel: {
    fontSize: 14,
    color: '#1E293B',
    fontWeight: '700',
  },
  completedBreakdownTotalValue: {
    fontSize: 16,
    color: '#667eea',
    fontWeight: '800',
  },
  
  amountEarned: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#10B981',
  },
  amountLabel: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  amountValue: {
    fontSize: 20,
    color: '#10B981',
    fontWeight: '800',
  },
  
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 30,
  },
  emptyIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1E293B',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    paddingHorizontal: 20,
    lineHeight: 20,
    marginBottom: 20,
  },
  emptyButton: {
    marginTop: 10,
    borderRadius: 12,
    overflow: 'hidden',
  },
  emptyButtonGradient: {
    paddingVertical: 14,
    paddingHorizontal: 30,
    alignItems: 'center',
  },
  emptyButtonText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '600',
  },
  // Addon breakdown styles
  addonsContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    marginTop: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  addonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 6,
  },
  addonHeaderText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  addonItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    paddingLeft: 8,
  },
  addonName: {
    fontSize: 13,
    color: '#64748B',
    flex: 1,
  },
  addonPrice: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '500',
  },
  addonTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 8,
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#CBD5E1',
    paddingLeft: 8,
  },
  addonTotalText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
  },
  addonTotalPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: '#10B981',
  },
  statusBadgeAccepted: {
    backgroundColor: '#E0E7FF',
  },
  viewDetailsButton: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
    borderColor: '#667eea',
  },
  viewDetailsButtonText: {
    color: '#667eea',
    fontSize: 14,
    fontWeight: '600',
  },
  quickActionsContainer: {
    marginTop: 20,
  },
  quickActionsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1E293B',
    marginBottom: 15,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  quickActionCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  quickActionIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  quickActionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
  },
  // Timer Component Styles
  timerContainer: {
    backgroundColor: '#F0FDF4',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  timerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  timerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  timerLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#15803D',
  },
  timerValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#15803D',
  },
  progressBarContainer: {
    height: 8,
    backgroundColor: '#DCFCE7',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#10B981',
    borderRadius: 4,
  },
  timerSubtext: {
    fontSize: 12,
    color: '#15803D',
    textAlign: 'center',
  },
  
  // Countdown Component Styles
  countdownContainer: {
    backgroundColor: '#EEF2FF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: '#C7D2FE',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  countdownContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  countdownTextContainer: {
    flex: 1,
  },
  countdownLabel: {
    fontSize: 12,
    color: '#6366F1',
    fontWeight: '600',
    marginBottom: 4,
  },
  countdownTime: {
    fontSize: 18,
    fontWeight: '700',
    color: '#4F46E5',
  },
  countdownTimeReady: {
    color: '#10B981',
  },
  canStartBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#D1FAE5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  // Accepted Tab Styles
  acceptedInfo: {
    marginTop: 12,
  },
  acceptedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F0FDF4',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  acceptedText: {
    flex: 1,
    fontSize: 13,
    color: '#15803D',
    fontWeight: '500',
  },
  // Active Tab Styles
  activeInfo: {
    marginTop: 12,
  },
  addServicesButton: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#667eea',
  },
  addServicesButtonText: {
    color: '#667eea',
    fontSize: 14,
    fontWeight: '600',
  },
});

export default DashboardScreen;
