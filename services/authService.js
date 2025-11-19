import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  GoogleAuthProvider,
  signInWithCredential
} from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../config/firebaseConfig';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { handleFirebaseError, getSuccessMessage } from '../utils/errorHandler';
import { logError, logAuthEvent, setUserContext, clearUserContext } from './errorMonitoring';

WebBrowser.maybeCompleteAuthSession();

// Sign up with email and password
export const signUpWithEmail = async (email, password, userData) => {
  try {
    console.log('🔐 Starting signup process...');
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    console.log('✅ User created in Firebase Auth:', user.uid);

    // Generate Service Provider ID with "SP" prefix
    const serviceProviderId = `SP${user.uid.substring(0, 10).toUpperCase()}`;
    console.log('🆔 Generated Service Provider ID:', serviceProviderId);

    // Create user document in serviceProviders collection
    console.log('💾 Creating Firestore document in serviceProviders table...');
    await setDoc(doc(db, 'serviceProviders', user.uid), {
      uid: user.uid,
      serviceProviderId: serviceProviderId,
      email: user.email,
      fullName: userData.fullName || '',
      phone: userData.phone || '',
      gender: userData.gender || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      authProvider: 'email',
      profileComplete: false,
      isActive: true,
      isVerified: false,
      verificationStatus: 'pending',
      aadhaarCardFrontURL: null,
      aadhaarCardBackURL: null,
      totalEarnings: 0,
      completedServiceCount: 0,
      cancellationCount: 0,
    });
    console.log('✅ Firestore document created successfully in serviceProviders table');
    console.log('✅ Service Provider ID:', serviceProviderId);

    // Log successful signup
    logAuthEvent('signup_success', { 
      userId: user.uid, 
      email: user.email,
      serviceProviderId 
    });

    return { 
      success: true, 
      user,
      serviceProviderId: serviceProviderId,
      message: getSuccessMessage('signup')
    };
  } catch (error) {
    console.error('❌ Sign up error:', error);
    
    // Log signup error
    logError(error, { 
      context: 'signUpWithEmail', 
      email: email,
      errorCode: error.code 
    });
    logAuthEvent('signup_failed', { 
      email, 
      errorCode: error.code,
      errorMessage: error.message 
    });

    const errorMessage = handleFirebaseError(error, 'signup');
    return { 
      success: false, 
      error: errorMessage,
      errorCode: error.code
    };
  }
};

// Sign in with email and password
export const signInWithEmail = async (email, password) => {
  try {
    console.log('🔐 Attempting login...');
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    console.log('✅ Login successful:', userCredential.user.uid);
    
    // Set user context for error tracking
    setUserContext(userCredential.user.uid, { email: userCredential.user.email });
    
    // Log successful login
    logAuthEvent('login_success', { 
      userId: userCredential.user.uid,
      email: userCredential.user.email 
    });

    return { 
      success: true, 
      user: userCredential.user,
      message: getSuccessMessage('login')
    };
  } catch (error) {
    console.error('❌ Sign in error:', error);
    
    // Log login error
    logError(error, { 
      context: 'signInWithEmail', 
      email,
      errorCode: error.code 
    });
    logAuthEvent('login_failed', { 
      email,
      errorCode: error.code,
      errorMessage: error.message 
    });

    const errorMessage = handleFirebaseError(error, 'login');
    return { 
      success: false, 
      error: errorMessage,
      errorCode: error.code
    };
  }
};

// Sign out
export const signOutUser = async () => {
  try {
    const userId = auth.currentUser?.uid;
    
    await signOut(auth);
    
    // Clear user context from error monitoring
    clearUserContext();
    
    // Log successful logout
    logAuthEvent('logout_success', { userId });

    return { success: true };
  } catch (error) {
    console.error('Sign out error:', error);
    
    // Log logout error
    logError(error, { context: 'signOutUser' });
    
    return { success: false, error: error.message };
  }
};

// Reset password
export const resetPassword = async (email) => {
  try {
    console.log('📧 Sending password reset email to:', email);
    await sendPasswordResetEmail(auth, email);
    console.log('✅ Password reset email sent');
    return { 
      success: true,
      message: getSuccessMessage('password-reset')
    };
  } catch (error) {
    console.error('❌ Password reset error:', error);
    const errorMessage = handleFirebaseError(error, 'password-reset');
    return { 
      success: false, 
      error: errorMessage,
      errorCode: error.code
    };
  }
};

// Google Sign In configuration
const useGoogleAuth = () => {
  const [request, response, promptAsync] = Google.useAuthRequest({
    androidClientId: '986933971064-e74q3vchi1n0kgs41bc6pgp6svdfom2q.apps.googleusercontent.com',
    iosClientId: '986933971064-kreb7jo3q3f2l5gsj4ckcak3b4fv4976.apps.googleusercontent.com',
    webClientId: '986933971064-kreb7jo3q3f2l5gsj4ckcak3b4fv4976.apps.googleusercontent.com',
  });

  return { request, response, promptAsync };
};

// Sign in with Google
export const signInWithGoogle = async (idToken) => {
  try {
    console.log('🔐 Starting Google sign-in...');
    const credential = GoogleAuthProvider.credential(idToken);
    const userCredential = await signInWithCredential(auth, credential);
    const user = userCredential.user;
    console.log('✅ Google sign-in successful:', user.uid);

    // Check if user document exists in serviceProviders table
    console.log('🔍 Checking if user profile exists in serviceProviders...');
    const userDoc = await getDoc(doc(db, 'serviceProviders', user.uid));
    
    if (!userDoc.exists()) {
      // Generate Service Provider ID with "SP" prefix
      const serviceProviderId = `SP${user.uid.substring(0, 10).toUpperCase()}`;
      console.log('🆔 Generated Service Provider ID for Google user:', serviceProviderId);

      // Create new user document in serviceProviders
      console.log('💾 Creating new user profile in serviceProviders table...');
      await setDoc(doc(db, 'serviceProviders', user.uid), {
        uid: user.uid,
        serviceProviderId: serviceProviderId,
        email: user.email,
        fullName: user.displayName || '',
        phone: user.phoneNumber || '',
        photoURL: user.photoURL || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        authProvider: 'google',
        profileComplete: false,
        isActive: true,
        isVerified: true, // Google accounts are pre-verified
        verificationStatus: 'verified',
        aadhaarCardFrontURL: null,
        aadhaarCardBackURL: null,
        totalEarnings: 0,
        completedServiceCount: 0,
        cancellationCount: 0,
      });
      console.log('✅ Google user profile created with SP ID:', serviceProviderId);
      console.log('✅ User profile created in serviceProviders table');
    } else {
      // Update last login time
      console.log('📝 Updating existing user profile...');
      await setDoc(doc(db, 'serviceProviders', user.uid), {
        updatedAt: serverTimestamp(),
        lastLoginAt: serverTimestamp()
      }, { merge: true });
      console.log('✅ User profile updated');
    }

    return { 
      success: true, 
      user,
      message: getSuccessMessage('login-google')
    };
  } catch (error) {
    console.error('❌ Google sign in error:', error);
    const errorMessage = handleFirebaseError(error, 'google-signin');
    return { 
      success: false, 
      error: errorMessage,
      errorCode: error.code
    };
  }
};

// Get user data from Firestore
export const getUserData = async (uid) => {
  try {
    console.log('📥 Fetching user data for UID:', uid);
    const userDoc = await getDoc(doc(db, 'serviceProviders', uid));
    if (userDoc.exists()) {
      console.log('✅ User data found:', userDoc.data());
      return { success: true, data: { uid, ...userDoc.data() } };
    } else {
      console.log('❌ User document not found');
      return { success: false, error: 'User not found' };
    }
  } catch (error) {
    console.error('❌ Get user data error:', error);
    return { success: false, error: error.message };
  }
};

// Update user profile
export const updateUserProfile = async (uid, profileData) => {
  try {
    console.log('💾 Updating profile for UID:', uid);
    await setDoc(doc(db, 'serviceProviders', uid), {
      ...profileData,
      updatedAt: serverTimestamp()
    }, { merge: true });

    console.log('✅ Profile updated successfully');
    return { success: true };
  } catch (error) {
    console.error('❌ Update profile error:', error);
    return { success: false, error: error.message };
  }
};
