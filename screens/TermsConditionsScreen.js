// Terms and Conditions Screen
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

const TermsConditionsScreen = ({ navigation }) => {
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#667eea" />
      
      {/* Header */}
      <LinearGradient
        colors={['#667eea', '#764ba2']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Terms & Conditions</Text>
        <View style={{ width: 40 }} />
      </LinearGradient>

      <ScrollView 
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
      >
        <Text style={styles.lastUpdated}>Last Updated: November 4, 2025</Text>

        <Text style={styles.intro}>
          Welcome to RapsApp Partner. By using our service provider platform, you agree to these terms and conditions.
        </Text>

        <Text style={styles.sectionTitle}>1. Service Provider Agreement</Text>
        <Text style={styles.paragraph}>
          As a service provider on RapsApp, you agree to:
          {'\n'}• Provide accurate and complete information during registration
          {'\n'}• Upload valid Aadhaar card for identity verification
          {'\n'}• Deliver quality services to customers
          {'\n'}• Maintain professional conduct at all times
          {'\n'}• Respond promptly to service requests
        </Text>

        <Text style={styles.sectionTitle}>2. Account Verification</Text>
        <Text style={styles.paragraph}>
          Your account will be activated only after successful Aadhaar verification by our admin team. This process typically takes 24-48 hours. Until verification is complete, you cannot receive service requests or perform any services.
        </Text>

        <Text style={styles.sectionTitle}>3. Service Fees and Payments</Text>
        <Text style={styles.paragraph}>
          • RapsApp charges a 20% platform fee on each completed service
          {'\n'}• You will receive 80% of the total service amount
          {'\n'}• Payments are processed after service completion
          {'\n'}• Withdrawals are available after 24 hours of earnings
          {'\n'}• Minimum withdrawal amount may apply
        </Text>

        <Text style={styles.sectionTitle}>4. Withdrawal Policy</Text>
        <Text style={styles.paragraph}>
          Earnings can be withdrawn to your registered bank account. Withdrawals are processed within 24 hours after approval. You must maintain accurate bank account information for successful transfers.
        </Text>

        <Text style={styles.sectionTitle}>5. Service Standards</Text>
        <Text style={styles.paragraph}>
          You must:
          {'\n'}• Arrive on time for scheduled services
          {'\n'}• Bring necessary tools and materials
          {'\n'}• Complete services as described
          {'\n'}• Maintain cleanliness and professionalism
          {'\n'}• Follow safety guidelines
        </Text>

        <Text style={styles.sectionTitle}>6. Cancellation Policy</Text>
        <Text style={styles.paragraph}>
          • You may decline service requests before acceptance
          {'\n'}• After accepting, cancellations may affect your rating
          {'\n'}• Repeated cancellations may result in account suspension
          {'\n'}• Valid reasons for cancellation will be considered
        </Text>

        <Text style={styles.sectionTitle}>7. Rating and Reviews</Text>
        <Text style={styles.paragraph}>
          Customers can rate and review your services. Your rating affects your visibility and service request matches. Maintain high-quality service to build a positive reputation.
        </Text>

        <Text style={styles.sectionTitle}>8. Account Suspension</Text>
        <Text style={styles.paragraph}>
          We reserve the right to suspend or terminate accounts for:
          {'\n'}• Violation of terms and conditions
          {'\n'}• Poor service quality or customer complaints
          {'\n'}• Fraudulent activities
          {'\n'}• Unprofessional conduct
          {'\n'}• Failure to maintain active status
        </Text>

        <Text style={styles.sectionTitle}>9. Liability</Text>
        <Text style={styles.paragraph}>
          You are responsible for any damage or loss caused during service delivery. RapsApp is not liable for disputes between you and customers. We recommend maintaining appropriate insurance.
        </Text>

        <Text style={styles.sectionTitle}>10. Data and Privacy</Text>
        <Text style={styles.paragraph}>
          Your personal information is protected as per our Privacy Policy. We collect and use data to improve platform services and match you with appropriate customers.
        </Text>

        <Text style={styles.sectionTitle}>11. Changes to Terms</Text>
        <Text style={styles.paragraph}>
          We may update these terms from time to time. Continued use of the platform after changes constitutes acceptance of new terms. We will notify you of significant changes.
        </Text>

        <Text style={styles.sectionTitle}>12. Contact and Support</Text>
        <Text style={styles.paragraph}>
          For questions or concerns:
          {'\n'}Email: support@rapsapp.in
          {'\n'}Phone: +91 1800-XXX-XXXX
          {'\n'}Website: www.rapsapp.in
        </Text>

        <View style={styles.footer}>
          <Ionicons name="shield-checkmark" size={32} color="#667eea" />
          <Text style={styles.footerTitle}>Secure & Trusted Platform</Text>
          <Text style={styles.footerText}>
            By using RapsApp Partner services, you acknowledge that you have read, understood, and agree to these Terms and Conditions.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    paddingTop: Platform.OS === 'ios' ? 60 : 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
    paddingBottom: 40,
  },
  lastUpdated: {
    fontSize: 13,
    color: '#64748B',
    fontStyle: 'italic',
    marginBottom: 16,
  },
  intro: {
    fontSize: 15,
    color: '#475569',
    lineHeight: 24,
    marginBottom: 24,
    fontWeight: '500',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 24,
    marginBottom: 12,
  },
  paragraph: {
    fontSize: 15,
    color: '#475569',
    lineHeight: 24,
    marginBottom: 16,
  },
  footer: {
    marginTop: 32,
    padding: 24,
    backgroundColor: '#EEF2FF',
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#C7D2FE',
  },
  footerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 12,
    marginBottom: 8,
  },
  footerText: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 20,
    textAlign: 'center',
  },
});

export default TermsConditionsScreen;
