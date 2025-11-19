# Production Deployment Guide

## 🚀 Production Readiness Checklist

This guide covers deploying the complete production-ready features including security rules, error monitoring, and API rate limiting.

---

## 1️⃣ Firebase Security Rules Deployment

### Overview
Comprehensive Firestore security rules have been created with:
- **Owner-based access control** for all collections
- **Cloud Function-only writes** for sensitive data (wallet, payments, notifications)
- **Immutable feedbacks** to prevent manipulation
- **Field-level validation** for data integrity
- **Rate limiting collection** for API abuse tracking
- **Default deny-all** for unspecified paths

### Deployment Steps

#### Step 1: Review Rules
File location: `firestore.rules`

Key security features:
```javascript
// Helper Functions
- isAuthenticated() - Check user login status
- isOwner(userId) - Verify document ownership
- isValidProviderData() - Validate required fields

// Protected Collections
- serviceProviders - Owner read/write only
- orders - Authenticated read, owner/provider update
- activationPayments - Cloud Function updates only
- walletTransactions - Cloud Function writes only
- customerFeedbacks - Immutable after creation
- platformFeedbacks - Immutable after creation
- payments - Cloud Function updates only
- rateLimits - Cloud Function writes only
```

#### Step 2: Test Rules Locally (Optional)
```bash
# Install Firebase CLI if not already installed
npm install -g firebase-tools

# Login to Firebase
firebase login

# Initialize Firestore emulator (if testing locally)
firebase init emulators
firebase emulators:start
```

#### Step 3: Deploy to Production
```bash
# Navigate to project root
cd /home/ayush-thakur/Pictures/app/rapsapp-partner

# Deploy Firestore rules
firebase deploy --only firestore:rules

# Expected output:
# ✔ Deploy complete!
# Deployed Firestore rules to firestore
```

#### Step 4: Verify Deployment
1. Go to Firebase Console: https://console.firebase.google.com
2. Navigate to **Firestore Database** → **Rules**
3. Verify rules are showing the new comprehensive version
4. Check **"Last deployed"** timestamp

#### Step 5: Test Security Rules
Test these scenarios:
- ✅ Provider can read their own data
- ❌ Provider cannot read other provider's data
- ❌ Provider cannot modify wallet balance
- ❌ Provider cannot delete feedbacks
- ✅ Provider can create orders
- ❌ Unauthenticated users cannot read/write

---

## 2️⃣ Error Monitoring Setup

### Overview
Dual error tracking system implemented:
- **Firebase Crashlytics** - Crash reports and performance
- **Sentry** - Detailed error tracking with context

### Service Location
File: `services/errorMonitoring.js`

### Features Implemented
- ✅ Automatic error capture and logging
- ✅ User context tracking (associate errors with users)
- ✅ Payment event tracking
- ✅ Order lifecycle tracking
- ✅ Authentication event tracking
- ✅ Development mode filtering (no errors sent in dev)
- ✅ Platform-aware handling (iOS/Android)

### Firebase Crashlytics Setup

#### Step 1: Enable Crashlytics
1. Go to Firebase Console
2. Navigate to **Build** → **Crashlytics**
3. Click **"Enable Crashlytics"**
4. Follow the SDK setup instructions

#### Step 2: Install Dependencies
```bash
# Install Firebase Crashlytics
npx expo install expo-firebase-analytics

# Alternative: Using React Native Firebase
npm install @react-native-firebase/crashlytics
```

#### Step 3: Configure App
Already integrated in `App.js`:
```javascript
import { initializeErrorMonitoring } from './services/errorMonitoring';

useEffect(() => {
  initializeErrorMonitoring(); // Starts Crashlytics
}, []);
```

#### Step 4: Verify Crashlytics
```javascript
// Test crash (development only)
import { testCrash } from './services/errorMonitoring';
testCrash(); // This will force a crash for testing
```

### Sentry Setup

#### Step 1: Create Sentry Account
1. Go to https://sentry.io
2. Sign up for free account
3. Create new project:
   - Platform: **React Native**
   - Project name: **RapsApp Partner**

#### Step 2: Get DSN
1. After project creation, copy the **DSN** (Data Source Name)
2. Format: `https://[key]@[org].ingest.sentry.io/[project]`

#### Step 3: Install Sentry SDK
```bash
# Install Sentry React Native
npm install --save @sentry/react-native

# Run Sentry wizard for automatic setup
npx @sentry/wizard -i reactNative -p ios android
```

#### Step 4: Configure DSN
Update `services/errorMonitoring.js`:
```javascript
// Replace this line:
const SENTRY_DSN = 'YOUR_SENTRY_DSN_HERE';

// With your actual DSN:
const SENTRY_DSN = 'https://your-key@your-org.ingest.sentry.io/your-project';
```

#### Step 5: Enable Sentry
Update `services/errorMonitoring.js`:
```javascript
// Change this:
const ENABLE_SENTRY = false;

// To this:
const ENABLE_SENTRY = true;
```

#### Step 6: Test Sentry Integration
```javascript
// In any screen, trigger test error:
import { logError } from '../services/errorMonitoring';

try {
  throw new Error('Test Sentry Integration');
} catch (error) {
  logError(error, { context: 'Testing', screen: 'HomeScreen' });
}
```

#### Step 7: Verify Sentry Dashboard
1. Go to Sentry dashboard
2. Navigate to **Issues**
3. Verify test error appears
4. Check error context includes user info, device info

---

## 3️⃣ API Rate Limiting

### Overview
Token bucket rate limiting implemented to prevent abuse of:
- **Payment APIs** (5 attempts/hour)
- **Activation payments** (3 attempts/30min)
- **Feedback submissions** (10 attempts/hour)
- **Order actions** (20 attempts/hour)

### Service Location
File: `services/rateLimiting.js`

### Already Integrated In:
✅ `phonePeService.js` - Payment initiation rate limited

### Rate Limit Configuration

Current limits in `services/rateLimiting.js`:
```javascript
const RATE_LIMITS = {
  payment: {
    maxAttempts: 5,           // Max 5 payment attempts
    windowMinutes: 60,        // Per 60 minutes
    blockDurationMinutes: 120, // Block for 2 hours if exceeded
  },
  activation: {
    maxAttempts: 3,           // Max 3 activation attempts
    windowMinutes: 30,        // Per 30 minutes
    blockDurationMinutes: 60, // Block for 1 hour
  },
  feedback: {
    maxAttempts: 10,
    windowMinutes: 60,
    blockDurationMinutes: 30,
  },
  orderAction: {
    maxAttempts: 20,          // Accept/cancel/complete
    windowMinutes: 60,
    blockDurationMinutes: 30,
  },
};
```

### Customizing Rate Limits

To adjust limits, edit `services/rateLimiting.js`:
```javascript
// Example: Increase payment limit to 10 attempts/hour
payment: {
  maxAttempts: 10,  // Changed from 5
  windowMinutes: 60,
  blockDurationMinutes: 120,
}
```

### Testing Rate Limiting

#### Test Payment Rate Limit:
```javascript
// Try initiating payment 6 times rapidly
import { initiatePhonePePayment } from './services/phonePeService';

// After 5th attempt, you'll get:
{
  success: false,
  error: 'Rate limit exceeded. Blocked until [time]',
  rateLimited: true
}
```

#### Check User's Rate Limit Status:
```javascript
import { getRateLimitStatus } from './services/rateLimiting';

const status = await getRateLimitStatus(userId);
console.log(status);
// Output:
// {
//   payment: {
//     attempts: 5,
//     maxAttempts: 5,
//     blocked: true,
//     blockedUntil: Date
//   }
// }
```

#### Admin: Reset Rate Limit (if needed):
```javascript
import { resetRateLimit } from './services/rateLimiting';

// Reset specific action
await resetRateLimit(userId, 'payment');

// Reset all actions for user
await resetRateLimit(userId);
```

### Firestore Rate Limits Collection

Rate limit data stored in: `rateLimits/{userId}`

Structure:
```javascript
{
  payment: {
    count: 5,
    windowStart: Timestamp,
    blockedUntil: Timestamp,
    lastAttempt: Timestamp,
    lastSuccess: Timestamp
  },
  activation: { ... },
  updatedAt: Timestamp
}
```

### Cloud Function for Rate Limit Cleanup

Create Cloud Function to clean old rate limit data:

File: `functions/cleanupRateLimits.js`
```javascript
const functions = require('firebase-functions');
const admin = require('firebase-admin');

exports.cleanupRateLimits = functions.pubsub
  .schedule('every 24 hours')
  .onRun(async (context) => {
    const db = admin.firestore();
    const now = new Date();
    const threeDaysAgo = new Date(now - 3 * 24 * 60 * 60 * 1000);
    
    const snapshot = await db.collection('rateLimits')
      .where('updatedAt', '<', threeDaysAgo)
      .get();
    
    const batch = db.batch();
    snapshot.docs.forEach(doc => batch.delete(doc.ref));
    
    await batch.commit();
    console.log(`Cleaned up ${snapshot.size} old rate limit records`);
  });
```

Deploy:
```bash
firebase deploy --only functions:cleanupRateLimits
```

---

## 4️⃣ Customer Rating Display

### Overview
Provider can now see customer ratings in order cards based on past feedback.

### Features
- ✅ Star icon with average rating (1.0 - 5.0)
- ✅ Total feedback count in parentheses
- ✅ Only shows if customer has been rated before
- ✅ Loads asynchronously per order card

### Service Location
File: `services/feedbackService.js`

### Display Location
File: `screens/DashboardScreen.js` - RequestCard component

### How It Works
```javascript
// Fetches customer rating from customerFeedbacks collection
const rating = await getCustomerAverageRating(customerId);
// Returns: { averageRating: 4.5, totalRatings: 12 }
```

Display format:
```
John Doe ⭐ 4.5 (12)
```

### Testing Customer Ratings

#### Create Test Feedbacks:
```javascript
// In Firestore console, add documents to 'customerFeedbacks':
{
  customerId: "customer123",
  providerId: "provider456",
  orderId: "order789",
  rating: 5,
  feedback: "Great customer!",
  cooperationLevel: "excellent",
  createdAt: [current timestamp]
}
```

Add 2-3 feedbacks for same customer with different ratings to see average.

---

## 5️⃣ Production Environment Variables

### Create Environment Config

File: `config/environment.js`
```javascript
const ENV = {
  development: {
    sentryEnabled: false,
    crashlyticsEnabled: false,
    apiBaseUrl: 'http://localhost:5001',
  },
  production: {
    sentryEnabled: true,
    crashlyticsEnabled: true,
    apiBaseUrl: 'https://us-central1-rapsappweb-4f4b6.cloudfunctions.net',
  },
};

const getEnvVars = () => {
  if (__DEV__) return ENV.development;
  return ENV.production;
};

export default getEnvVars;
```

---

## 6️⃣ Pre-Launch Testing Checklist

### Security Testing
- [ ] Verify unauthenticated users cannot read orders
- [ ] Test provider cannot modify other provider's data
- [ ] Confirm wallet balance cannot be directly modified
- [ ] Test rate limiting with rapid payment attempts
- [ ] Verify feedbacks are immutable after creation

### Error Monitoring Testing
- [ ] Force crash and verify Crashlytics captures it
- [ ] Trigger error and verify Sentry logs it
- [ ] Confirm user context appears in error reports
- [ ] Test payment event tracking
- [ ] Verify errors in production don't leak sensitive data

### Rate Limiting Testing
- [ ] Test payment rate limit (5 attempts)
- [ ] Verify user gets blocked after exceeding limit
- [ ] Check block duration works correctly
- [ ] Test rate limit reset functionality
- [ ] Verify Cloud Function cleanup works

### Customer Rating Testing
- [ ] Create test feedbacks for customers
- [ ] Verify average rating calculation
- [ ] Test rating display in order cards
- [ ] Confirm rating badge only shows when data exists
- [ ] Test with customer who has no ratings

---

## 7️⃣ Monitoring and Maintenance

### Daily Monitoring
1. **Sentry Dashboard**: Check for new errors
2. **Firebase Console**: Monitor Crashlytics reports
3. **Firestore**: Check rate limit collection size
4. **Cloud Functions**: Monitor payment callback logs

### Weekly Tasks
1. Review error trends in Sentry
2. Check rate limit blocks (are limits too strict?)
3. Verify security rules are working as expected
4. Review customer ratings accuracy

### Monthly Tasks
1. Analyze crash-free rate in Crashlytics
2. Review and adjust rate limits if needed
3. Update Firestore rules if new features added
4. Clean up old rate limit data

---

## 8️⃣ Rollback Procedures

### If Rules Break Something
```bash
# Revert to previous rules version
firebase deploy --only firestore:rules

# Or restore from Firebase Console:
# Firestore → Rules → Version History → Restore
```

### If Sentry Causes Issues
```javascript
// Disable Sentry in services/errorMonitoring.js:
const ENABLE_SENTRY = false;
```

### If Rate Limiting Too Strict
```javascript
// Temporarily increase limits in services/rateLimiting.js:
payment: { maxAttempts: 999 }

// Or reset all users:
// Run Cloud Function to clear rateLimits collection
```

---

## 9️⃣ Support Resources

### Firebase
- Console: https://console.firebase.google.com
- Documentation: https://firebase.google.com/docs

### Sentry
- Dashboard: https://sentry.io/organizations/[your-org]/issues/
- Documentation: https://docs.sentry.io/platforms/react-native/

### Rate Limiting
- Firestore Collection: `rateLimits`
- Service: `services/rateLimiting.js`
- Integration: `services/phonePeService.js`

---

## 🎉 Deployment Complete!

Your app now has:
✅ **Enterprise-grade security** with comprehensive Firestore rules  
✅ **Production error tracking** with Sentry + Crashlytics  
✅ **API abuse prevention** with token bucket rate limiting  
✅ **Enhanced UX** with customer ratings displayed  

---

## Next Steps
1. ✅ Deploy Firestore rules
2. ✅ Setup Sentry account and configure DSN
3. ✅ Test error monitoring in staging
4. ✅ Verify rate limiting works
5. ✅ Monitor production metrics
6. 🚀 Launch to production!
