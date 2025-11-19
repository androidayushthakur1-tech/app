# Firebase Cloud Functions - Push Notifications Setup

## 🚀 Quick Setup

### 1. **Install Firebase CLI**
```bash
npm install -g firebase-tools
```

### 2. **Login to Firebase**
```bash
firebase login
```

### 3. **Initialize Firebase (if not already done)**
```bash
firebase init functions
```

Select:
- Use existing project: Select your RapsApp project
- Language: JavaScript
- ESLint: No (optional)
- Install dependencies: Yes

### 4. **Install Dependencies**
```bash
cd functions
npm install
```

### 5. **Deploy Cloud Functions**
```bash
firebase deploy --only functions
```

---

## 📱 Push Notifications Triggers

### **Automatic Triggers:**

| Event | Function | Notification |
|-------|----------|--------------|
| New order created | `notifyNewServiceRequest` | 🔔 "Customer requested AC Installation" |
| Order accepted | `notifyOrderAccepted` | ✅ "You accepted service for Customer" |
| Payment received | `notifyPaymentReceived` | 💰 "You earned ₹500 for service" |
| Service completed | `notifyServiceCompleted` | 🎉 "Service completed successfully" |

### **Manual Trigger (Custom):**

Call from your admin panel:
```javascript
const functions = firebase.functions();

await functions.httpsCallable('sendCustomNotification')({
  providerId: 'PROVIDER_UID',
  title: '🎁 Special Offer!',
  body: 'Complete 5 more services to unlock bonus',
  screen: 'Home',
  customData: {
    offerType: 'bonus',
    targetCount: 5
  }
});
```

---

## 🔧 Testing Locally

### **Start Emulator:**
```bash
cd functions
npm run serve
```

### **Test with Postman/cURL:**
```bash
curl -X POST http://localhost:5001/YOUR_PROJECT_ID/us-central1/sendCustomNotification \
  -H "Content-Type: application/json" \
  -d '{
    "data": {
      "providerId": "PROVIDER_UID",
      "title": "Test Notification",
      "body": "This is a test",
      "screen": "Home"
    }
  }'
```

---

## 📊 Monitor Functions

### **View Logs:**
```bash
firebase functions:log
```

### **View in Firebase Console:**
1. Go to: https://console.firebase.google.com
2. Select your project
3. Click "Functions" in sidebar
4. View execution logs

---

## 🔐 Security Notes

1. **Push tokens are stored securely** in Firestore
2. **Functions run with admin privileges** - no client-side auth needed
3. **Invalid tokens are automatically filtered** by Expo SDK
4. **Failed notifications are logged** but don't stop execution

---

## 🎯 How It Works

```
1. Order created → Firestore trigger
2. Cloud Function runs → Finds matching providers
3. Gets provider's push token → From Firestore
4. Sends via Expo Push API → Notification appears on phone
5. User taps notification → App opens to correct screen
```

---

## 💡 Customization

### **Change notification sound:**
```javascript
await expo.sendPushNotificationsAsync([{
  to: pushToken,
  sound: 'custom_sound.wav', // Add to app assets
  title: 'Title',
  body: 'Message',
}]);
```

### **Add badge count:**
```javascript
await expo.sendPushNotificationsAsync([{
  to: pushToken,
  badge: 5, // Shows "5" on app icon
  title: 'Title',
  body: 'Message',
}]);
```

### **Schedule delayed notification:**
```javascript
await expo.sendPushNotificationsAsync([{
  to: pushToken,
  title: 'Reminder',
  body: 'Service starts in 1 hour',
  data: { screen: 'Dashboard' },
}], {
  // Delay by 1 hour
  delaySeconds: 3600
});
```

---

## 📱 Testing Push Notifications

### **Method 1: Expo Push Tool**
1. Go to: https://expo.dev/notifications
2. Enter your Expo push token
3. Send test notification

### **Method 2: Firebase Console**
1. Go to Firebase Console → Cloud Messaging
2. Click "Send your first message"
3. Enter device token
4. Send test

### **Method 3: Cloud Function Call**
```javascript
// From your admin panel
const sendNotification = firebase.functions().httpsCallable('sendCustomNotification');

await sendNotification({
  providerId: 'PROVIDER_UID',
  title: '🔔 Test Notification',
  body: 'Testing push notifications!',
  screen: 'Home'
});
```

---

## 🐛 Troubleshooting

### **Function not deploying?**
```bash
# Check Firebase CLI version
firebase --version

# Update if needed
npm install -g firebase-tools@latest

# Re-deploy
firebase deploy --only functions
```

### **Notifications not sending?**
Check logs:
```bash
firebase functions:log --only notifyNewServiceRequest
```

Common issues:
- ❌ Invalid push token → Provider needs to re-login
- ❌ Token expired → Auto-handled by Expo SDK
- ❌ Provider offline → Notification queued, delivered when online

### **Function timeout?**
Increase timeout in function definition:
```javascript
exports.notifyNewServiceRequest = functions
  .runWith({ timeoutSeconds: 120 })
  .firestore.document('orders/{orderId}')
  .onCreate(async (snap, context) => { ... });
```

---

## ✅ Verification Checklist

After deployment:

- [ ] Functions visible in Firebase Console
- [ ] Logs show function executions
- [ ] Test notification received on phone
- [ ] Tapping notification opens correct screen
- [ ] Payment notification includes amount
- [ ] Multiple providers receive new order alerts

---

## 🚀 Next Steps

1. **Deploy functions:** `firebase deploy --only functions`
2. **Test with real order:** Create order in customer app
3. **Verify notification:** Check provider phone
4. **Monitor logs:** Check Firebase Console
5. **Scale up:** Functions auto-scale with load!

---

## 💰 Cost Estimate

Firebase Cloud Functions pricing (generous free tier):

| Resource | Free Tier | After Free Tier |
|----------|-----------|-----------------|
| Invocations | 2M/month | $0.40/1M |
| CPU time | 400K GB-sec/month | $0.0000025/GB-sec |
| Network | 5GB/month | $0.12/GB |

**Typical cost:** $0-5/month for small to medium apps!

---

## 🎉 You're Done!

Your app now has **full push notifications** to service providers' phones! 📱🔔

Test it by:
1. Creating a new order
2. Checking provider's phone
3. Tapping notification
4. Verifying it opens correct screen
