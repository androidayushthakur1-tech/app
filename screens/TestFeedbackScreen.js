import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import FeedbackModal from '../components/FeedbackModal';

const TestFeedbackScreen = ({ navigation }) => {
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);

  const handleFeedbackSuccess = () => {
    setShowFeedbackModal(false);
    Alert.alert(
      'Success! ✅',
      'Feedback has been saved to Firebase!\n\nCheck:\n- customerFeedbacks collection\n- platformFeedbacks collection'
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient colors={['#667eea', '#764ba2']} style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Test Feedback System</Text>
      </LinearGradient>

      <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
        <View style={styles.infoCard}>
          <Ionicons name="information-circle" size={40} color="#667eea" />
          <Text style={styles.infoTitle}>Dual Feedback System</Text>
          <Text style={styles.infoText}>
            This feedback form appears when a service provider completes an order.
          </Text>
        </View>

        <View style={styles.featuresCard}>
          <Text style={styles.featuresTitle}>What's Included:</Text>
          
          <View style={styles.featureItem}>
            <Ionicons name="person" size={24} color="#10B981" />
            <View style={styles.featureText}>
              <Text style={styles.featureLabel}>Customer Feedback</Text>
              <Text style={styles.featureDesc}>Rate customer cooperation & behavior</Text>
            </View>
          </View>

          <View style={styles.featureItem}>
            <Ionicons name="apps" size={24} color="#667eea" />
            <View style={styles.featureText}>
              <Text style={styles.featureLabel}>Platform Feedback</Text>
              <Text style={styles.featureDesc}>Rate app usability, payments, support, etc.</Text>
            </View>
          </View>

          <View style={styles.featureItem}>
            <Ionicons name="star" size={24} color="#FFD700" />
            <View style={styles.featureText}>
              <Text style={styles.featureLabel}>5-Star Ratings</Text>
              <Text style={styles.featureDesc}>Touch stars to rate from 1 to 5</Text>
            </View>
          </View>

          <View style={styles.featureItem}>
            <Ionicons name="chatbubble-ellipses" size={24} color="#F59E0B" />
            <View style={styles.featureText}>
              <Text style={styles.featureLabel}>Comments</Text>
              <Text style={styles.featureDesc}>Optional text feedback</Text>
            </View>
          </View>
        </View>

        <View style={styles.dataCard}>
          <Text style={styles.dataTitle}>📊 Data Saved to Firebase:</Text>
          <View style={styles.collectionBadge}>
            <Text style={styles.badgeText}>customerFeedbacks</Text>
          </View>
          <View style={styles.collectionBadge}>
            <Text style={styles.badgeText}>platformFeedbacks</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.testButton}
          onPress={() => setShowFeedbackModal(true)}
        >
          <LinearGradient
            colors={['#10B981', '#059669']}
            style={styles.testButtonGradient}
          >
            <Ionicons name="rocket" size={24} color="#FFF" />
            <Text style={styles.testButtonText}>Open Feedback Modal</Text>
          </LinearGradient>
        </TouchableOpacity>

        <View style={styles.noteCard}>
          <Ionicons name="bulb" size={20} color="#F59E0B" />
          <Text style={styles.noteText}>
            In production, this modal automatically opens when "Complete Order" is clicked.
          </Text>
        </View>
      </ScrollView>

      <FeedbackModal
        visible={showFeedbackModal}
        onClose={() => setShowFeedbackModal(false)}
        orderId="TEST_ORDER_12345"
        customerId="TEST_CUSTOMER_ID"
        customerName="John Doe"
        onSubmitSuccess={handleFeedbackSuccess}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  header: {
    paddingTop: 20,
    paddingBottom: 20,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    padding: 8,
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFF',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
  },
  infoCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginBottom: 20,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  infoTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 12,
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 20,
  },
  featuresCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  featuresTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  featureText: {
    flex: 1,
    marginLeft: 12,
  },
  featureLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  featureDesc: {
    fontSize: 13,
    color: '#666',
  },
  dataCard: {
    backgroundColor: '#F0F4FF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#667eea',
  },
  dataTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  collectionBadge: {
    backgroundColor: '#667eea',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    marginBottom: 8,
    alignSelf: 'flex-start',
  },
  badgeText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },
  testButton: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 20,
    elevation: 4,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  testButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    gap: 12,
  },
  testButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFF',
  },
  noteCard: {
    flexDirection: 'row',
    backgroundColor: '#FEF3C7',
    padding: 16,
    borderRadius: 12,
    gap: 12,
    marginBottom: 20,
  },
  noteText: {
    flex: 1,
    fontSize: 13,
    color: '#92400E',
    lineHeight: 18,
  },
});

export default TestFeedbackScreen;
