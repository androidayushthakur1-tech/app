// RapsApp Partner - Home Screen
// Overview and quick actions for service providers

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
  StatusBar,
  Image,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { auth } from '../config/firebase';
import { getUserData } from '../services/authService';
import { getCompletedRequests, getMatchingRequests, getAcceptedRequests } from '../services/requestService';

const { width } = Dimensions.get('window');

const HomeScreen = ({ navigation }) => {
  const [userData, setUserData] = useState({
    fullName: '',
    photoURL: '',
    rating: 0,
    completedJobs: 0,
    totalEarnings: 0,
    isActive: false,
    isVerified: false,
    profileComplete: false,
  });
  const [loading, setLoading] = useState(true);
  const [recentActivity, setRecentActivity] = useState([]);
  const [newRequestsCount, setNewRequestsCount] = useState(0);
  const [accountStatus, setAccountStatus] = useState({
    type: 'loading', // loading, incomplete, inactive, pending, active
    message: '',
    action: '',
  });

  useEffect(() => {
    loadUserData();
    loadRecentActivity();
  }, []);

  const loadUserData = async () => {
    try {
      const user = auth.currentUser;
      if (user) {
        const result = await getUserData(user.uid);
        if (result.success && result.data) {
          // Get actual completed count and calculate earnings from completed requests
          const completedResult = await getCompletedRequests(user.uid);
          const completedCount = completedResult.success ? (completedResult.data || []).length : 0;
          
          // Calculate actual total earnings from completed orders (100% - no commission)
          let totalEarnings = 0;
          if (completedResult.success && completedResult.data) {
            totalEarnings = completedResult.data.reduce((sum, order) => {
              const orderAmount = order.totalPrice || order.payment?.total || 0;
              return sum + orderAmount;
            }, 0);
          }
          
          console.log('📊 HomeScreen - Calculated earnings:', totalEarnings);
          
          // Check profile completion
          const profileData = result.data;
          const isProfileComplete = Boolean(
            profileData.fullName &&
            profileData.phone &&
            profileData.email &&
            profileData.address &&
            (profileData.profilePicture || profileData.photoURL) &&
            profileData.bio &&
            profileData.selectedServices?.length > 0
          );
          
          const isActive = profileData.isActive === true;
          const isVerified = profileData.isVerified === true;
          
          console.log('🔍 Account Status Check:');
          console.log('  - Profile Complete:', isProfileComplete);
          console.log('  - Is Active:', isActive);
          console.log('  - Is Verified:', isVerified);
          
          // Determine account status
          let status = { type: 'active', message: '', action: '' };
          
          if (!isProfileComplete) {
            status = {
              type: 'incomplete',
              message: 'Complete your profile to start receiving bookings!',
              action: 'Complete Now',
            };
          } else if (!isVerified) {
            status = {
              type: 'pending',
              message: 'Your account is under review. You\'ll be able to receive bookings once verified (usually within 2 hours).',
              action: '',
            };
          } else if (!isActive) {
            status = {
              type: 'inactive',
              message: 'Your account is verified but not active yet. You\'ll start receiving bookings soon!',
              action: '',
            };
          }
          
          setAccountStatus(status);
          
          setUserData({
            fullName: result.data.fullName || 'Service Provider',
            photoURL: result.data.profilePicture || result.data.photoURL || user.photoURL || '',
            rating: result.data.rating || 0,
            completedJobs: completedCount,
            totalEarnings: totalEarnings, // Use calculated earnings
            isActive: isActive,
            isVerified: isVerified,
            profileComplete: isProfileComplete,
          });
        }
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadRecentActivity = async () => {
    try {
      const user = auth.currentUser;
      if (!user) return;

      const activities = [];

      // Get new requests (matching requests)
      const newResult = await getMatchingRequests(user.uid);
      const newRequests = newResult.success ? (newResult.data || []).slice(0, 2) : [];
      newRequests.forEach(request => {
        activities.push({
          ...request, // Include full request data for navigation
          id: request.id,
          orderId: request.id,
          type: 'new',
          title: 'New Service Request',
          subtitle: typeof request.name === 'string' ? request.name : request.serviceName || 'Service',
          customerName: typeof request.customerName === 'string' ? request.customerName : 
                        request.customer?.fullName || 'Customer',
          time: request.createdAt?.toDate ? request.createdAt.toDate() : new Date(),
          tab: 'new',
          service: request.name || request.serviceName,
          status: request.status || 'New',
        });
      });

      // Get accepted requests
      const acceptedResult = await getAcceptedRequests(user.uid);
      const acceptedRequests = acceptedResult.success ? (acceptedResult.data || []).slice(0, 2) : [];
      acceptedRequests.forEach(request => {
        activities.push({
          ...request, // Include full request data for navigation
          id: request.id,
          orderId: request.id,
          type: 'accepted',
          title: 'Accepted Service',
          subtitle: typeof request.name === 'string' ? request.name : request.serviceName || 'Service',
          customerName: typeof request.customerName === 'string' ? request.customerName : 
                        request.customer?.fullName || 'Customer',
          time: request.acceptedAt?.toDate ? request.acceptedAt.toDate() : 
                request.createdAt?.toDate ? request.createdAt.toDate() : new Date(),
          tab: 'accepted',
          service: request.name || request.serviceName,
          status: request.status || 'Accepted',
        });
      });

      // Get completed requests
      const completedResult = await getCompletedRequests(user.uid);
      const completedRequests = completedResult.success ? (completedResult.data || []).slice(0, 2) : [];
      completedRequests.forEach(request => {
        activities.push({
          ...request, // Include full request data for navigation
          id: request.id,
          orderId: request.id,
          type: 'completed',
          title: 'Service Completed',
          subtitle: typeof request.name === 'string' ? request.name : request.serviceName || 'Service',
          customerName: typeof request.customerName === 'string' ? request.customerName : 
                        request.customer?.fullName || 'Customer',
          time: request.completedAt?.toDate ? request.completedAt.toDate() : new Date(),
          amount: request.totalPrice || request.servicePrice || 0,
          tab: 'completed',
          service: request.name || request.serviceName,
          status: request.status || 'Completed',
        });
      });

      // Sort by time (most recent first) and limit to 3
      activities.sort((a, b) => b.time - a.time);
      setRecentActivity(activities.slice(0, 3));
      
      // Set new requests count for badge
      const allNewRequests = newResult.success ? (newResult.data || []).length : 0;
      setNewRequestsCount(allNewRequests);

    } catch (error) {
      console.error('Error loading recent activity:', error);
    }
  };

  const getTimeAgo = (date) => {
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (days > 0) return `${days} day${days > 1 ? 's' : ''} ago`;
    if (hours > 0) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    if (minutes > 0) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
    return 'Just now';
  };

  const QuickActionCard = ({ icon, title, subtitle, color, onPress }) => (
    <TouchableOpacity style={styles.actionCard} onPress={onPress}>
      <View style={[styles.actionIcon, { backgroundColor: color + '20' }]}>
        <Ionicons name={icon} size={22} color={color} />
      </View>
      <Text style={styles.actionTitle}>{title}</Text>
      <Text style={styles.actionSubtitle}>{subtitle}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#667eea" />
      
      {/* Header with Gradient */}
      <LinearGradient 
        colors={['#667eea', '#764ba2']} 
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <View style={styles.userInfo}>
            <View style={styles.avatarContainer}>
              {userData.photoURL ? (
                <Image source={{ uri: userData.photoURL }} style={styles.avatar} />
              ) : (
                <LinearGradient
                  colors={['#F59E0B', '#EF4444']}
                  style={styles.avatarPlaceholder}
                >
                  <Text style={styles.avatarText}>
                    {userData.fullName.charAt(0).toUpperCase()}
                  </Text>
                </LinearGradient>
              )}
            </View>
            <View style={styles.welcomeText}>
              <Text style={styles.greeting}>Welcome back! 👋</Text>
              <Text style={styles.userName}>{userData.fullName}</Text>
            </View>
          </View>
          <TouchableOpacity 
            style={styles.notificationButton}
            onPress={() => navigation.navigate('Notifications')}
          >
            <Ionicons name="notifications" size={24} color="#FFF" />
            {newRequestsCount > 0 && (
              <View style={styles.notificationBadge}>
                <Text style={styles.notificationBadgeText}>{newRequestsCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Stats Cards */}
        <View style={styles.statsContainer}>
          <TouchableOpacity style={styles.statCard} activeOpacity={0.7}>
            <View style={styles.statIconWrapper}>
              <Ionicons name="star" size={20} color="#FFA500" />
            </View>
            <Text style={styles.statValue}>{userData.rating.toFixed(1)}</Text>
            <Text style={styles.statLabel}>Rating</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.statCard}
            onPress={() => navigation.navigate('Dashboard', { initialTab: 'completed' })}
            activeOpacity={0.7}
          >
            <View style={styles.statIconWrapper}>
              <Ionicons name="checkmark-circle" size={20} color="#10B981" />
            </View>
            <Text style={styles.statValue}>{userData.completedJobs}</Text>
            <Text style={styles.statLabel}>Completed</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.statCard}
            onPress={() => navigation.navigate('Wallet')}
            activeOpacity={0.7}
          >
            <View style={styles.statIconWrapper}>
              <FontAwesome5 name="rupee-sign" size={16} color="#667eea" />
            </View>
            <Text style={styles.statValue}>₹{userData.totalEarnings}</Text>
            <Text style={styles.statLabel}>Earnings</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {/* Content */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.actionsGrid}>
            <QuickActionCard
              icon="document-text-outline"
              title="Requests"
              subtitle="View orders"
              color="#667eea"
              onPress={() => navigation.navigate('Dashboard')}
            />
            <QuickActionCard
              icon="briefcase-outline"
              title="Services"
              subtitle="Manage services"
              color="#10B981"
              onPress={() => navigation.navigate('Services')}
            />
            <QuickActionCard
              icon="wallet-outline"
              title="Wallet"
              subtitle="View earnings"
              color="#FFA500"
              onPress={() => navigation.navigate('Wallet')}
            />
            <QuickActionCard
              icon="person-outline"
              title="Profile"
              subtitle="Edit profile"
              color="#EF4444"
              onPress={() => navigation.navigate('Account')}
            />
          </View>
        </View>

        {/* Recent Activity */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Activity</Text>
          </View>

          {recentActivity.length === 0 ? (
            <View style={styles.emptyActivity}>
              <View style={styles.emptyActivityIcon}>
                <Ionicons name="time-outline" size={32} color="#94A3B8" />
              </View>
              <Text style={styles.emptyActivityText}>No recent activity</Text>
              <Text style={styles.emptyActivitySubtext}>
                Your service requests will appear here
              </Text>
            </View>
          ) : (
            recentActivity.map((activity, index) => {
              // Determine icon and color based on activity type
              let iconName = 'checkmark-circle';
              let iconColor = '#10B981';
              let bgColor = '#10B981' + '20';
              
              if (activity.type === 'new') {
                iconName = 'notifications';
                iconColor = '#F59E0B';
                bgColor = '#F59E0B' + '20';
              } else if (activity.type === 'accepted') {
                iconName = 'time';
                iconColor = '#8B5CF6';
                bgColor = '#8B5CF6' + '20';
              }

              return (
                <TouchableOpacity 
                  key={activity.id || index}
                  style={styles.activityCard}
                  onPress={() => {
                    // Navigate to specific booking details instead of just Dashboard tab
                    if (activity.type === 'completed') {
                      navigation.navigate('CompletedDetails', { booking: activity });
                    } else if (activity.type === 'new' || activity.type === 'accepted') {
                      navigation.navigate('BookingDetails', { booking: activity });
                    } else {
                      navigation.navigate('Dashboard', { initialTab: activity.tab });
                    }
                  }}
                  activeOpacity={0.7}
                >
                  <View style={[styles.activityIconContainer, { backgroundColor: bgColor }]}>
                    <Ionicons name={iconName} size={24} color={iconColor} />
                  </View>
                  <View style={styles.activityContent}>
                    <Text style={styles.activityTitle}>{activity.title}</Text>
                    <Text style={styles.activitySubtitle}>
                      {activity.subtitle} • {activity.customerName}
                    </Text>
                    <Text style={styles.activityTime}>{getTimeAgo(activity.time)}</Text>
                  </View>
                  {activity.amount ? (
                    <Text style={styles.activityAmount}>+₹{activity.amount}</Text>
                  ) : (
                    <Ionicons name="chevron-forward" size={20} color="#94A3B8" />
                  )}
                </TouchableOpacity>
              );
            })
          )}
        </View>

        {/* Smart Status Banner / Tips */}
        <View style={styles.section}>
          {accountStatus.type === 'incomplete' && (
            <>
              <Text style={styles.sectionTitle}>Complete Your Profile</Text>
              <View style={styles.tipCard}>
                <LinearGradient
                  colors={['#F59E0B', '#D97706']}
                  style={styles.tipGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  <Ionicons name="alert-circle-outline" size={32} color="#FFF" />
                  <Text style={styles.tipTitle}>Profile Incomplete</Text>
                  <Text style={styles.tipText}>
                    {accountStatus.message}
                  </Text>
                  <TouchableOpacity
                    style={styles.tipButton}
                    onPress={() => navigation.navigate('Account')}
                  >
                    <Text style={styles.tipButtonText}>{accountStatus.action}</Text>
                    <Ionicons name="arrow-forward" size={16} color="#F59E0B" />
                  </TouchableOpacity>
                </LinearGradient>
              </View>
            </>
          )}

          {accountStatus.type === 'pending' && (
            <>
              <Text style={styles.sectionTitle}>Account Status</Text>
              <View style={styles.tipCard}>
                <LinearGradient
                  colors={['#8B5CF6', '#7C3AED']}
                  style={styles.tipGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  <Ionicons name="time-outline" size={32} color="#FFF" />
                  <Text style={styles.tipTitle}>Verification Pending</Text>
                  <Text style={styles.tipText}>
                    {accountStatus.message}
                  </Text>
                  <View style={styles.statusBadge}>
                    <Ionicons name="hourglass-outline" size={16} color="#8B5CF6" />
                    <Text style={styles.statusBadgeText}>Under Review</Text>
                  </View>
                </LinearGradient>
              </View>
            </>
          )}

          {accountStatus.type === 'inactive' && (
            <>
              <Text style={styles.sectionTitle}>Account Status</Text>
              <View style={styles.tipCard}>
                <LinearGradient
                  colors={['#10B981', '#059669']}
                  style={styles.tipGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  <Ionicons name="checkmark-circle-outline" size={32} color="#FFF" />
                  <Text style={styles.tipTitle}>Verified - Activation Pending</Text>
                  <Text style={styles.tipText}>
                    {accountStatus.message}
                  </Text>
                  <View style={styles.statusBadge}>
                    <Ionicons name="rocket-outline" size={16} color="#10B981" />
                    <Text style={styles.statusBadgeText}>Almost Ready!</Text>
                  </View>
                </LinearGradient>
              </View>
            </>
          )}

          {accountStatus.type === 'active' && (
            <>
              <Text style={styles.sectionTitle}>Tips for Success</Text>
              <View style={styles.tipCard}>
                <LinearGradient
                  colors={['#667eea', '#764ba2']}
                  style={styles.tipGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  <Ionicons name="bulb-outline" size={32} color="#FFF" />
                  <Text style={styles.tipTitle}>Respond Quickly</Text>
                  <Text style={styles.tipText}>
                    Quick responses increase your chances of getting more bookings! Accept requests within 5 minutes for best results.
                  </Text>
                  <View style={styles.tipIconRow}>
                    <View style={styles.tipIconItem}>
                      <Ionicons name="flash" size={20} color="#FFF" />
                      <Text style={styles.tipIconText}>Fast Response</Text>
                    </View>
                    <View style={styles.tipIconItem}>
                      <Ionicons name="star" size={20} color="#FFF" />
                      <Text style={styles.tipIconText}>Better Ratings</Text>
                    </View>
                  </View>
                </LinearGradient>
              </View>
            </>
          )}
        </View>

        <View style={styles.bottomSpacing} />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    paddingTop: Platform.OS === 'ios' ? 55 : 45,
    paddingBottom: 24,
    paddingHorizontal: 24,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatarContainer: {
    marginRight: 12,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 3,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  avatarPlaceholder: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFF',
  },
  welcomeText: {
    flex: 1,
  },
  greeting: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.85)',
    marginBottom: 4,
  },
  userName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFF',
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
    position: 'relative',
  },
  notificationBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#EF4444',
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#667eea',
  },
  notificationBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFF',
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
  },
  statIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  statIcon: {
    marginBottom: 8,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFF',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.85)',
    fontWeight: '600',
  },
  content: {
    flex: 1,
  },
  section: {
    padding: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 16,
  },
  seeAll: {
    fontSize: 14,
    fontWeight: '600',
    color: '#667eea',
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  actionCard: {
    width: (width - 52) / 2,
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  actionIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  actionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 2,
  },
  actionSubtitle: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '400',
  },
  activityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  activityIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  activityIcon: {
    marginRight: 12,
  },
  activityContent: {
    flex: 1,
  },
  activityTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 4,
  },
  activitySubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginBottom: 4,
  },
  activityTime: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '500',
  },
  activityAmount: {
    fontSize: 18,
    fontWeight: '800',
    color: '#10B981',
  },
  emptyActivity: {
    alignItems: 'center',
    paddingVertical: 40,
    backgroundColor: '#FFF',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#F1F5F9',
    borderStyle: 'dashed',
  },
  emptyActivityIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyActivityText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 4,
  },
  emptyActivitySubtext: {
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
  },
  ratingBadge: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFA500',
  },
  tipCard: {
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  tipGradient: {
    padding: 24,
    alignItems: 'center',
  },
  tipTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFF',
    marginTop: 16,
    marginBottom: 8,
  },
  tipText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
  },
  tipButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
    gap: 8,
  },
  tipButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#667eea',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
    marginTop: 8,
  },
  statusBadgeText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8B5CF6',
  },
  tipIconRow: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 16,
  },
  tipIconItem: {
    alignItems: 'center',
    gap: 6,
  },
  tipIconText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '500',
  },
  bottomSpacing: {
    height: 20,
  },
});

export default HomeScreen;
