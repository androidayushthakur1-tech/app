/**
 * Test Feedback Button
 * Add this to any screen to test the feedback modal
 */

import React, { useState } from 'react';
import { View, TouchableOpacity, Text, StyleSheet } from 'react-native';
import FeedbackModal from '../components/FeedbackModal';

const TestFeedbackButton = () => {
  const [showModal, setShowModal] = useState(false);

  return (
    <View style={styles.container}>
      <TouchableOpacity 
        style={styles.button}
        onPress={() => setShowModal(true)}
      >
        <Text style={styles.buttonText}>📝 Test Feedback System</Text>
      </TouchableOpacity>

      <FeedbackModal
        visible={showModal}
        onClose={() => setShowModal(false)}
        orderId="TEST_ORDER_123"
        customerId="TEST_CUSTOMER"
        customerName="Test Customer"
        onSubmitSuccess={() => {
          setShowModal(false);
          alert('Feedback submitted successfully!');
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 20,
  },
  button: {
    backgroundColor: '#667eea',
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default TestFeedbackButton;
