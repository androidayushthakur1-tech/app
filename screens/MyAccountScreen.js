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
  Dimensions,
  Animated,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { signOutUser, getUserData } from '../services/authService';
import { auth, db, storage } from '../config/firebase';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { getCompletedRequests } from '../services/requestService';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../constants/theme';
import PlatformFeedbackModal from '../components/PlatformFeedbackModal';

const { width, height } = Dimensions.get('window');
const HEADER_HEIGHT = 400;

const MyAccountScreen = ({ navigation }) => {
  const [loading, setLoading] = useState(true);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [showPlatformFeedbackModal, setShowPlatformFeedbackModal] = useState(false);
  const scrollY = new Animated.Value(0);
  
  const [userData, setUserData] = useState({
    fullName: '',
    email: '',
    phone: '',
    gender: '',
    serviceProviderId: '',
    profilePicture: '',
    address: '',
    city: '',
    state: '',
    zipCode: '',
    bio: '',
    rating: 0,
    completedJobs: 0,
    totalEarnings: 0,
    isVerified: false,
    aadhaarSubmitted: false,
    verificationStatus: 'pending',
    isActive: false,
    activationPaid: false,
    lastPhotoUploadWeek: null,
    createdAt: null,
  });

  useEffect(() => {
    loadUserData();
    
    const unsubscribe = navigation.addListener('focus', () => {
      loadUserData();
    });
    
    return unsubscribe;
  }, [navigation]);

  const loadUserData = async () => {
    try {
      const user = auth.currentUser;
      if (user) {
        const result = await getUserData(user.uid);
        if (result.success && result.data) {
          const completedResult = await getCompletedRequests(user.uid);
          const completedCount = completedResult.success ? (completedResult.data || []).length : 0;
          
          let totalEarnings = 0;
          if (completedResult.success && completedResult.data) {
            totalEarnings = completedResult.data.reduce((sum, order) => {
              const orderAmount = order.totalPrice || order.payment?.total || 0;
              return sum + orderAmount;
            }, 0);
          }

          const data = {
            fullName: result.data.fullName || '',
            email: result.data.email || user.email || '',
            phone: result.data.phone || '',
            gender: result.data.gender || '',
            serviceProviderId: result.data.serviceProviderId || '',
            profilePicture: result.data.profilePicture || '',
            photoURL: result.data.photoURL || user.photoURL || '',
            address: result.data.address || '',
            city: result.data.city || '',
            state: result.data.state || '',
            zipCode: result.data.zipCode || '',
            bio: result.data.bio || '',
            rating: result.data.rating || 0,
            completedJobs: completedCount,
            totalEarnings: totalEarnings,
            isVerified: result.data.isVerified === true, // Direct from backend verification
            aadhaarSubmitted: result.data.aadhaarFront && result.data.aadhaarBack ? true : false,
            verificationStatus: result.data.verificationStatus || 'pending', // pending, verified, rejected
            isActive: result.data.isActive === true, // Active only after payment
            activationPaid: result.data.activationPaid === true, // Track if ₹39 paid
            lastPhotoUploadWeek: result.data.lastPhotoUploadWeek || null,
            createdAt: result.data.createdAt || result.data.joinedDate || null,
          };

          setUserData(data);
        }
      }
    } catch (error) {
      console.error('Error loading user data:', error);
      Alert.alert('Error', 'Failed to load profile data');
    } finally {
      setLoading(false);
    }
  };

  const isNewWeek = () => {
    if (!userData.lastPhotoUploadWeek) return true;
    
    const lastUpload = new Date(userData.lastPhotoUploadWeek);
    const now = new Date();
    const weekDiff = Math.floor((now - lastUpload) / (7 * 24 * 60 * 60 * 1000));
    
    return weekDiff >= 1;
  };

  // Format date helper function
  const formatDate = (timestamp) => {
    try {
      if (!timestamp) return '';
      const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
      const options = { month: 'short', year: 'numeric' };
      return date.toLocaleDateString('en-US', options);
    } catch (error) {
      console.error('Error formatting date:', error);
      return '';
    }
  };

  const handleUploadPhoto = async () => {
    try {
      const newWeek = isNewWeek();
      
      if (newWeek) {
        Alert.alert(
          'Weekly Photo Update',
          'Please take a fresh photo using your camera for this week.',
          [
            {
              text: 'Take Photo',
              onPress: async () => {
                await takePhotoFromCamera();
              }
            },
            {
              text: 'Use Gallery',
              style: 'cancel',
              onPress: async () => {
                await pickFromGallery();
              }
            }
          ]
        );
      } else {
        Alert.alert(
          'Update Profile Photo',
          'Choose an option',
          [
            {
              text: 'Take Photo',
              onPress: async () => {
                await takePhotoFromCamera();
              }
            },
            {
              text: 'Choose from Gallery',
              onPress: async () => {
                await pickFromGallery();
              }
            },
            {
              text: 'Cancel',
              style: 'cancel'
            }
          ]
        );
      }
    } catch (error) {
      console.error('Error:', error);
      Alert.alert('Error', 'Something went wrong');
    }
  };

  const takePhotoFromCamera = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please grant camera permissions to take a photo.');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        await uploadPhotoToFirebase(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Error taking photo:', error);
      Alert.alert('Error', 'Failed to take photo');
    }
  };

  const pickFromGallery = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please grant gallery permissions to choose a photo.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        await uploadPhotoToFirebase(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Error picking from gallery:', error);
      Alert.alert('Error', 'Failed to pick photo');
    }
  };

  const uploadPhotoToFirebase = async (imageUri) => {
    try {
      setUploadingPhoto(true);
      const user = auth.currentUser;
      const filename = `profile_${user.uid}_${Date.now()}.jpg`;
      const storageRef = ref(storage, `profilePictures/${filename}`);
      
      const response = await fetch(imageUri);
      const blob = await response.blob();
      
      await uploadBytes(storageRef, blob);
      const downloadURL = await getDownloadURL(storageRef);
      
      const providerRef = doc(db, 'serviceProviders', user.uid);
      await updateDoc(providerRef, {
        profilePicture: downloadURL,
        photoURL: downloadURL,
        lastPhotoUploadWeek: new Date().toISOString(),
        updatedAt: serverTimestamp(),
      });
      
      setUserData(prev => ({ 
        ...prev, 
        profilePicture: downloadURL,
        photoURL: downloadURL,
        lastPhotoUploadWeek: new Date().toISOString(),
      }));
      
      Alert.alert('Success', 'Profile photo updated successfully!');
    } catch (error) {
      console.error('Error uploading photo:', error);
      Alert.alert('Error', 'Failed to upload photo. Please try again.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          try {
            await signOutUser();
            navigation.replace('Login');
          } catch (error) {
            Alert.alert('Error', 'Failed to logout');
          }
        },
      },
    ]);
  };

  const headerOpacity = scrollY.interpolate({
    inputRange: [0, HEADER_HEIGHT - 100],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  const headerTranslateY = scrollY.interpolate({
    inputRange: [0, HEADER_HEIGHT - 100],
    outputRange: [0, -50],
    extrapolate: 'clamp',
  });

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading profile...</Text>
      </View>
    );
  }

  const profileImage = userData.profilePicture || userData.photoURL;
  
  // Check profile completion
  const isProfileComplete = userData.fullName && userData.phone && userData.address && userData.city && userData.state && userData.zipCode;
  const hasProfilePhoto = profileImage ? true : false;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      
      <Animated.View 
        style={[
          styles.headerContainer,
          {
            opacity: headerOpacity,
            transform: [{ translateY: headerTranslateY }],
          },
        ]}
      >
        <LinearGradient
          colors={[COLORS.primary, COLORS.secondary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.headerGradient}
        >
          {/* Top Navigation Bar */}
          <View style={styles.topNavBar}>
            <Text style={styles.headerTitleText}>My Account</Text>
            <TouchableOpacity 
              style={styles.logoutButtonTop}
              onPress={handleSignOut}
              activeOpacity={0.8}
            >
              <Ionicons name="log-out-outline" size={20} color={COLORS.white} />
              <Text style={styles.logoutButtonText}>Logout</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.profileSection}>
            <View style={styles.photoWrapper}>
              {profileImage ? (
                <Image source={{ uri: profileImage }} style={styles.profileImage} />
              ) : (
                <View style={styles.profileImagePlaceholder}>
                  <View style={styles.avatarPlaceholder}>
                    <Text style={styles.avatarText}>
                      {userData.fullName ? userData.fullName.charAt(0).toUpperCase() : 'S'}
                    </Text>
                  </View>
                  {!hasProfilePhoto && (
                    <View style={styles.photoWarningBadge}>
                      <Ionicons name="warning" size={12} color={COLORS.white} />
                    </View>
                  )}
                </View>
              )}
              
              <TouchableOpacity 
                style={styles.photoButton}
                onPress={handleUploadPhoto}
                disabled={uploadingPhoto}
              >
                {uploadingPhoto ? (
                  <ActivityIndicator size="small" color={COLORS.primary} />
                ) : (
                  <Ionicons name="camera" size={20} color={COLORS.primary} />
                )}
              </TouchableOpacity>
            </View>

            <Text style={styles.profileName}>{userData.fullName || 'Service Provider'}</Text>
            <Text style={styles.profileEmail}>{userData.email}</Text>
            {userData.gender && (
              <View style={styles.genderBadgeContainer}>
                <Ionicons 
                  name={userData.gender === 'Male' ? 'male' : userData.gender === 'Female' ? 'female' : 'people-outline'} 
                  size={14} 
                  color="rgba(255,255,255,0.9)" 
                />
                <Text style={styles.genderText}>{userData.gender}</Text>
              </View>
            )}
            
            <View style={styles.profileInfoRow}>
              {userData.serviceProviderId && (
                <View style={styles.serviceIdContainer}>
                  <Ionicons name="finger-print" size={16} color="rgba(255,255,255,0.9)" />
                  <Text style={styles.profileId}>{userData.serviceProviderId}</Text>
                </View>
              )}
              
              {userData.createdAt && formatDate(userData.createdAt) && (
                <View style={styles.joinedDateContainer}>
                  <Ionicons name="calendar-outline" size={16} color="rgba(255,255,255,0.9)" />
                  <Text style={styles.joinedDateText}>
                    Joined {formatDate(userData.createdAt)}
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.badgesRow}>
              <View style={[styles.badge, userData.isVerified ? styles.badgeSuccess : styles.badgeWarning]}>
                <Ionicons 
                  name={userData.isVerified ? "shield-checkmark" : "shield-outline"} 
                  size={14} 
                  color={COLORS.white} 
                />
                <Text style={styles.badgeText}>
                  {userData.isVerified ? 'Verified' : userData.aadhaarSubmitted ? 'Pending' : 'Not Verified'}
                </Text>
              </View>

              <View style={[styles.badge, userData.activationPaid ? styles.badgeSuccess : styles.badgeError]}>
                <Ionicons 
                  name={userData.activationPaid ? "checkmark-circle" : "close-circle"} 
                  size={14} 
                  color={COLORS.white} 
                />
                <Text style={styles.badgeText}>
                  {userData.activationPaid ? 'Active' : 'Inactive'}
                </Text>
              </View>
            </View>
          </View>
        </LinearGradient>
      </Animated.View>

      <Animated.ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true }
        )}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.contentContainer}>
          {/* Account Status Warnings */}
          {!userData.isActive && (
            <View style={styles.warningCard}>
              <View style={styles.warningHeader}>
                <Ionicons name="alert-circle" size={24} color={COLORS.error} />
                <Text style={styles.warningTitle}>Account Inactive</Text>
              </View>
              <Text style={styles.warningText}>
                Your account is currently inactive. Complete all verification steps to activate your account and start receiving orders.
              </Text>
            </View>
          )}

          {!isProfileComplete && (
            <View style={styles.warningCard}>
              <View style={styles.warningHeader}>
                <Ionicons name="information-circle" size={24} color={COLORS.warning} />
                <Text style={styles.warningTitle}>Complete Your Profile</Text>
              </View>
              <Text style={styles.warningText}>
                Please complete your profile information to proceed with verification.
              </Text>
              <TouchableOpacity 
                style={styles.warningButton}
                onPress={() => navigation.navigate('EditProfile', { userData })}
              >
                <Text style={styles.warningButtonText}>Complete Now</Text>
                <Ionicons name="arrow-forward" size={16} color={COLORS.white} />
              </TouchableOpacity>
            </View>
          )}

          {!hasProfilePhoto && (
            <View style={styles.warningCard}>
              <View style={styles.warningHeader}>
                <Ionicons name="camera" size={24} color={COLORS.warning} />
                <Text style={styles.warningTitle}>Upload Profile Photo</Text>
              </View>
              <Text style={styles.warningText}>
                Add a professional profile photo to build trust with customers.
              </Text>
              <TouchableOpacity 
                style={styles.warningButton}
                onPress={handleUploadPhoto}
              >
                <Text style={styles.warningButtonText}>Upload Photo</Text>
                <Ionicons name="arrow-forward" size={16} color={COLORS.white} />
              </TouchableOpacity>
            </View>
          )}

          {/* Verification Steps - Only show if not fully activated */}
          {!userData.isActive && (
            <View style={styles.verificationSection}>
              <Text style={styles.sectionTitle}>Verification Progress</Text>
              
              {/* Step 1: Account Created */}
              <View style={styles.verificationStep}>
                <View style={[styles.stepIndicator, styles.stepCompleted]}>
                  <Ionicons name="checkmark" size={20} color={COLORS.white} />
                </View>
                <View style={styles.stepContent}>
                  <Text style={styles.stepTitle}>Account Created</Text>
                  <Text style={styles.stepDescription}>Your account has been created successfully</Text>
                </View>
              </View>

            {/* Step 2: Profile Completed */}
            <View style={styles.verificationStep}>
              <View style={[styles.stepIndicator, isProfileComplete ? styles.stepCompleted : styles.stepPending]}>
                {isProfileComplete ? (
                  <Ionicons name="checkmark" size={20} color={COLORS.white} />
                ) : (
                  <Text style={styles.stepNumber}>2</Text>
                )}
              </View>
              <View style={styles.stepContent}>
                <Text style={styles.stepTitle}>Complete Profile</Text>
                <Text style={styles.stepDescription}>
                  {isProfileComplete ? 'Profile completed' : 'Fill in all required information'}
                </Text>
              </View>
              {!isProfileComplete && (
                <TouchableOpacity onPress={() => navigation.navigate('EditProfile', { userData })}>
                  <Ionicons name="arrow-forward-circle" size={28} color={COLORS.primary} />
                </TouchableOpacity>
              )}
            </View>

            {/* Step 3: Aadhaar Verification */}
            <View style={styles.verificationStep}>
              <View style={[
                styles.stepIndicator, 
                userData.isVerified 
                  ? styles.stepCompleted 
                  : userData.aadhaarSubmitted 
                    ? styles.stepWarning 
                    : styles.stepPending
              ]}>
                {userData.isVerified ? (
                  <Ionicons name="checkmark" size={20} color={COLORS.white} />
                ) : userData.aadhaarSubmitted ? (
                  <Ionicons name="time-outline" size={20} color={COLORS.white} />
                ) : (
                  <Text style={styles.stepNumber}>3</Text>
                )}
              </View>
              <View style={styles.stepContent}>
                <Text style={styles.stepTitle}>Aadhaar Verification</Text>
                <Text style={styles.stepDescription}>
                  {userData.isVerified 
                    ? 'Aadhaar verified successfully' 
                    : userData.aadhaarSubmitted 
                      ? 'Under review - Admin will verify soon' 
                      : 'Upload Aadhaar card for verification'}
                </Text>
              </View>
              {!userData.isVerified && !userData.aadhaarSubmitted && isProfileComplete && (
                <TouchableOpacity onPress={() => navigation.navigate('AadhaarVerification')}>
                  <Ionicons name="arrow-forward-circle" size={28} color={COLORS.primary} />
                </TouchableOpacity>
              )}
            </View>

            {/* Step 4: Activation Payment */}
            <View style={[styles.verificationStep, !userData.aadhaarSubmitted && styles.verificationStepDisabled]}>
              <View style={[styles.stepIndicator, userData.activationPaid ? styles.stepCompleted : styles.stepPending]}>
                {userData.activationPaid ? (
                  <Ionicons name="checkmark" size={20} color={COLORS.white} />
                ) : userData.aadhaarSubmitted ? (
                  <Text style={styles.stepNumber}>4</Text>
                ) : (
                  <Ionicons name="lock-closed" size={20} color={COLORS.gray600} />
                )}
              </View>
              <View style={styles.stepContent}>
                <Text style={styles.stepTitle}>Activation Payment</Text>
                <Text style={styles.stepDescription}>
                  {userData.activationPaid 
                    ? 'Payment completed - Account active' 
                    : userData.aadhaarSubmitted 
                      ? 'Pay ₹39 activation fee'
                      : 'Submit Aadhaar first to unlock'}
                </Text>
              </View>
              {!userData.activationPaid && userData.aadhaarSubmitted && (
                <TouchableOpacity onPress={() => navigation.navigate('ActivationPayment')}>
                  <Ionicons name="arrow-forward-circle" size={28} color={COLORS.primary} />
                </TouchableOpacity>
              )}
            </View>
          </View>
          )}

          {/* Stats Grid - Always visible */}
          <View style={styles.statsGrid}>
            <View style={[styles.statCard, { backgroundColor: COLORS.warningLight }]}>
              <View style={[styles.statIconContainer, { backgroundColor: COLORS.warning }]}>
                <Ionicons name="star" size={24} color={COLORS.white} />
              </View>
              <Text style={styles.statValue}>{userData.rating.toFixed(1)}</Text>
              <Text style={styles.statLabel}>Rating</Text>
            </View>

            <View style={[styles.statCard, { backgroundColor: COLORS.successLight }]}>
              <View style={[styles.statIconContainer, { backgroundColor: COLORS.success }]}>
                <Ionicons name="checkmark-done" size={24} color={COLORS.white} />
              </View>
              <Text style={styles.statValue}>{userData.completedJobs}</Text>
              <Text style={styles.statLabel}>Completed</Text>
            </View>

            <View style={[styles.statCard, { backgroundColor: COLORS.infoLight }]}>
              <View style={[styles.statIconContainer, { backgroundColor: COLORS.info }]}>
                <Ionicons name="wallet" size={24} color={COLORS.white} />
              </View>
              <Text style={styles.statValue}>₹{(userData.totalEarnings / 1000).toFixed(1)}k</Text>
              <Text style={styles.statLabel}>Earnings</Text>
            </View>
          </View>

          {/* Account Settings */}
          <View style={styles.sectionContainer}>
            <Text style={styles.sectionTitle}>Account Settings</Text>
            
            <TouchableOpacity 
              style={styles.settingCard}
              onPress={() => navigation.navigate('EditProfile', { userData })}
              activeOpacity={0.7}
            >
              <View style={styles.settingIconContainer}>
                <Ionicons name="person-outline" size={24} color={COLORS.primary} />
              </View>
              <View style={styles.settingContent}>
                <Text style={styles.settingTitle}>Edit Profile</Text>
                <Text style={styles.settingSubtitle}>Update your information</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={COLORS.gray400} />
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.settingCard}
              onPress={() => navigation.navigate('ChangePassword')}
              activeOpacity={0.7}
            >
              <View style={styles.settingIconContainer}>
                <Ionicons name="lock-closed-outline" size={24} color={COLORS.primary} />
              </View>
              <View style={styles.settingContent}>
                <Text style={styles.settingTitle}>Security</Text>
                <Text style={styles.settingSubtitle}>Change your password</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={COLORS.gray400} />
            </TouchableOpacity>
          </View>

          {/* Support & Info */}
          <View style={styles.sectionContainer}>
            <Text style={styles.sectionTitle}>Support & Information</Text>

            <TouchableOpacity 
              style={[styles.settingCard, { backgroundColor: '#F0FDF4', borderWidth: 1.5, borderColor: '#10B981' }]}
              onPress={() => setShowPlatformFeedbackModal(true)}
              activeOpacity={0.7}
            >
              <View style={[styles.settingIconContainer, { backgroundColor: '#D1FAE5' }]}>
                <Ionicons name="star" size={24} color="#10B981" />
              </View>
              <View style={styles.settingContent}>
                <Text style={[styles.settingTitle, { color: '#10B981', fontWeight: '700' }]}>Give Feedback</Text>
                <Text style={styles.settingSubtitle}>Help us improve RapsApp</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#10B981" />
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.settingCard}
              onPress={() => navigation.navigate('HelpSupport')}
              activeOpacity={0.7}
            >
              <View style={styles.settingIconContainer}>
                <Ionicons name="help-circle-outline" size={24} color={COLORS.primary} />
              </View>
              <View style={styles.settingContent}>
                <Text style={styles.settingTitle}>Help & Support</Text>
                <Text style={styles.settingSubtitle}>Get help and support</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={COLORS.gray400} />
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.settingCard}
              onPress={() => navigation.navigate('AboutRapsApp')}
              activeOpacity={0.7}
            >
              <View style={styles.settingIconContainer}>
                <Ionicons name="information-circle-outline" size={24} color={COLORS.primary} />
              </View>
              <View style={styles.settingContent}>
                <Text style={styles.settingTitle}>About RapsApp</Text>
                <Text style={styles.settingSubtitle}>Learn more about us</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={COLORS.gray400} />
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.settingCard}
              onPress={() => navigation.navigate('PrivacyPolicy')}
              activeOpacity={0.7}
            >
              <View style={styles.settingIconContainer}>
                <Ionicons name="shield-checkmark-outline" size={24} color={COLORS.primary} />
              </View>
              <View style={styles.settingContent}>
                <Text style={styles.settingTitle}>Privacy Policy</Text>
                <Text style={styles.settingSubtitle}>Read our privacy policy</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={COLORS.gray400} />
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.settingCard}
              onPress={() => navigation.navigate('TermsConditions')}
              activeOpacity={0.7}
            >
              <View style={styles.settingIconContainer}>
                <Ionicons name="document-text-outline" size={24} color={COLORS.primary} />
              </View>
              <View style={styles.settingContent}>
                <Text style={styles.settingTitle}>Terms & Conditions</Text>
                <Text style={styles.settingSubtitle}>Read terms and conditions</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={COLORS.gray400} />
            </TouchableOpacity>
          </View>

          {/* App Version */}
          <View style={styles.versionContainer}>
            <Text style={styles.versionText}>Version 1.0.0</Text>
            <Text style={styles.appNameText}>RapsApp Service Provider App</Text>
          </View>

          <View style={styles.bottomSpacing} />
        </View>
      </Animated.ScrollView>

      {/* Platform Feedback Modal */}
      <PlatformFeedbackModal
        visible={showPlatformFeedbackModal}
        onClose={() => setShowPlatformFeedbackModal(false)}
        onSubmitSuccess={() => {
          setShowPlatformFeedbackModal(false);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  loadingText: {
    marginTop: SPACING.lg,
    fontSize: TYPOGRAPHY.body1,
    color: COLORS.textSecondary,
  },
  headerContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1,
  },
  headerGradient: {
    height: HEADER_HEIGHT,
    paddingTop: Platform.OS === 'ios' ? 50 : StatusBar.currentHeight + 10,
    paddingBottom: SPACING.lg,
  },
  profileSection: {
    alignItems: 'center',
    marginTop: SPACING.md,
  },
  photoWrapper: {
    position: 'relative',
    marginBottom: SPACING.md,
  },
  profileImage: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 4,
    borderColor: COLORS.white,
  },
  profileImagePlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 4,
    borderColor: COLORS.white,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  avatarPlaceholder: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: COLORS.white + '40',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 48,
    fontWeight: '700',
    color: COLORS.white,
  },
  photoWarningBadge: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.warning,
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoButton: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
    ...SHADOWS.medium,
  },
  profileName: {
    fontSize: TYPOGRAPHY.h3,
    fontWeight: '700',
    color: COLORS.white,
    marginBottom: SPACING.xs,
  },
  profileEmail: {
    fontSize: TYPOGRAPHY.body2,
    color: 'rgba(255,255,255,0.9)',
    marginBottom: SPACING.xs,
  },
  genderBadgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: 'rgba(255,255,255,0.25)',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.full,
    gap: SPACING.xs,
    marginTop: SPACING.xs,
  },
  genderText: {
    fontSize: TYPOGRAPHY.body3,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.95)',
  },
  profileInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginTop: SPACING.sm,
  },
  serviceIdContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.full,
    gap: SPACING.xs,
  },
  profileId: {
    fontSize: TYPOGRAPHY.body3,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.95)',
  },
  joinedDateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.full,
    gap: SPACING.xs,
  },
  joinedDateText: {
    fontSize: TYPOGRAPHY.body3,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.95)',
  },
  badgesRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.full,
  },
  badgeSuccess: {
    backgroundColor: COLORS.success,
  },
  badgeWarning: {
    backgroundColor: COLORS.warning,
  },
  badgeInfo: {
    backgroundColor: COLORS.info,
  },
  badgeGray: {
    backgroundColor: COLORS.gray400,
  },
  badgeError: {
    backgroundColor: COLORS.error,
  },
  badgeText: {
    fontSize: TYPOGRAPHY.body3,
    fontWeight: '600',
    color: COLORS.white,
  },
  warningCard: {
    backgroundColor: COLORS.white,
    padding: SPACING.lg,
    borderRadius: BORDER_RADIUS.lg,
    marginBottom: SPACING.md,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.warning,
    ...SHADOWS.card,
  },
  warningHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  warningTitle: {
    fontSize: TYPOGRAPHY.body1,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginLeft: SPACING.sm,
  },
  warningText: {
    fontSize: TYPOGRAPHY.body2,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  warningButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    borderRadius: BORDER_RADIUS.md,
    marginTop: SPACING.md,
    gap: SPACING.xs,
  },
  warningButtonText: {
    fontSize: TYPOGRAPHY.body2,
    fontWeight: '600',
    color: COLORS.white,
  },
  verificationSection: {
    marginTop: SPACING.lg,
    marginBottom: SPACING.md,
  },
  verificationStep: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    padding: SPACING.lg,
    borderRadius: BORDER_RADIUS.lg,
    marginBottom: SPACING.sm,
    ...SHADOWS.card,
  },
  verificationStepDisabled: {
    opacity: 0.6,
    backgroundColor: COLORS.gray100,
  },
  stepIndicator: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  stepCompleted: {
    backgroundColor: COLORS.success,
  },
  stepWarning: {
    backgroundColor: COLORS.warning,
  },
  stepPending: {
    backgroundColor: COLORS.gray300,
  },
  stepNumber: {
    fontSize: TYPOGRAPHY.body1,
    fontWeight: '700',
    color: COLORS.gray600,
  },
  stepContent: {
    flex: 1,
  },
  stepTitle: {
    fontSize: TYPOGRAPHY.body1,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs / 2,
  },
  stepDescription: {
    fontSize: TYPOGRAPHY.body3,
    color: COLORS.textSecondary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: HEADER_HEIGHT + 10,
  },
  contentContainer: {
    paddingHorizontal: SPACING.lg,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginTop: SPACING.lg,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
    ...SHADOWS.card,
  },
  statIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  statValue: {
    fontSize: TYPOGRAPHY.h4,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  statLabel: {
    fontSize: TYPOGRAPHY.body3,
    color: COLORS.textSecondary,
  },
  sectionContainer: {
    marginTop: SPACING.xl,
  },
  sectionTitle: {
    fontSize: TYPOGRAPHY.h6,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
    paddingHorizontal: SPACING.xs,
  },
  settingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    padding: SPACING.lg,
    borderRadius: BORDER_RADIUS.lg,
    marginBottom: SPACING.sm,
    ...SHADOWS.card,
  },
  settingIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.primaryLight + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  settingContent: {
    flex: 1,
  },
  settingTitle: {
    fontSize: TYPOGRAPHY.body1,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs / 2,
  },
  settingSubtitle: {
    fontSize: TYPOGRAPHY.body3,
    color: COLORS.textSecondary,
  },
  topNavBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingTop: 50,
    paddingBottom: SPACING.lg,
  },
  logoutButtonTop: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
    gap: 6,
  },
  logoutButtonText: {
    fontSize: TYPOGRAPHY.body2,
    fontWeight: '600',
    color: COLORS.white,
  },
  headerTitleText: {
    fontSize: TYPOGRAPHY.h2,
    fontWeight: '700',
    color: COLORS.white,
  },
  versionContainer: {
    alignItems: 'center',
    paddingVertical: SPACING.lg,
    marginTop: SPACING.xl,
  },
  versionText: {
    fontSize: TYPOGRAPHY.caption,
    color: COLORS.gray400,
    marginBottom: 4,
  },
  appNameText: {
    fontSize: TYPOGRAPHY.caption,
    color: COLORS.gray500,
    fontWeight: '500',
  },
  bottomSpacing: {
    height: 100,
  },
});

export default MyAccountScreen;
