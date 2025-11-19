// Notifications Screen
// Real-time notifications from Firebase

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Platform,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { auth } from '../config/firebase';
import { getMatchingRequests, getAcceptedRequests, getCompletedRequests } from '../services/requestService';

const NotificationScreen = ({ navigation }) => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState('all');

  useEffect(() => {
    loadNotifications();
  }, []);

  const loadNotifications = async () => {
    try {
      const user = auth.currentUser;
      if (!user) return;

      const allNotifications = [];

      // Get new requests (Services notifications)
      const newResult = await getMatchingRequests(user.uid);
      const newRequests = newResult.success ? (newResult.data || []) : [];
      newRequests.forEach(request => {
        allNotifications.push({
          id: request.id,
          type: 'services',
          category: 'services',
          title: '🔔 New Service Request',
          message: `${typeof request.customerName === 'string' ? request.customerName : 'Customer'} requested ${typeof request.name === 'string' ? request.name : 'service'}`,
          time: request.createdAt?.toDate ? request.createdAt.toDate() : new Date(),
          read: false,
          icon: 'notifications',
          iconColor: '#F59E0B',
          screen: 'Dashboard',
          tab: 'new',
          orderData: request,
        });
      });

      // Get accepted requests (Services notifications)
      const acceptedResult = await getAcceptedRequests(user.uid);
      const acceptedRequests = acceptedResult.success ? (acceptedResult.data || []) : [];
      acceptedRequests.forEach(request => {
        allNotifications.push({
          id: request.id + '_accepted',
          type: 'accepted',
          category: 'services',
          title: '⏰ Service Accepted',
          message: `${typeof request.name === 'string' ? request.name : 'Service'} for ${typeof request.customerName === 'string' ? request.customerName : 'Customer'}`,
          time: request.acceptedAt?.toDate ? request.acceptedAt.toDate() : 
                request.createdAt?.toDate ? request.createdAt.toDate() : new Date(),
          read: true,
          icon: 'time',
          iconColor: '#8B5CF6',
          screen: 'Dashboard',
          tab: 'accepted',
          orderData: request,
        });
      });

      // Get completed requests (Services category - completed services)
      const completedResult = await getCompletedRequests(user.uid);
      const completedRequests = completedResult.success ? (completedResult.data || []) : [];
      completedRequests.forEach(request => {
        allNotifications.push({
          id: request.id + '_completed',
          type: 'completed',
          category: 'services',
          title: '✅ Service Completed',
          message: `${typeof request.name === 'string' ? request.name : 'Service'} for ${typeof request.customerName === 'string' ? request.customerName : 'Customer'}`,
          time: request.completedAt?.toDate ? request.completedAt.toDate() : new Date(),
          read: true,
          icon: 'checkmark-circle',
          iconColor: '#10B981',
          screen: 'Dashboard',
          tab: 'completed',
          orderData: request,
        });
      });

      // Sort by time (newest first)
      allNotifications.sort((a, b) => b.time - a.time);
      
      // Debug: Log notification times to verify sorting
      console.log('📋 Notification Times (after sorting):');
      allNotifications.slice(0, 5).forEach(notif => {
        console.log(`  ${notif.type}: ${notif.title}`);
        console.log(`    Time: ${notif.time.toLocaleString()}`);
        console.log(`    Timestamp: ${notif.time.getTime()}`);
      });

      // Load read status from AsyncStorage
      try {
        const readNotificationsJson = await AsyncStorage.getItem('readNotifications');
        if (readNotificationsJson) {
          const readNotificationIds = JSON.parse(readNotificationsJson);
          // Mark notifications as read if they exist in storage
          allNotifications.forEach(notification => {
            if (readNotificationIds.includes(notification.id)) {
              notification.read = true;
            }
          });
        }
      } catch (storageError) {
        console.error('Error loading read status:', storageError);
      }

      setNotifications(allNotifications);

    } catch (error) {
      console.error('Error loading notifications:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadNotifications();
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
  };  const unreadCount = notifications.filter(n => !n.read).length;
  const paymentCount = 0; // No payment notifications yet (future feature)

  const filterButtons = [
    { id: 'all', label: 'All', count: notifications.length, icon: 'apps' },
    { id: 'unread', label: 'Unread', count: unreadCount, icon: 'mail-unread' },
    { id: 'payment', label: 'Payment', count: paymentCount, icon: 'cash' },
    { id: 'services', label: 'Services', count: notifications.filter(n => n.category === 'services').length, icon: 'construct' },
  ];

  const filteredNotifications = notifications.filter(notification => {
    if (selectedFilter === 'all') return true;
    if (selectedFilter === 'unread') return !notification.read;
    if (selectedFilter === 'payment') return notification.category === 'payment';
    return notification.category === selectedFilter;
  });

  const handleNotificationPress = async (notification) => {
    // Mark notification as read
    if (!notification.read) {
      setNotifications(prevNotifications =>
        prevNotifications.map(n =>
          n.id === notification.id ? { ...n, read: true } : n
        )
      );

      // Save to AsyncStorage
      try {
        const readNotificationsJson = await AsyncStorage.getItem('readNotifications');
        const readNotificationIds = readNotificationsJson ? JSON.parse(readNotificationsJson) : [];
        if (!readNotificationIds.includes(notification.id)) {
          readNotificationIds.push(notification.id);
          await AsyncStorage.setItem('readNotifications', JSON.stringify(readNotificationIds));
        }
      } catch (error) {
        console.error('Error saving read status:', error);
      }
    }

    // Navigate to specific booking details page based on notification type
    if (notification.type === 'completed') {
      navigation.navigate('CompletedDetails', { booking: notification.orderData });
    } else if (notification.type === 'services' || notification.type === 'accepted') {
      navigation.navigate('BookingDetails', { booking: notification.orderData });
    } else if (notification.screen === 'Dashboard') {
      navigation.navigate('Dashboard', { initialTab: notification.tab });
    }
  };

  const renderNotificationItem = (notification, index) => (
    <TouchableOpacity
      key={notification.id}
      style={[
        styles.notificationCard,
        !notification.read && styles.notificationCardUnread,
      ]}
      onPress={() => handleNotificationPress(notification)}
      activeOpacity={0.7}
    >
      <View style={[styles.iconContainer, { backgroundColor: notification.iconColor + '20' }]}>
        <Ionicons name={notification.icon} size={24} color={notification.iconColor} />
      </View>

      <View style={styles.notificationContent}>
        <View style={styles.notificationHeader}>
          <Text style={styles.notificationTitle} numberOfLines={1}>
            {notification.title}
          </Text>
          {!notification.read && <View style={styles.unreadDot} />}
        </View>

        <Text style={styles.notificationMessage} numberOfLines={2}>
          {notification.message}
        </Text>
        
        <View style={styles.notificationFooter}>
          <Ionicons name="time-outline" size={14} color="#9CA3AF" />
          <Text style={styles.notificationTime}>{getTimeAgo(notification.time)}</Text>
        </View>
      </View>

      <Ionicons name="chevron-forward" size={20} color="#94A3B8" />
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#667eea" translucent={false} />
      
      {/* Header */}
      <LinearGradient
        colors={['#667eea', '#764ba2']}
        style={styles.header}
      >
        <Text style={styles.headerTitle}>Notifications</Text>
      </LinearGradient>

      {/* Filter Tabs at Top */}
      <View style={styles.topFilterContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScrollContent}
        >
          {filterButtons.map((filter) => (
            <TouchableOpacity
              key={filter.id}
              style={[
                styles.filterButton,
                selectedFilter === filter.id && styles.filterButtonActive,
              ]}
              onPress={() => setSelectedFilter(filter.id)}
              activeOpacity={0.7}
            >
              <View style={[
                styles.filterIconBadge, 
                selectedFilter === filter.id && styles.filterIconBadgeActive
              ]}>
                <Ionicons 
                  name={filter.icon} 
                  size={16} 
                  color={selectedFilter === filter.id ? '#FFF' : '#94A3B8'} 
                />
              </View>
              <Text
                style={[
                  styles.filterButtonText,
                  selectedFilter === filter.id && styles.filterButtonTextActive,
                ]}
              >
                {filter.label}
              </Text>
              {filter.count > 0 && (
                <View
                  style={[
                    styles.filterBadge,
                    selectedFilter === filter.id && styles.filterBadgeActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterBadgeText,
                      selectedFilter === filter.id && styles.filterBadgeTextActive,
                    ]}
                  >
                    {filter.count}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Mark All as Read Button */}
      {unreadCount > 0 && (
        <View style={styles.markAllContainer}>
          <TouchableOpacity
            style={styles.markAllButton}
            onPress={async () => {
              // Mark all as read in state
              setNotifications(prevNotifications =>
                prevNotifications.map(n => ({ ...n, read: true }))
              );

              // Save all notification IDs to AsyncStorage
              try {
                const allIds = notifications.map(n => n.id);
                await AsyncStorage.setItem('readNotifications', JSON.stringify(allIds));
              } catch (error) {
                console.error('Error saving read status:', error);
              }
            }}
            activeOpacity={0.7}
          >
            <Ionicons name="checkmark-done" size={18} color="#667eea" />
            <Text style={styles.markAllText}>Mark all as read</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Notifications List */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#667eea" />
          <Text style={styles.loadingText}>Loading notifications...</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scrollView}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#667eea']} />
          }
        >
          {filteredNotifications.length > 0 ? (
            <View style={styles.notificationsList}>
              {filteredNotifications.map((notification, index) =>
                renderNotificationItem(notification, index)
              )}
            </View>
          ) : (
            <View style={styles.emptyState}>
              <View style={styles.emptyIconContainer}>
                <Ionicons name="notifications-off-outline" size={64} color="#94A3B8" />
              </View>
              <Text style={styles.emptyStateTitle}>No Notifications</Text>
              <Text style={styles.emptyStateText}>
                You don't have any {selectedFilter !== 'all' ? `${selectedFilter} ` : ''}notifications yet
              </Text>
            </View>
          )}
        </ScrollView>
      )}
    </View>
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
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  topFilterContainer: {
    backgroundColor: '#FFFFFF',
    paddingTop: Platform.OS === 'ios' ? 60 : 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 3,
  },
  markAllContainer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  markAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  markAllText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#667eea',
  },
  filterScrollContent: {
    paddingHorizontal: 20,
    gap: 12,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 25,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  filterButtonActive: {
    backgroundColor: '#667eea',
    borderColor: '#667eea',
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  filterIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterIconBadgeActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },
  filterButtonTextActive: {
    color: '#FFFFFF',
  },
  filterBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: '#E2E8F0',
    borderRadius: 10,
    minWidth: 24,
    alignItems: 'center',
  },
  filterBadgeActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  filterBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  filterBadgeTextActive: {
    color: '#FFFFFF',
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  headerTextContainer: {
    flex: 1,
    marginLeft: 16,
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
  filterContainer: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  filterScrollContent: {
    paddingHorizontal: 20,
    gap: 10,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  filterButtonActive: {
    backgroundColor: '#667eea',
    borderColor: '#667eea',
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },
  filterButtonTextActive: {
    color: '#FFFFFF',
  },
  filterBadge: {
    marginLeft: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: '#E2E8F0',
    borderRadius: 10,
    minWidth: 24,
    alignItems: 'center',
  },
  filterBadgeActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  filterBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  filterBadgeTextActive: {
    color: '#FFFFFF',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#64748B',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  notificationsList: {
    gap: 12,
  },
  notificationCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  notificationCardUnread: {
    borderColor: '#667eea',
    borderWidth: 2,
    backgroundColor: '#F8FAFC',
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  notificationContent: {
    flex: 1,
  },
  notificationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  notificationTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
    flex: 1,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
    marginLeft: 8,
  },
  notificationMessage: {
    fontSize: 14,
    color: '#64748B',
    marginBottom: 8,
    lineHeight: 20,
  },
  notificationFooter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  notificationTime: {
    fontSize: 12,
    color: '#94A3B8',
    marginLeft: 4,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 8,
  },
  emptyStateText: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
  },
});

export default NotificationScreen;
