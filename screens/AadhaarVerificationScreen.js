// Aadhaar Verification Screen
import React, { useState, useEffect } from 'react';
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
  Image,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { auth, db, storage } from '../config/firebase';
import { doc, updateDoc, serverTimestamp, getDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../constants/theme';

const AadhaarVerificationScreen = ({ navigation }) => {
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [frontImage, setFrontImage] = useState(null);
  const [backImage, setBackImage] = useState(null);
  const [alreadySubmitted, setAlreadySubmitted] = useState(false);

  useEffect(() => {
    checkAadhaarStatus();
  }, []);

  const checkAadhaarStatus = async () => {
    try {
      const user = auth.currentUser;
      if (!user) return;

      const providerRef = doc(db, 'serviceProviders', user.uid);
      const providerDoc = await getDoc(providerRef);

      if (providerDoc.exists()) {
        const data = providerDoc.data();
        if (data.aadhaarFront && data.aadhaarBack) {
          setAlreadySubmitted(true);
          setFrontImage(data.aadhaarFront);
          setBackImage(data.aadhaarBack);
        }
      }
    } catch (error) {
      console.error('Error checking Aadhaar status:', error);
    } finally {
      setLoading(false);
    }
  };

  const pickImage = async (side) => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please grant gallery permissions.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [16, 10],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        if (side === 'front') {
          setFrontImage(result.assets[0].uri);
        } else {
          setBackImage(result.assets[0].uri);
        }
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const uploadAadhaar = async () => {
    if (!frontImage || !backImage) {
      Alert.alert('Error', 'Please upload both front and back images of your Aadhaar card');
      return;
    }

    try {
      setUploading(true);
      const user = auth.currentUser;
      
      // Upload front image
      const frontFilename = `aadhaar_front_${user.uid}_${Date.now()}.jpg`;
      const frontRef = ref(storage, `aadhaarCards/${frontFilename}`);
      const frontResponse = await fetch(frontImage);
      const frontBlob = await frontResponse.blob();
      await uploadBytes(frontRef, frontBlob);
      const frontURL = await getDownloadURL(frontRef);
      
      // Upload back image
      const backFilename = `aadhaar_back_${user.uid}_${Date.now()}.jpg`;
      const backRef = ref(storage, `aadhaarCards/${backFilename}`);
      const backResponse = await fetch(backImage);
      const backBlob = await backResponse.blob();
      await uploadBytes(backRef, backBlob);
      const backURL = await getDownloadURL(backRef);
      
      // Update Firestore
      const providerRef = doc(db, 'serviceProviders', user.uid);
      await updateDoc(providerRef, {
        aadhaarFront: frontURL,
        aadhaarBack: backURL,
        aadhaarSubmittedAt: serverTimestamp(),
        verificationStatus: 'pending',
        updatedAt: serverTimestamp(),
      });
      
      Alert.alert(
        'Success', 
        'Aadhaar card uploaded successfully! Our team will verify your documents within 24-48 hours.',
        [
          {
            text: 'OK',
            onPress: () => navigation.goBack()
          }
        ]
      );
    } catch (error) {
      console.error('Error uploading Aadhaar:', error);
      Alert.alert('Error', 'Failed to upload Aadhaar card. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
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
            <Text style={styles.headerTitle}>Aadhaar Verification</Text>
            <View style={{ width: 40 }} />
          </View>
        </LinearGradient>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading verification status...</Text>
        </View>
      </View>
    );
  }

  if (alreadySubmitted) {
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
            <Text style={styles.headerTitle}>Aadhaar Verification</Text>
            <View style={{ width: 40 }} />
          </View>
        </LinearGradient>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          <View style={[styles.instructionCard, styles.successCard]}>
            <Ionicons name="checkmark-circle" size={48} color={COLORS.success} />
            <Text style={styles.successTitle}>Documents Submitted</Text>
            <Text style={styles.successText}>
              Your Aadhaar documents have been submitted successfully and are under review.
              Our team will verify them within 24-48 hours.
            </Text>
          </View>

          <View style={styles.submittedImagesSection}>
            <Text style={styles.sectionTitle}>Submitted Documents</Text>
            <View style={styles.imagePreviewCard}>
              <Text style={styles.imageLabel}>Front Side</Text>
              <Image source={{ uri: frontImage }} style={styles.previewImage} resizeMode="contain" />
            </View>
            <View style={styles.imagePreviewCard}>
              <Text style={styles.imageLabel}>Back Side</Text>
              <Image source={{ uri: backImage }} style={styles.previewImage} resizeMode="contain" />
            </View>
          </View>

          <TouchableOpacity 
            style={styles.doneButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.doneButtonText}>Go Back</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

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
          <Text style={styles.headerTitle}>Aadhaar Verification</Text>
          <View style={{ width: 40 }} />
        </View>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.instructionCard}>
          <Ionicons name="information-circle" size={32} color={COLORS.primary} />
          <Text style={styles.instructionTitle}>Verification Instructions</Text>
          <Text style={styles.instructionText}>
            • Upload clear photos of both sides of your Aadhaar card{'\n'}
            • Ensure all details are clearly visible{'\n'}
            • Photos should be well-lit and not blurry{'\n'}
            • Our team will verify within 24-48 hours
          </Text>
        </View>

        {/* Front Side */}
        <View style={styles.uploadSection}>
          <Text style={styles.sectionLabel}>Aadhaar Front Side *</Text>
          <TouchableOpacity 
            style={styles.uploadBox}
            onPress={() => pickImage('front')}
          >
            {frontImage ? (
              <Image source={{ uri: frontImage }} style={styles.uploadedImage} resizeMode="contain" />
            ) : (
              <>
                <Ionicons name="cloud-upload-outline" size={48} color={COLORS.gray400} />
                <Text style={styles.uploadText}>Tap to upload front side</Text>
              </>
            )}
          </TouchableOpacity>
          {frontImage && (
            <TouchableOpacity 
              style={styles.changeButton}
              onPress={() => pickImage('front')}
            >
              <Ionicons name="refresh" size={16} color={COLORS.primary} />
              <Text style={styles.changeButtonText}>Change Image</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Back Side */}
        <View style={styles.uploadSection}>
          <Text style={styles.sectionLabel}>Aadhaar Back Side *</Text>
          <TouchableOpacity 
            style={styles.uploadBox}
            onPress={() => pickImage('back')}
          >
            {backImage ? (
              <Image source={{ uri: backImage }} style={styles.uploadedImage} resizeMode="contain" />
            ) : (
              <>
                <Ionicons name="cloud-upload-outline" size={48} color={COLORS.gray400} />
                <Text style={styles.uploadText}>Tap to upload back side</Text>
              </>
            )}
          </TouchableOpacity>
          {backImage && (
            <TouchableOpacity 
              style={styles.changeButton}
              onPress={() => pickImage('back')}
            >
              <Ionicons name="refresh" size={16} color={COLORS.primary} />
              <Text style={styles.changeButtonText}>Change Image</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.noteCard}>
          <Ionicons name="shield-checkmark" size={20} color={COLORS.success} />
          <Text style={styles.noteText}>
            Your information is safe and secure. We use it only for verification purposes.
          </Text>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity 
          style={[styles.submitButton, (!frontImage || !backImage || uploading) && styles.submitButtonDisabled]}
          onPress={uploadAadhaar}
          disabled={!frontImage || !backImage || uploading}
        >
          {uploading ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <>
              <Ionicons name="checkmark-circle" size={24} color={COLORS.white} />
              <Text style={styles.submitButtonText}>Submit for Verification</Text>
            </>
          )}
        </TouchableOpacity>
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
  instructionCard: {
    backgroundColor: COLORS.white,
    padding: SPACING.lg,
    borderRadius: BORDER_RADIUS.lg,
    marginBottom: SPACING.xl,
    alignItems: 'center',
    ...SHADOWS.card,
  },
  instructionTitle: {
    fontSize: TYPOGRAPHY.h6,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  instructionText: {
    fontSize: TYPOGRAPHY.body2,
    color: COLORS.textSecondary,
    lineHeight: 22,
    textAlign: 'left',
    width: '100%',
  },
  uploadSection: {
    marginBottom: SPACING.xl,
  },
  sectionLabel: {
    fontSize: TYPOGRAPHY.body1,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  uploadBox: {
    backgroundColor: COLORS.white,
    borderWidth: 2,
    borderColor: COLORS.gray200,
    borderStyle: 'dashed',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 200,
  },
  uploadText: {
    fontSize: TYPOGRAPHY.body2,
    color: COLORS.gray500,
    marginTop: SPACING.sm,
  },
  uploadedImage: {
    width: '100%',
    height: 200,
    borderRadius: BORDER_RADIUS.md,
  },
  changeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.sm,
    gap: SPACING.xs,
  },
  changeButtonText: {
    fontSize: TYPOGRAPHY.body2,
    color: COLORS.primary,
    fontWeight: '600',
  },
  noteCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.successLight,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    marginBottom: SPACING.xl,
    gap: SPACING.sm,
  },
  noteText: {
    flex: 1,
    fontSize: TYPOGRAPHY.body3,
    color: COLORS.success,
    lineHeight: 18,
  },
  footer: {
    padding: SPACING.lg,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
    gap: SPACING.sm,
    ...SHADOWS.button,
  },
  submitButtonDisabled: {
    backgroundColor: COLORS.gray300,
  },
  submitButtonText: {
    fontSize: TYPOGRAPHY.body1,
    fontWeight: '700',
    color: COLORS.white,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl,
  },
  loadingText: {
    marginTop: SPACING.md,
    fontSize: TYPOGRAPHY.body1,
    color: COLORS.textSecondary,
  },
  successCard: {
    backgroundColor: COLORS.successLight,
    borderColor: COLORS.success,
    borderWidth: 2,
  },
  successTitle: {
    fontSize: TYPOGRAPHY.h5,
    fontWeight: '700',
    color: COLORS.success,
    marginTop: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  successText: {
    fontSize: TYPOGRAPHY.body2,
    color: COLORS.textPrimary,
    lineHeight: 22,
    textAlign: 'center',
  },
  submittedImagesSection: {
    marginBottom: SPACING.xl,
  },
  sectionTitle: {
    fontSize: TYPOGRAPHY.h6,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  imagePreviewCard: {
    backgroundColor: COLORS.white,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
    marginBottom: SPACING.md,
    ...SHADOWS.card,
  },
  imageLabel: {
    fontSize: TYPOGRAPHY.body2,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  previewImage: {
    width: '100%',
    height: 200,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: COLORS.gray100,
  },
  doneButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
    alignItems: 'center',
    marginBottom: SPACING.xl,
    ...SHADOWS.button,
  },
  doneButtonText: {
    fontSize: TYPOGRAPHY.body1,
    fontWeight: '700',
    color: COLORS.white,
  },
});

export default AadhaarVerificationScreen;
