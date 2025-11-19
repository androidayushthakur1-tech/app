# 🔔 Provider Notifications System - Complete Guide

## 📋 Overview

The notification system uses Firestore `providerNotifications` collection to automatically send push notifications to service providers via Firebase Cloud Functions.

---

## 🏗️ Architecture

```
Firestore Collection (providerNotifications)
    ↓
Firebase Cloud Function (onCreate trigger)
    ↓
Fetch Provider Data & Push Token
    ↓
Send Expo Push Notification
    ↓
Update Notification Status
```

---

## 📊 Firestore Structure

### Collection: `providerNotifications`

Each document should have these fields:

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `providerId` | string | ✅ | Service provider user ID |
| `title` | string | ✅ | Notification title |
| `message` | string | ✅ | Notification message/body |
| `type` | string | ❌ | Type: custom, order, payment, announcement, etc. |
| `data` | object | ❌ | Custom data payload |
| `priority` | string | ❌ | Priority: default, high |
| `screen` | string | ❌ | Screen to navigate to (e.g., "Notifications") |
| `action` | string | ❌ | Action to perform (e.g., "navigate") |
| `read` | boolean | ✅ | Whether notification was read (default: false) |
| `createdAt` | timestamp | ✅ | When notification was created |
| `sent` | boolean | ⚪ | Auto-updated: true when push sent |
| `sentAt` | timestamp | ⚪ | Auto-updated: when push was sent |
| `error` | string | ⚪ | Auto-updated: error message if failed |

---

## 🚀 How to Send Notifications

### Method 1: Direct Firestore Write (Recommended)

Simply create a document in the `providerNotifications` collection:

```javascript
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './config/firebase';

// Send notification
await addDoc(collection(db, 'providerNotifications'), {
  providerId: '52ZpnOX30PSqaNZMp8KYOSTvGms1',  // Target provider
  title: 'Hello',
  message: 'Testing',
  type: 'custom',
  priority: 'high',
  screen: 'Notifications',
  action: 'navigate',
  data: {
    orderId: '12345',
    customField: 'value'
  },
  read: false,
  createdAt: serverTimestamp(),
});
```

**That's it!** The Cloud Function will automatically:
1. Detect the new document
2. Get provider's push token
3. Send push notification
4. Update the document with `sent: true` and `sentAt`

---

### Method 2: Using Cloud Function (For Admin)

Call the `sendCustomNotification` function:

```javascript
import { getFunctions, httpsCallable } from 'firebase/functions';

const functions = getFunctions();
const sendNotification = httpsCallable(functions, 'sendCustomNotification');

const result = await sendNotification({
  providerId: '52ZpnOX30PSqaNZMp8KYOSTvGms1',
  title: 'New Order!',
  message: 'You have a new service request',
  type: 'order',
  priority: 'high',
  screen: 'Orders',
  customData: {
    orderId: 'ORDER123',
    customerName: 'John Doe'
  }
});

console.log('Notification sent:', result.data);
```

---

### Method 3: Batch Notifications (Broadcast to All)

Send to all providers or specific groups:

```javascript
const sendBatch = httpsCallable(functions, 'sendBatchNotifications');

// Send to ALL providers
const result = await sendBatch({
  title: 'App Update Available',
  message: 'New version 2.0 is now available!',
  type: 'announcement',
  priority: 'default',
});

// Send to SPECIFIC providers
const result = await sendBatch({
  providerIds: ['provider1', 'provider2', 'provider3'],
  title: 'Special Promotion',
  message: 'Check out our new offer!',
  type: 'promotion',
  priority: 'high',
  screen: 'Promotions',
});
```

---

## 📱 Notification Types

Use these types for different scenarios:

| Type | Use Case | Example |
|------|----------|---------|
| `custom` | General notifications | "Welcome to RapsApp!" |
| `order` | New service request | "New plumbing request nearby" |
| `payment` | Payment related | "Payment of ₹500 received" |
| `announcement` | App announcements | "New features available" |
| `promotion` | Promotions/offers | "50% off this week!" |
| `reminder` | Reminders | "Complete your profile" |
| `alert` | Urgent alerts | "Account verification required" |

---

## 🎯 Priority Levels

### `default`
- Normal notification
- Can be grouped
- No special sound

### `high`
- Urgent notification
- Shows immediately
- Special sound/vibration
- Adds badge on iOS

---

## 📲 Screen Navigation

Set the `screen` field to navigate users when they tap the notification:

```javascript
{
  screen: 'Notifications',  // Navigate to Notifications screen
  screen: 'Orders',         // Navigate to Orders screen
  screen: 'Profile',        // Navigate to Profile screen
  screen: 'Dashboard',      // Navigate to Dashboard
}
```

In your app, handle this in the notification listener:

```javascript
import * as Notifications from 'expo-notifications';

Notifications.addNotificationResponseReceivedListener(response => {
  const screen = response.notification.request.content.data.screen;
  if (screen) {
    navigation.navigate(screen);
  }
});
```

---

## 🔧 Cloud Functions Deployed

### 1. `sendProviderNotification` (Firestore Trigger)
- **Trigger:** onCreate on `providerNotifications/{notificationId}`
- **Purpose:** Automatically sends push notification when document created
- **No manual call needed** - works automatically!

### 2. `sendCustomNotification` (Callable)
- **Purpose:** Programmatically send notification
- **Auth:** Not required (add if needed)
- **Usage:** From app or admin panel

### 3. `sendBatchNotifications` (Callable)
- **Purpose:** Send to multiple providers at once
- **Auth:** Required (authenticated users only)
- **Usage:** Admin broadcasts

---

## 📝 Example Use Cases

### 1. New Order Alert
```javascript
await addDoc(collection(db, 'providerNotifications'), {
  providerId: providerId,
  title: '🛠️ New Service Request',
  message: 'Plumbing service needed in Sector 17',
  type: 'order',
  priority: 'high',
  screen: 'Orders',
  action: 'navigate',
  data: {
    orderId: 'ORD123',
    service: 'Plumbing',
    location: 'Sector 17'
  },
  read: false,
  createdAt: serverTimestamp(),
});
```

### 2. Payment Received
```javascript
await addDoc(collection(db, 'providerNotifications'), {
  providerId: providerId,
  title: '💰 Payment Received',
  message: 'You received ₹500 for Order #ORD123',
  type: 'payment',
  priority: 'default',
  screen: 'Wallet',
  data: {
    amount: 500,
    orderId: 'ORD123'
  },
  read: false,
  createdAt: serverTimestamp(),
});
```

### 3. Account Verified
```javascript
await addDoc(collection(db, 'providerNotifications'), {
  providerId: providerId,
  title: '✅ Account Verified',
  message: 'Your account has been verified! Start accepting orders.',
  type: 'alert',
  priority: 'high',
  screen: 'Dashboard',
  data: {
    verified: true
  },
  read: false,
  createdAt: serverTimestamp(),
});
```

### 4. App Update Announcement (All Users)
```javascript
const sendBatch = httpsCallable(functions, 'sendBatchNotifications');

await sendBatch({
  title: '🎉 RapsApp 2.0 is Here!',
  message: 'Check out new features and improvements',
  type: 'announcement',
  priority: 'default',
  screen: 'Home',
});
```

---

## 🧪 Testing

### 1. Deploy Functions
```bash
cd functions
firebase deploy --only functions:sendProviderNotification,functions:sendCustomNotification,functions:sendBatchNotifications
```

### 2. Send Test Notification
```javascript
// In Firebase Console or your app
await addDoc(collection(db, 'providerNotifications'), {
  providerId: 'YOUR_PROVIDER_ID',
  title: 'Test',
  message: 'This is a test notification',
  type: 'custom',
  priority: 'high',
  read: false,
  createdAt: serverTimestamp(),
});
```

### 3. Check Logs
```bash
firebase functions:log --only sendProviderNotification --tail
```

---

## 📊 Monitor Notifications

### Check Status in Firestore

Each notification document will be updated with:
- `sent: true` - When successfully sent
- `sentAt: timestamp` - When it was sent
- `receipt: object` - Expo push receipt
- `error: string` - If there was an error

### View in Firebase Console

1. Go to Firestore
2. Open `providerNotifications` collection
3. Check each document for `sent` and `error` fields

---

## ⚠️ Troubleshooting

### Push Token Not Found
- Ensure provider has `pushToken` field in `serviceProviders` collection
- Token should start with `ExponentPushToken[...]`

### Invalid Token
- Token must be valid Expo push token
- Check token format in Firestore

### Notification Not Sending
1. Check Cloud Function logs: `firebase functions:log --tail`
2. Verify `providerId` exists in `serviceProviders`
3. Check `pushToken` is valid
4. Ensure notification has required fields

### Notification Sent but Not Received
- Check device has Expo Go or standalone app installed
- Verify app has notification permissions
- Check if app is in foreground/background
- Test with different priority levels

---

## 🔒 Security Rules

Add Firestore security rules:

```javascript
match /providerNotifications/{notificationId} {
  // Providers can read their own notifications
  allow read: if request.auth != null && 
              resource.data.providerId == request.auth.uid;
  
  // Only admin or system can create notifications
  allow create: if request.auth != null && 
                (request.auth.token.admin == true || 
                 request.resource.data.providerId == request.auth.uid);
  
  // Providers can mark as read
  allow update: if request.auth != null && 
                resource.data.providerId == request.auth.uid &&
                request.resource.data.diff(resource.data).affectedKeys()
                  .hasOnly(['read']);
}
```

---

## 🎯 Quick Start

1. **Deploy Functions:**
   ```bash
   firebase deploy --only functions
   ```

2. **Send Your First Notification:**
   ```javascript
   await addDoc(collection(db, 'providerNotifications'), {
     providerId: '52ZpnOX30PSqaNZMp8KYOSTvGms1',
     title: 'Hello',
     message: 'Testing',
     type: 'custom',
     read: false,
     createdAt: serverTimestamp(),
   });
   ```

3. **Done!** 🎉

---

## 📚 Resources

- Expo Push Notifications: https://docs.expo.dev/push-notifications/overview/
- Firebase Cloud Functions: https://firebase.google.com/docs/functions
- Firestore Triggers: https://firebase.google.com/docs/functions/firestore-events

---

**Your notification system is ready! Just create documents in `providerNotifications` and push notifications will be sent automatically!** 🚀
