// RapsApp Partner Portal - Profile Setup Screen
// Service Provider Onboarding

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
  StatusBar,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Picker } from '@react-native-picker/picker';
import { auth } from '../config/firebaseConfig';
import { updateUserProfile } from '../services/authService';

const ProfileSetupScreen = ({ navigation }) => {
  const [profileData, setProfileData] = useState({
    businessName: '',
    serviceCategory: 'plumbing',
    experience: '',
    location: '',
    description: '',
  });
  const [loading, setLoading] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    const user = auth.currentUser;
    if (user) {
      setCurrentUser(user);
    } else {
      Alert.alert('Error', 'Please login first');
      navigation.navigate('Login');
    }
  }, []);

  const handleComplete = async () => {
    // Validation
    if (!profileData.businessName || !profileData.experience || !profileData.location || !profileData.description) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    if (!currentUser) {
      Alert.alert('Error', 'Please login first');
      navigation.navigate('Login');
      return;
    }

    setLoading(true);
    const result = await updateUserProfile(currentUser.uid, {
      businessName: profileData.businessName,
      serviceCategory: profileData.serviceCategory,
      experience: profileData.experience,
      location: profileData.location,
      description: profileData.description,
      profileComplete: true,
    });
    setLoading(false);

    if (result.success) {
      Alert.alert('Success', 'Profile completed successfully!');
      navigation.replace('Dashboard');
    } else {
      Alert.alert('Error', result.error);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#2563EB" />
      
      {/* Header */}
      <LinearGradient
        colors={['#2563EB', '#3B82F6', '#60A5FA']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <View style={styles.logoCircle}>
            <Text style={styles.logoText}>⚙️</Text>
          </View>
          <Text style={styles.title}>Complete Your Profile</Text>
          <Text style={styles.subtitle}>Tell us about your services</Text>
        </View>
      </LinearGradient>

      {/* Form Section */}
      <View style={styles.formSection}>
        <ScrollView 
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.formContainer}>
            <View style={styles.progressBar}>
              <View style={styles.progressFill} />
            </View>
            
            <Text style={styles.stepText}>Step 1 of 1 - Service Details</Text>

            {/* Business Name */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Business Name</Text>
              <View style={styles.inputWrapper}>
                <View style={styles.inputIconContainer}>
                  <Text style={styles.inputIcon}>🏢</Text>
                </View>
                <TextInput
                  style={styles.input}
                  placeholder="Your Business Name"
                  placeholderTextColor="#94A3B8"
                  value={profileData.businessName}
                  onChangeText={(text) => setProfileData({...profileData, businessName: text})}
                />
              </View>
            </View>

            {/* Service Category */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Service Category</Text>
              <View style={styles.pickerWrapper}>
                <View style={styles.inputIconContainer}>
                  <Text style={styles.inputIcon}>🔧</Text>
                </View>
                <Picker
                  selectedValue={profileData.serviceCategory}
                  onValueChange={(value) => setProfileData({...profileData, serviceCategory: value})}
                  style={styles.picker}
                >
                  <Picker.Item label="Plumbing Services" value="plumbing" />
                  <Picker.Item label="Electrical Services" value="electrical" />
                  <Picker.Item label="Cleaning Services" value="cleaning" />
                  <Picker.Item label="Carpentry" value="carpentry" />
                  <Picker.Item label="Painting" value="painting" />
                  <Picker.Item label="HVAC" value="hvac" />
                  <Picker.Item label="Landscaping" value="landscaping" />
                  <Picker.Item label="Moving Services" value="moving" />
                  <Picker.Item label="Pest Control" value="pest_control" />
                  <Picker.Item label="Other" value="other" />
                </Picker>
              </View>
            </View>

            {/* Experience */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Years of Experience</Text>
              <View style={styles.inputWrapper}>
                <View style={styles.inputIconContainer}>
                  <Text style={styles.inputIcon}>⭐</Text>
                </View>
                <TextInput
                  style={styles.input}
                  placeholder="e.g., 5 years"
                  placeholderTextColor="#94A3B8"
                  value={profileData.experience}
                  onChangeText={(text) => setProfileData({...profileData, experience: text})}
                  keyboardType="numeric"
                />
              </View>
            </View>

            {/* Location */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Service Location</Text>
              <View style={styles.inputWrapper}>
                <View style={styles.inputIconContainer}>
                  <Text style={styles.inputIcon}>📍</Text>
                </View>
                <TextInput
                  style={styles.input}
                  placeholder="City, State"
                  placeholderTextColor="#94A3B8"
                  value={profileData.location}
                  onChangeText={(text) => setProfileData({...profileData, location: text})}
                />
              </View>
            </View>

            {/* Description */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>About Your Services</Text>
              <View style={[styles.inputWrapper, styles.textAreaWrapper]}>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Brief description of your services..."
                  placeholderTextColor="#94A3B8"
                  value={profileData.description}
                  onChangeText={(text) => setProfileData({...profileData, description: text})}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                />
              </View>
            </View>

            {/* Complete Button */}
            <TouchableOpacity
              style={styles.completeButton}
              onPress={handleComplete}
              activeOpacity={0.8}
              disabled={loading}
            >
              <LinearGradient
                colors={['#2563EB', '#3B82F6']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.completeButtonGradient}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <>
                    <Text style={styles.completeButtonText}>Complete Setup</Text>
                    <Text style={styles.completeButtonArrow}>→</Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>

            {/* Info Card */}
            <View style={styles.infoCard}>
              <Text style={styles.infoIcon}>💡</Text>
              <Text style={styles.infoText}>
                You can update your profile information anytime from the settings.
              </Text>
            </View>
          </View>
        </ScrollView>
      </View>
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
    paddingBottom: 35,
    paddingHorizontal: 25,
  },
  headerContent: {
    alignItems: 'center',
  },
  logoCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
    borderWidth: 3,
    borderColor: 'rgba(255, 255, 255, 0.4)',
  },
  logoText: {
    fontSize: 42,
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  formSection: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    marginTop: -25,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -3 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
      },
      android: {
        elevation: 10,
      },
    }),
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  formContainer: {
    padding: 25,
  },
  progressBar: {
    height: 6,
    backgroundColor: '#E2E8F0',
    borderRadius: 3,
    marginBottom: 20,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    width: '100%',
    backgroundColor: '#2563EB',
  },
  stepText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
    marginBottom: 20,
  },
  inputGroup: {
    marginBottom: 18,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 8,
    marginLeft: 2,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    height: 54,
  },
  textAreaWrapper: {
    height: 120,
    alignItems: 'flex-start',
    paddingTop: 15,
    paddingBottom: 15,
  },
  inputIconContainer: {
    width: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  inputIcon: {
    fontSize: 20,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: '#1E293B',
    paddingVertical: 0,
    paddingRight: 16,
  },
  textArea: {
    paddingTop: 0,
    height: 90,
    textAlignVertical: 'top',
  },
  pickerWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    height: 54,
  },
  picker: {
    flex: 1,
    color: '#1E293B',
    marginLeft: -8,
  },
  completeButton: {
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: 10,
    marginBottom: 20,
    ...Platform.select({
      ios: {
        shadowColor: 'rgba(37, 99, 235, 1)',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  completeButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 24,
  },
  completeButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
    marginRight: 8,
    letterSpacing: 0.5,
  },
  completeButtonArrow: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: 'bold',
  },
  infoCard: {
    flexDirection: 'row',
    backgroundColor: '#EFF6FF',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    marginBottom: 20,
  },
  infoIcon: {
    fontSize: 20,
    marginRight: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: '#1E40AF',
    lineHeight: 19,
  },
});

export default ProfileSetupScreen;
