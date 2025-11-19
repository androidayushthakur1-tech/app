// About RapsApp Screen
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Platform,
  ActivityIndicator,
  Linking,
  Image,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

const AboutRapsAppScreen = ({ navigation }) => {
  const [loading, setLoading] = useState(false);

  const WEBSITE_URL = 'https://www.rapsapp.in';
  const APP_VERSION = '1.0.0';

  const openWebsite = () => {
    Linking.openURL(WEBSITE_URL).catch((err) => {
      console.error('Error opening website:', err);
    });
  };

  const socialLinks = [
    {
      name: 'Facebook',
      icon: 'logo-facebook',
      color: '#1877F2',
      url: 'https://facebook.com/rapsapp',
    },
    {
      name: 'Instagram',
      icon: 'logo-instagram',
      color: '#E4405F',
      url: 'https://instagram.com/rapsapp',
    },
    {
      name: 'Twitter',
      icon: 'logo-twitter',
      color: '#1DA1F2',
      url: 'https://twitter.com/rapsapp',
    },
    {
      name: 'LinkedIn',
      icon: 'logo-linkedin',
      color: '#0A66C2',
      url: 'https://linkedin.com/company/rapsapp',
    },
  ];

  const openSocialLink = (url) => {
    Linking.openURL(url).catch((err) => {
      console.error('Error opening link:', err);
    });
  };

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
        <Text style={styles.headerTitle}>About RapsApp</Text>
        <View style={{ width: 40 }} />
      </LinearGradient>

      <ScrollView 
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
      >
        {/* Logo Section */}
        <View style={styles.logoSection}>
          <View style={styles.logoContainer}>
            <LinearGradient
              colors={['#667eea', '#764ba2']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.logoGradient}
            >
              <Ionicons name="construct" size={48} color="#FFFFFF" />
            </LinearGradient>
          </View>
          <Text style={styles.appName}>RapsApp Partner</Text>
          <Text style={styles.appVersion}>Version {APP_VERSION}</Text>
        </View>

        {/* About Content */}
        <View style={styles.aboutSection}>
          <Text style={styles.sectionTitle}>Our Mission</Text>
          <Text style={styles.paragraph}>
            RapsApp connects skilled service providers with customers who need quality home services. 
            We're building India's most trusted platform for household services, repairs, and maintenance.
          </Text>

          <Text style={styles.sectionTitle}>What We Offer</Text>
          <View style={styles.featureCard}>
            <Ionicons name="checkmark-circle" size={24} color="#10B981" />
            <View style={styles.featureContent}>
              <Text style={styles.featureTitle}>Verified Service Providers</Text>
              <Text style={styles.featureText}>
                All providers undergo thorough verification including Aadhaar authentication
              </Text>
            </View>
          </View>

          <View style={styles.featureCard}>
            <Ionicons name="checkmark-circle" size={24} color="#10B981" />
            <View style={styles.featureContent}>
              <Text style={styles.featureTitle}>Fair Pricing</Text>
              <Text style={styles.featureText}>
                Transparent pricing with 80% earnings for service providers
              </Text>
            </View>
          </View>

          <View style={styles.featureCard}>
            <Ionicons name="checkmark-circle" size={24} color="#10B981" />
            <View style={styles.featureContent}>
              <Text style={styles.featureTitle}>Quick Payments</Text>
              <Text style={styles.featureText}>
                Fast and secure payment processing with 24-hour withdrawal
              </Text>
            </View>
          </View>

          <View style={styles.featureCard}>
            <Ionicons name="checkmark-circle" size={24} color="#10B981" />
            <View style={styles.featureContent}>
              <Text style={styles.featureTitle}>24/7 Support</Text>
              <Text style={styles.featureText}>
                Dedicated support team always ready to help you
              </Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>Why Choose RapsApp?</Text>
          <Text style={styles.paragraph}>
            • Growing customer base across multiple cities{'\n'}
            • Easy-to-use partner app with real-time updates{'\n'}
            • Flexible working hours - be your own boss{'\n'}
            • Regular training and skill development{'\n'}
            • Insurance coverage for registered partners{'\n'}
            • Performance-based incentives and bonuses
          </Text>

          <Text style={styles.sectionTitle}>Our Services</Text>
          <Text style={styles.paragraph}>
            We offer a wide range of home services including:{'\n'}
            • Plumbing & Electrical{'\n'}
            • Carpentry & Painting{'\n'}
            • Appliance Repair{'\n'}
            • Cleaning Services{'\n'}
            • AC & Refrigerator Service{'\n'}
            • And many more...
          </Text>
        </View>

        {/* Website Link */}
        <TouchableOpacity style={styles.websiteCard} onPress={openWebsite}>
          <View style={styles.websiteIcon}>
            <Ionicons name="globe" size={28} color="#667eea" />
          </View>
          <View style={styles.websiteInfo}>
            <Text style={styles.websiteTitle}>Visit Our Website</Text>
            <Text style={styles.websiteUrl}>{WEBSITE_URL}</Text>
          </View>
          <Ionicons name="arrow-forward" size={24} color="#667eea" />
        </TouchableOpacity>

        {/* Social Media */}
        <View style={styles.socialSection}>
          <Text style={styles.sectionTitle}>Follow Us</Text>
          <View style={styles.socialLinks}>
            {socialLinks.map((social) => (
              <TouchableOpacity
                key={social.name}
                style={[styles.socialButton, { backgroundColor: social.color }]}
                onPress={() => openSocialLink(social.url)}
              >
                <Ionicons name={social.icon} size={24} color="#FFFFFF" />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Contact Info */}
        <View style={styles.contactSection}>
          <Text style={styles.sectionTitle}>Contact Us</Text>
          <View style={styles.contactItem}>
            <Ionicons name="mail" size={20} color="#667eea" />
            <Text style={styles.contactText}>support@rapsapp.in</Text>
          </View>
          <View style={styles.contactItem}>
            <Ionicons name="call" size={20} color="#667eea" />
            <Text style={styles.contactText}>+91 1800-XXX-XXXX</Text>
          </View>
          <View style={styles.contactItem}>
            <Ionicons name="location" size={20} color="#667eea" />
            <Text style={styles.contactText}>Bengaluru, Karnataka, India</Text>
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Made with ❤️ in India
          </Text>
          <Text style={styles.footerCopyright}>
            © 2025 RapsApp. All rights reserved.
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
  logoSection: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logoContainer: {
    marginBottom: 16,
  },
  logoGradient: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  appName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 4,
  },
  appVersion: {
    fontSize: 14,
    color: '#64748B',
  },
  aboutSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 20,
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
  featureCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  featureContent: {
    flex: 1,
    marginLeft: 12,
  },
  featureTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 4,
  },
  featureText: {
    fontSize: 14,
    color: '#64748B',
    lineHeight: 20,
  },
  websiteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
    borderWidth: 2,
    borderColor: '#C7D2FE',
  },
  websiteIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  websiteInfo: {
    flex: 1,
  },
  websiteTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 4,
  },
  websiteUrl: {
    fontSize: 14,
    color: '#667eea',
  },
  socialSection: {
    marginBottom: 24,
  },
  socialLinks: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 8,
  },
  socialButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  contactSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    gap: 12,
  },
  contactText: {
    fontSize: 15,
    color: '#475569',
  },
  footer: {
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  footerText: {
    fontSize: 16,
    color: '#475569',
    marginBottom: 8,
  },
  footerCopyright: {
    fontSize: 13,
    color: '#94A3B8',
  },
});

export default AboutRapsAppScreen;
