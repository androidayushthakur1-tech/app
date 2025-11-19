// RapsApp Partner - Main App Entry Point
// Service Provider App for managing bookings and earnings

import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { LogBox } from 'react-native';
import AppNavigator from './navigation/AppNavigator';
import ErrorBoundary from './components/ErrorBoundary';
import { initializeErrorMonitoring } from './services/errorMonitoring';

export default function App() {
  useEffect(() => {
    // Initialize error monitoring (Sentry + Crashlytics)
    initializeErrorMonitoring();

    // Suppress known React Native warnings and Metro bundler issues
    LogBox.ignoreLogs([
      'props.pointerEvents is deprecated',
      'Sending `onAnimatedValueUpdate`',
      'Source map error',
      'NetworkError',
      'Disconnected from Metro',
      'Failed to fetch resource',
    ]);
    
    // Disable all console logs in production
    if (!__DEV__) {
      console.log = () => {};
      console.warn = () => {};
      console.error = () => {};
    }
  }, []);

  return (
    <ErrorBoundary>
      <AppNavigator />
      <StatusBar style="auto" />
    </ErrorBoundary>
  );
}
