// Activation Payment Screen
import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
  StatusBar,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { auth, db } from '../config/firebase';
import { doc, updateDoc, serverTimestamp, addDoc, collection } from 'firebase/firestore';
import { initiatePhonePePayment } from '../services/phonePeService';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../constants/theme';

const ActivationPaymentScreen = ({ navigation }) => {
  const [processing, setProcessing] = useState(false);

  const handlePayment = async () => {
    Alert.alert(
      'PhonePe Payment',
      'This will open PhonePe payment gateway for ₹39. Continue?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Pay Now',
          onPress: async () => {
            try {
              setProcessing(true);
              const user = auth.currentUser;
              
              // Create payment record
              const paymentData = {
                userId: user.uid,
                userEmail: user.email,
                amount: 39,
                purpose: 'Account Activation Fee',
                status: 'pending',
                paymentMethod: 'phonepe',
                createdAt: serverTimestamp(),
              };
              
              const paymentDoc = await addDoc(collection(db, 'activationPayments'), paymentData);
              console.log('Payment record created:', paymentDoc.id);
              
              // Initiate PhonePe payment
              const paymentResult = await initiatePhonePePayment({
                amount: 39,
                orderId: paymentDoc.id,
                userId: user.uid,
                customerPhone: user.phoneNumber || '',
                description: 'RapsApp Account Activation Fee',
              });
              
              if (paymentResult.success && paymentResult.paymentUrl) {
                console.log('✅ PhonePe payment URL received:', paymentResult.paymentUrl);
                
                // Update payment record with transaction ID
                await updateDoc(doc(db, 'activationPayments', paymentDoc.id), {
                  transactionId: paymentResult.transactionId,
                  paymentUrl: paymentResult.paymentUrl,
                  status: 'initiated',
                  updatedAt: serverTimestamp(),
                });
                
                // Open PhonePe payment page
                const { openPhonePePayment } = await import('../services/phonePeService');
                const opened = await openPhonePePayment(paymentResult.paymentUrl);
                
                if (opened) {
                  // Wait for payment confirmation
                  setTimeout(() => {
                    Alert.alert(
                      'Payment Initiated',
                      'Complete the payment in PhonePe. Return here after payment.',
                      [
                        {
                          text: 'I Completed Payment',
                          onPress: async () => {
                            // Verify payment and activate account
                            try {
                              setProcessing(true);
                              const { verifyPhonePePayment } = await import('../services/phonePeService');
                              const verifyResult = await verifyPhonePePayment(paymentResult.transactionId);
                              
                              if (verifyResult.success && verifyResult.status === 'success') {
                                // Update user as active
                                await updateDoc(doc(db, 'serviceProviders', user.uid), {
                                  isActive: true,
                                  activationPaid: true,
                                  activationPaidAt: serverTimestamp(),
                                  activationTransactionId: paymentResult.transactionId,
                                });
                                
                                await updateDoc(doc(db, 'activationPayments', paymentDoc.id), {
                                  status: 'success',
                                  completedAt: serverTimestamp(),
                                });
                                
                                Alert.alert(
                                  '🎉 Account Activated!',
                                  'Your account is now active. You can start receiving service requests!',
                                  [{ text: 'Start Working', onPress: () => navigation.reset({ index: 0, routes: [{ name: 'MainApp' }] }) }]
                                );
                              } else {
                                Alert.alert('Payment Pending', 'Payment verification in progress. Your account will be activated once payment is confirmed.');
                                navigation.goBack();
                              }
                            } catch (err) {
                              Alert.alert('Note', 'Payment verification in progress. Your account will be activated once confirmed.');
                              navigation.goBack();
                            } finally {
                              setProcessing(false);
                            }
                          }
                        },
                        {
                          text: 'Cancel',
                          onPress: () => navigation.goBack(),
                          style: 'cancel'
                        }
                      ]
                    );
                  }, 1000);
                } else {
                  Alert.alert('Error', 'Could not open PhonePe payment page. Please try again.');
                }
              } else {
                await updateDoc(doc(db, 'activationPayments', paymentDoc.id), {
                  status: 'failed',
                  failedAt: serverTimestamp(),
                  errorMessage: paymentResult.error || 'Failed to get payment URL',
                });
                Alert.alert('Payment Failed', paymentResult.error || 'Could not initiate payment. Please try again.');
              }
            } catch (error) {
              console.error('Error processing payment:', error);
              Alert.alert('Error', 'Failed to process payment. Please try again.');
            } finally {
              setProcessing(false);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      
      <LinearGradient
        colors={[COLORS.primary, COLORS.secondary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color={COLORS.white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Account Activation</Text>
          <View style={{ width: 40 }} />
        </View>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.heroSection}>
          <View style={styles.iconContainer}>
            <Ionicons name="rocket" size={64} color={COLORS.primary} />
          </View>
          <Text style={styles.heroTitle}>Activate Your Account</Text>
          <Text style={styles.heroSubtitle}>
            Complete your final step to start receiving service requests
          </Text>
        </View>

        <View style={styles.priceCard}>
          <Text style={styles.priceLabel}>One-time Activation Fee</Text>
          <View style={styles.priceRow}>
            <Text style={styles.priceSymbol}>₹</Text>
            <Text style={styles.priceAmount}>39</Text>
          </View>
          <Text style={styles.priceNote}>Only pay once, valid forever</Text>
        </View>

        <View style={styles.benefitsCard}>
          <Text style={styles.benefitsTitle}>What You Get</Text>
          
          <View style={styles.benefitItem}>
            <View style={styles.benefitIcon}>
              <Ionicons name="checkmark-circle" size={24} color={COLORS.success} />
            </View>
            <View style={styles.benefitContent}>
              <Text style={styles.benefitTitle}>Active Service Provider Status</Text>
              <Text style={styles.benefitDescription}>
                Start receiving service requests from customers
              </Text>
            </View>
          </View>

          <View style={styles.benefitItem}>
            <View style={styles.benefitIcon}>
              <Ionicons name="notifications" size={24} color={COLORS.success} />
            </View>
            <View style={styles.benefitContent}>
              <Text style={styles.benefitTitle}>Real-time Notifications</Text>
              <Text style={styles.benefitDescription}>
                Get instant alerts for new service requests
              </Text>
            </View>
          </View>

          <View style={styles.benefitItem}>
            <View style={styles.benefitIcon}>
              <Ionicons name="wallet" size={24} color={COLORS.success} />
            </View>
            <View style={styles.benefitContent}>
              <Text style={styles.benefitTitle}>Secure Payments</Text>
              <Text style={styles.benefitDescription}>
                Receive payments directly to your wallet
              </Text>
            </View>
          </View>

          <View style={styles.benefitItem}>
            <View style={styles.benefitIcon}>
              <Ionicons name="headset" size={24} color={COLORS.success} />
            </View>
            <View style={styles.benefitContent}>
              <Text style={styles.benefitTitle}>24/7 Support</Text>
              <Text style={styles.benefitDescription}>
                Get help whenever you need it
              </Text>
            </View>
          </View>

          <View style={styles.benefitItem}>
            <View style={styles.benefitIcon}>
              <Ionicons name="shield-checkmark" size={24} color={COLORS.success} />
            </View>
            <View style={styles.benefitContent}>
              <Text style={styles.benefitTitle}>Verified Badge</Text>
              <Text style={styles.benefitDescription}>
                Build trust with verified status
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.securityNote}>
          <Ionicons name="lock-closed" size={20} color={COLORS.primary} />
          <Text style={styles.securityText}>
            Secure payment powered by PhonePe. Your payment information is encrypted and safe.
          </Text>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity 
          style={[styles.payButton, processing && styles.payButtonDisabled]}
          onPress={handlePayment}
          disabled={processing}
        >
          {processing ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <>
              <Ionicons name="card" size={24} color={COLORS.white} />
              <Text style={styles.payButtonText}>Pay ₹39 & Activate</Text>
            </>
          )}
        </TouchableOpacity>
        <Text style={styles.footerNote}>
          By proceeding, you agree to our Terms & Conditions
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    paddingTop: Platform.OS === 'ios' ? 50 : StatusBar.currentHeight + 10,
    paddingBottom: SPACING.lg,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: TYPOGRAPHY.h5,
    fontWeight: '700',
    color: COLORS.white,
  },
  content: {
    flex: 1,
    padding: SPACING.lg,
  },
  heroSection: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  iconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: COLORS.primaryLight + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  heroTitle: {
    fontSize: TYPOGRAPHY.h4,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  heroSubtitle: {
    fontSize: TYPOGRAPHY.body2,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  priceCard: {
    backgroundColor: COLORS.white,
    padding: SPACING.xl,
    borderRadius: BORDER_RADIUS.lg,
    alignItems: 'center',
    marginBottom: SPACING.xl,
    ...SHADOWS.card,
  },
  priceLabel: {
    fontSize: TYPOGRAPHY.body2,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  priceSymbol: {
    fontSize: TYPOGRAPHY.h4,
    fontWeight: '700',
    color: COLORS.primary,
    marginTop: 8,
  },
  priceAmount: {
    fontSize: 56,
    fontWeight: '700',
    color: COLORS.primary,
    lineHeight: 56,
  },
  priceNote: {
    fontSize: TYPOGRAPHY.body3,
    color: COLORS.success,
    marginTop: SPACING.sm,
    fontWeight: '600',
  },
  benefitsCard: {
    backgroundColor: COLORS.white,
    padding: SPACING.lg,
    borderRadius: BORDER_RADIUS.lg,
    marginBottom: SPACING.lg,
    ...SHADOWS.card,
  },
  benefitsTitle: {
    fontSize: TYPOGRAPHY.h6,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.lg,
  },
  benefitItem: {
    flexDirection: 'row',
    marginBottom: SPACING.lg,
  },
  benefitIcon: {
    marginRight: SPACING.md,
  },
  benefitContent: {
    flex: 1,
  },
  benefitTitle: {
    fontSize: TYPOGRAPHY.body1,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs / 2,
  },
  benefitDescription: {
    fontSize: TYPOGRAPHY.body3,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  securityNote: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    marginBottom: SPACING.xl,
    gap: SPACING.sm,
    ...SHADOWS.card,
  },
  securityText: {
    flex: 1,
    fontSize: TYPOGRAPHY.body3,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  footer: {
    padding: SPACING.lg,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  payButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
    ...SHADOWS.button,
  },
  payButtonDisabled: {
    backgroundColor: COLORS.gray300,
  },
  payButtonText: {
    fontSize: TYPOGRAPHY.h6,
    fontWeight: '700',
    color: COLORS.white,
  },
  footerNote: {
    fontSize: TYPOGRAPHY.body3,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
});

export default ActivationPaymentScreen;
