import { initializeApp } from 'firebase/app';
import { getAuth, initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore, enableNetwork, disableNetwork } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { subscribeToNetworkChanges } from '../utils/networkHandler';

// Firebase configuration from environment variables
const firebaseConfig = {
  apiKey: Constants.expoConfig?.extra?.firebaseApiKey || "AIzaSyDzh3Hw0V9y_RTm1cVLFsL8Q8TUPBGw4VI",
  authDomain: Constants.expoConfig?.extra?.firebaseAuthDomain || "rapsappweb-4f4b6.firebaseapp.com",
  databaseURL: Constants.expoConfig?.extra?.firebaseDatabaseUrl || "https://rapsappweb-4f4b6-default-rtdb.firebaseio.com",
  projectId: Constants.expoConfig?.extra?.firebaseProjectId || "rapsappweb-4f4b6",
  storageBucket: Constants.expoConfig?.extra?.firebaseStorageBucket || "rapsappweb-4f4b6.firebasestorage.app",
  messagingSenderId: Constants.expoConfig?.extra?.firebaseMessagingSenderId || "986933971064",
  appId: Constants.expoConfig?.extra?.firebaseAppId || "1:986933971064:web:52b25e76d88746db74458d",
  measurementId: Constants.expoConfig?.extra?.firebaseMeasurementId || "G-26NYS21HW0"
};

// Initialize Firebase with error handling
let app, auth, db, storage;

try {
  app = initializeApp(firebaseConfig);

  // Initialize Auth with proper persistence
  if (Platform.OS === 'web') {
    auth = getAuth(app);
  } else {
    auth = initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage)
    });
  }

  // Initialize Firestore
  db = getFirestore(app);
  
  // Initialize Storage
  storage = getStorage(app);

  if (__DEV__) {
    console.log('🔥 Firebase initialized successfully for', Platform.OS);
  }

  // Monitor network connectivity and toggle Firestore accordingly
  if (Platform.OS !== 'web') {
    subscribeToNetworkChanges((networkState) => {
      if (networkState.isConnected) {
        enableNetwork(db).catch(err => {
          if (__DEV__) console.error('Enable network error:', err);
        });
      } else {
        disableNetwork(db).catch(err => {
          if (__DEV__) console.error('Disable network error:', err);
        });
      }
    });
  }
} catch (error) {
  if (__DEV__) {
    console.error('❌ Firebase initialization error:', error);
  }
  // Initialize with fallback
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  storage = getStorage(app);
}

export { app, auth, db, storage };
