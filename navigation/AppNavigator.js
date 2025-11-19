// Main App Navigator
// Handles navigation with auth state management and bottom tabs

import React, { useState, useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../config/firebase';
import SplashScreen from '../screens/SplashScreen';
import OnboardingScreen from '../screens/OnboardingScreen';
import LoginScreen from '../screens/LoginScreen';
import SignupScreen from '../screens/SignupScreen';
import ForgotPasswordScreen from '../screens/ForgotPasswordScreen';
import ProfileSetupScreen from '../screens/ProfileSetupScreen';
import HomeScreen from '../screens/HomeScreen';
import DashboardScreen from '../screens/DashboardScreen';
import ServicesScreen from '../screens/ServicesScreen';
import WalletScreen from '../screens/WalletScreen';
import NotificationScreen from '../screens/NotificationScreen';
import MyAccountScreen from '../screens/MyAccountScreen';
import EditProfileScreen from '../screens/EditProfileScreen';
import ChangePasswordScreen from '../screens/ChangePasswordScreen';
import AadhaarVerificationScreen from '../screens/AadhaarVerificationScreen';
import ActivationPaymentScreen from '../screens/ActivationPaymentScreen';
import TestFeedbackScreen from '../screens/TestFeedbackScreen';
import BookingDetailsScreen from '../screens/BookingDetailsScreen';
import CompletedDetailsScreen from '../screens/CompletedDetailsScreen';
import ServiceDetailsScreen from '../screens/ServiceDetailsScreen';
import ServiceTimerScreen from '../screens/ServiceTimerScreen';
import ServiceCompletionScreen from '../screens/ServiceCompletionScreen';
import TransactionDetailsScreen from '../screens/TransactionDetailsScreen';
import PrivacyPolicyScreen from '../screens/PrivacyPolicyScreen';
import TermsConditionsScreen from '../screens/TermsConditionsScreen';
import HelpSupportScreen from '../screens/HelpSupportScreen';
import AboutRapsAppScreen from '../screens/AboutRapsAppScreen';
import NoInternetScreen from '../screens/NoInternetScreen';
import { COLORS } from '../constants/theme';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

// Bottom Tab Navigator for Main App
const MainTabs = () => {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.gray400,
        tabBarStyle: {
          backgroundColor: COLORS.white,
          borderTopWidth: 1,
          borderTopColor: COLORS.border,
          paddingBottom: Platform.OS === 'ios' ? 20 : 12,
          paddingTop: 8,
          height: Platform.OS === 'ios' ? 88 : 68,
          elevation: 8,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.1,
          shadowRadius: 8,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          marginTop: 4,
        },
        tabBarIconStyle: {
          marginTop: 0,
        },
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          tabBarLabel: 'Home',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home" size={22} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          tabBarLabel: 'Requests',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="list" size={22} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Services"
        component={ServicesScreen}
        options={{
          tabBarLabel: 'Services',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="construct" size={22} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Wallet"
        component={WalletScreen}
        options={{
          tabBarLabel: 'Wallet',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="wallet" size={22} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Account"
        component={MyAccountScreen}
        options={{
          tabBarLabel: 'Account',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person" size={22} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
};

const AppNavigator = () => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showSplash, setShowSplash] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    checkOnboardingStatus();
    
    // Listen for authentication state changes
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      console.log('🔐 Auth state changed:', currentUser ? `User: ${currentUser.email}` : 'No user');
      setUser(currentUser);
      setLoading(false);
    });

    // Cleanup subscription on unmount
    return unsubscribe;
  }, []);

  const checkOnboardingStatus = async () => {
    try {
      const hasSeenOnboarding = await AsyncStorage.getItem('hasSeenOnboarding');
      setShowOnboarding(hasSeenOnboarding === null);
    } catch (error) {
      console.error('Error checking onboarding status:', error);
      setShowOnboarding(false);
    }
  };

  const handleSplashFinish = () => {
    setShowSplash(false);
  };

  // Show splash screen first
  if (showSplash) {
    return <SplashScreen onFinish={handleSplashFinish} />;
  }

  // Show loading screen while checking auth state
  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  // Determine initial route
  let initialRoute = 'Login';
  if (user) {
    initialRoute = 'MainApp';
  } else if (showOnboarding) {
    initialRoute = 'Onboarding';
  }

  return (
    <NavigationContainer>
      <Stack.Navigator 
        initialRouteName={initialRoute}
        screenOptions={{
          headerShown: false,
        }}
      >
        {/* Onboarding */}
        <Stack.Screen name="Onboarding" component={OnboardingScreen} />
        
        {/* Auth Screens */}
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Signup" component={SignupScreen} />
        <Stack.Screen 
          name="ForgotPassword" 
          component={ForgotPasswordScreen}
          options={{ headerShown: true, title: 'Forgot Password' }}
        />
        
        {/* Profile Setup */}
        <Stack.Screen name="ProfileSetup" component={ProfileSetupScreen} />
        
        {/* Main App with Bottom Tabs */}
        <Stack.Screen name="MainApp" component={MainTabs} />
        
        {/* Other Screens (accessible from main app) */}
        <Stack.Screen 
          name="Notifications" 
          component={NotificationScreen}
          options={{ headerShown: true, title: 'Notifications' }}
        />
        <Stack.Screen 
          name="EditProfile" 
          component={EditProfileScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen 
          name="ChangePassword" 
          component={ChangePasswordScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen 
          name="AadhaarVerification" 
          component={AadhaarVerificationScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen 
          name="ActivationPayment" 
          component={ActivationPaymentScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen 
          name="TestFeedback" 
          component={TestFeedbackScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen 
          name="BookingDetails" 
          component={BookingDetailsScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen 
          name="ServiceTimer" 
          component={ServiceTimerScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen 
          name="ServiceCompletion" 
          component={ServiceCompletionScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen 
          name="CompletedDetails" 
          component={CompletedDetailsScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen 
          name="ServiceDetails" 
          component={ServiceDetailsScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen 
          name="TransactionDetails" 
          component={TransactionDetailsScreen}
          options={{ headerShown: false }}
        />
        
        {/* Policy & Support Screens */}
        <Stack.Screen 
          name="PrivacyPolicy" 
          component={PrivacyPolicyScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen 
          name="TermsConditions" 
          component={TermsConditionsScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen 
          name="HelpSupport" 
          component={HelpSupportScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen 
          name="AboutRapsApp" 
          component={AboutRapsAppScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen 
          name="NoInternet" 
          component={NoInternetScreen}
          options={{ headerShown: false }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default AppNavigator;

