// Network connectivity handler
import { Alert } from 'react-native';
import NetInfo from '@react-native-community/netinfo';

// Check if network is available
export const checkNetwork = async () => {
  try {
    const state = await NetInfo.fetch();
    
    if (!state.isConnected) {
      Alert.alert(
        'No Internet Connection',
        'Please check your internet connection and try again.',
        [{ text: 'OK' }]
      );
      return false;
    }
    
    return true;
  } catch (error) {
    console.error('Network check error:', error);
    return true; // Assume connected if check fails
  }
};

// Get current network state
export const getNetworkState = async () => {
  try {
    const state = await NetInfo.fetch();
    return {
      isConnected: state.isConnected,
      type: state.type,
      isInternetReachable: state.isInternetReachable,
    };
  } catch (error) {
    console.error('Get network state error:', error);
    return {
      isConnected: true,
      type: 'unknown',
      isInternetReachable: true,
    };
  }
};

// Subscribe to network state changes
export const subscribeToNetworkChanges = (callback) => {
  return NetInfo.addEventListener(state => {
    callback({
      isConnected: state.isConnected,
      type: state.type,
      isInternetReachable: state.isInternetReachable,
    });
  });
};

// Show network error alert
export const showNetworkError = (error) => {
  const message = error?.message || 'Network request failed';
  
  if (message.includes('Network') || message.includes('network')) {
    Alert.alert(
      'Connection Error',
      'Unable to connect to the server. Please check your internet connection.',
      [{ text: 'OK' }]
    );
  } else {
    Alert.alert(
      'Error',
      message,
      [{ text: 'OK' }]
    );
  }
};

// Retry function with network check
export const retryWithNetwork = async (asyncFunction, maxRetries = 3) => {
  for (let i = 0; i < maxRetries; i++) {
    try {
      const isConnected = await checkNetwork();
      if (!isConnected) {
        return { success: false, error: 'No network connection' };
      }
      
      const result = await asyncFunction();
      return { success: true, data: result };
    } catch (error) {
      console.error(`Retry attempt ${i + 1} failed:`, error);
      
      if (i === maxRetries - 1) {
        return { success: false, error: error.message || 'Operation failed' };
      }
      
      // Wait before retry (exponential backoff)
      await new Promise(resolve => setTimeout(resolve, Math.pow(2, i) * 1000));
    }
  }
};
