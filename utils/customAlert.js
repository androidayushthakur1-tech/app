import { Alert, Platform } from 'react-native';

/**
 * Professional custom alert with better styling
 * Falls back to native Alert on platforms that don't support custom styling
 */
export const showAlert = (title, message, buttons = [{ text: 'OK' }], options = {}) => {
  // For now, use native Alert but with consistent button styling
  // In future, can be replaced with a custom modal component
  
  const styledButtons = buttons.map(button => ({
    ...button,
    style: button.style || (button.text === 'Cancel' ? 'cancel' : 'default'),
  }));

  Alert.alert(
    title,
    message,
    styledButtons,
    {
      cancelable: options.cancelable !== false,
      ...options
    }
  );
};

/**
 * Success alert with emoji
 */
export const showSuccessAlert = (message, onPress) => {
  showAlert(
    '✅ Success',
    message,
    [{ text: 'OK', onPress, style: 'default' }]
  );
};

/**
 * Error alert
 */
export const showErrorAlert = (message, onPress) => {
  showAlert(
    '❌ Error',
    message,
    [{ text: 'OK', onPress, style: 'default' }]
  );
};

/**
 * Confirmation alert with Yes/No buttons
 */
export const showConfirmAlert = (title, message, onConfirm, onCancel) => {
  showAlert(
    title,
    message,
    [
      { text: 'Cancel', onPress: onCancel, style: 'cancel' },
      { text: 'Confirm', onPress: onConfirm, style: 'default' }
    ]
  );
};

/**
 * Warning alert
 */
export const showWarningAlert = (message, onPress) => {
  showAlert(
    '⚠️ Warning',
    message,
    [{ text: 'OK', onPress, style: 'default' }]
  );
};

/**
 * Info alert
 */
export const showInfoAlert = (title, message, onPress) => {
  showAlert(
    title,
    message,
    [{ text: 'Got it', onPress, style: 'default' }]
  );
};
