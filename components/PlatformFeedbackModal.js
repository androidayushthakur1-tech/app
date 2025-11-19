/**
 * Platform Feedback Modal
 * Provider gives feedback on the platform only
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { db, auth } from '../config/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

const PlatformFeedbackModal = ({ visible, onClose, onSubmitSuccess }) => {
  const [platformRating, setPlatformRating] = useState(0);
  const [platformFeedback, setPlatformFeedback] = useState('');
  const [platformAspects, setPlatformAspects] = useState({
    appUsability: 0,
    paymentProcess: 0,
    customerSupport: 0,
    orderMatching: 0,
  });
  const [submitting, setSubmitting] = useState(false);

  const resetForm = () => {
    setPlatformRating(0);
    setPlatformFeedback('');
    setPlatformAspects({
      appUsability: 0,
      paymentProcess: 0,
      customerSupport: 0,
      orderMatching: 0,
    });
  };

  const handleSubmit = async () => {
    if (platformRating === 0) {
      Alert.alert('Required', 'Please rate the platform');
      return;
    }

    setSubmitting(true);

    try {
      const user = auth.currentUser;
      if (!user) {
        throw new Error('Not authenticated');
      }

      // Save platform feedback
      await addDoc(collection(db, 'platformFeedbacks'), {
        providerId: user.uid,
        rating: platformRating,
        feedback: platformFeedback,
        aspects: {
          appUsability: platformAspects.appUsability,
          paymentProcess: platformAspects.paymentProcess,
          customerSupport: platformAspects.customerSupport,
          orderMatching: platformAspects.orderMatching,
        },
        createdAt: serverTimestamp(),
      });

      console.log('✅ Platform feedback submitted');
      
      Alert.alert(
        'Thank You! 🙏',
        'Your feedback helps us improve RapsApp for all service providers.'
      );

      resetForm();
      onSubmitSuccess();

    } catch (error) {
      console.error('❌ Error submitting feedback:', error);
      Alert.alert('Error', 'Failed to submit feedback. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderStarRating = (rating, setRating, label) => (
    <View style={styles.ratingSection}>
      <Text style={styles.ratingLabel}>{label}</Text>
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((star) => (
          <TouchableOpacity
            key={star}
            onPress={() => setRating(star)}
            style={styles.starButton}
          >
            <Ionicons
              name={star <= rating ? 'star' : 'star-outline'}
              size={32}
              color={star <= rating ? '#FFD700' : '#CCC'}
            />
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        <LinearGradient colors={['#764ba2', '#667eea']} style={styles.header}>
          <View style={styles.headerContent}>
            <Text style={styles.headerTitle}>📱 Platform Feedback</Text>
            <Text style={styles.headerSubtitle}>Help us improve RapsApp</Text>
          </View>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Ionicons name="close" size={24} color="#FFF" />
          </TouchableOpacity>
        </LinearGradient>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="apps" size={24} color="#764ba2" />
              <Text style={styles.sectionTitle}>Rate Your Experience</Text>
            </View>
            <Text style={styles.platformSubtitle}>
              Your feedback helps us create a better platform for service providers like you
            </Text>

            {renderStarRating(platformRating, setPlatformRating, 'Overall Platform Rating')}

            {/* Platform Aspects */}
            <View style={styles.aspectsSection}>
              <Text style={styles.aspectsTitle}>Rate Specific Features</Text>
              
              {[
                { key: 'appUsability', label: 'App Usability & Design', icon: 'phone-portrait' },
                { key: 'paymentProcess', label: 'Payment & Wallet', icon: 'card' },
                { key: 'customerSupport', label: 'Customer Support', icon: 'headset' },
                { key: 'orderMatching', label: 'Order Matching System', icon: 'git-merge' },
              ].map((aspect) => (
                <View key={aspect.key} style={styles.aspectRow}>
                  <View style={styles.aspectLabel}>
                    <Ionicons name={aspect.icon} size={18} color="#666" />
                    <Text style={styles.aspectLabelText}>{aspect.label}</Text>
                  </View>
                  <View style={styles.aspectStars}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <TouchableOpacity
                        key={star}
                        onPress={() =>
                          setPlatformAspects({ ...platformAspects, [aspect.key]: star })
                        }
                      >
                        <Ionicons
                          name={star <= platformAspects[aspect.key] ? 'star' : 'star-outline'}
                          size={20}
                          color={star <= platformAspects[aspect.key] ? '#FFD700' : '#CCC'}
                        />
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              ))}
            </View>

            <View style={styles.textInputSection}>
              <Text style={styles.inputLabel}>Suggestions for Improvement (Optional)</Text>
              <TextInput
                style={styles.textInput}
                placeholder="What features would you like to see? How can we make RapsApp better?"
                placeholderTextColor="#999"
                multiline
                numberOfLines={6}
                value={platformFeedback}
                onChangeText={setPlatformFeedback}
                textAlignVertical="top"
              />
            </View>
          </View>

          <View style={styles.bottomPadding} />
        </ScrollView>

        {/* Submit Button */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
            onPress={handleSubmit}
            disabled={submitting}
          >
            <LinearGradient
              colors={submitting ? ['#CCC', '#999'] : ['#10B981', '#059669']}
              style={styles.submitButtonGradient}
            >
              {submitting ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <>
                  <Ionicons name="send" size={24} color="#FFF" />
                  <Text style={styles.submitButtonText}>Submit Feedback</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  header: {
    paddingTop: 60,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  headerContent: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFF',
    marginBottom: 5,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#FFF',
    opacity: 0.9,
  },
  closeButton: {
    position: 'absolute',
    top: 60,
    right: 20,
    padding: 8,
  },
  content: {
    flex: 1,
  },
  section: {
    backgroundColor: '#FFF',
    padding: 20,
    marginTop: 15,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginLeft: 10,
  },
  platformSubtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 20,
    lineHeight: 20,
  },
  ratingSection: {
    marginBottom: 20,
  },
  ratingLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
    marginBottom: 10,
  },
  stars: {
    flexDirection: 'row',
    gap: 8,
  },
  starButton: {
    padding: 4,
  },
  textInputSection: {
    marginTop: 10,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: '#F9F9F9',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    padding: 15,
    fontSize: 14,
    color: '#333',
    minHeight: 120,
  },
  aspectsSection: {
    marginBottom: 20,
  },
  aspectsTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
  },
  aspectRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  aspectLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  aspectLabelText: {
    fontSize: 14,
    color: '#666',
    marginLeft: 8,
  },
  aspectStars: {
    flexDirection: 'row',
    gap: 4,
  },
  bottomPadding: {
    height: 100,
  },
  footer: {
    padding: 20,
    backgroundColor: '#FFF',
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  submitButton: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 10,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFF',
  },
});

export default PlatformFeedbackModal;
