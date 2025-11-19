// No Internet Connection Screen
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  Platform,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import NetInfo from '@react-native-community/netinfo';

const NoInternetScreen = ({ navigation, onRetry }) => {
  const [isChecking, setIsChecking] = useState(false);
  const [fadeAnim] = useState(new Animated.Value(0));
  const [scaleAnim] = useState(new Animated.Value(0.8));

  useEffect(() => {
    // Animate in
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 8,
        tension: 40,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const checkConnection = async () => {
    setIsChecking(true);
    
    try {
      const state = await NetInfo.fetch();
      
      setTimeout(() => {
        setIsChecking(false);
        
        if (state.isConnected && state.isInternetReachable) {
          // Connection restored
          if (onRetry) {
            onRetry();
          } else if (navigation.canGoBack()) {
            navigation.goBack();
          }
        } else {
          // Still no connection
          // Could show an alert here
        }
      }, 1500);
    } catch (error) {
      console.error('Error checking connection:', error);
      setIsChecking(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />
      
      <Animated.View 
        style={[
          styles.content,
          {
            opacity: fadeAnim,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        {/* Icon */}
        <View style={styles.iconContainer}>
          <View style={styles.iconCircle}>
            <Ionicons name="cloud-offline" size={80} color="#94A3B8" />
          </View>
          <View style={styles.wifiIconContainer}>
            <Ionicons name="wifi" size={32} color="#EF4444" />
            <View style={styles.crossLine} />
          </View>
        </View>

        {/* Title */}
        <Text style={styles.title}>No Internet Connection</Text>
        
        {/* Description */}
        <Text style={styles.description}>
          Oops! It seems you're not connected to the internet. Please check your connection and try again.
        </Text>

        {/* Tips */}
        <View style={styles.tipsContainer}>
          <Text style={styles.tipsTitle}>Quick Tips:</Text>
          
          <View style={styles.tipItem}>
            <Ionicons name="checkmark-circle" size={20} color="#667eea" />
            <Text style={styles.tipText}>Check if mobile data or WiFi is turned on</Text>
          </View>
          
          <View style={styles.tipItem}>
            <Ionicons name="checkmark-circle" size={20} color="#667eea" />
            <Text style={styles.tipText}>Make sure you're in an area with good signal</Text>
          </View>
          
          <View style={styles.tipItem}>
            <Ionicons name="checkmark-circle" size={20} color="#667eea" />
            <Text style={styles.tipText}>Try turning Airplane mode on and off</Text>
          </View>
          
          <View style={styles.tipItem}>
            <Ionicons name="checkmark-circle" size={20} color="#667eea" />
            <Text style={styles.tipText}>Restart your device if the problem persists</Text>
          </View>
        </View>

        {/* Retry Button */}
        <TouchableOpacity 
          style={styles.retryButton}
          onPress={checkConnection}
          disabled={isChecking}
        >
          <LinearGradient
            colors={['#667eea', '#764ba2']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.retryGradient}
          >
            {isChecking ? (
              <>
                <ActivityIndicator color="#FFFFFF" size="small" />
                <Text style={styles.retryText}>Checking...</Text>
              </>
            ) : (
              <>
                <Ionicons name="refresh" size={22} color="#FFFFFF" />
                <Text style={styles.retryText}>Try Again</Text>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>

        {/* Close Button (if navigation available) */}
        {navigation && navigation.canGoBack() && (
          <TouchableOpacity 
            style={styles.closeButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.closeButtonText}>Go Back</Text>
          </TouchableOpacity>
        )}
      </Animated.View>

      {/* Decorative Elements */}
      <View style={styles.decorativeCircle1} />
      <View style={styles.decorativeCircle2} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: 32,
    width: '100%',
  },
  iconContainer: {
    position: 'relative',
    marginBottom: 32,
  },
  iconCircle: {
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#E2E8F0',
  },
  wifiIconContainer: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: 25,
    padding: 8,
    borderWidth: 3,
    borderColor: '#F1F5F9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  crossLine: {
    position: 'absolute',
    width: 40,
    height: 3,
    backgroundColor: '#EF4444',
    transform: [{ rotate: '45deg' }],
    top: 20,
    left: 4,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 12,
    textAlign: 'center',
  },
  description: {
    fontSize: 16,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
  },
  tipsContainer: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 32,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  tipsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 16,
  },
  tipItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
    gap: 12,
  },
  tipText: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 20,
    flex: 1,
  },
  retryButton: {
    width: '100%',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 16,
  },
  retryGradient: {
    paddingVertical: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  retryText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  closeButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  closeButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#667eea',
  },
  decorativeCircle1: {
    position: 'absolute',
    top: -50,
    right: -50,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: '#EEF2FF',
    opacity: 0.5,
  },
  decorativeCircle2: {
    position: 'absolute',
    bottom: -80,
    left: -80,
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: '#DBEAFE',
    opacity: 0.3,
  },
});

export default NoInternetScreen;
