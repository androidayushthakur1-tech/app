# PhonePe Firebase Cloud Functions - Deployment Guide

## 🚀 Quick Setup & Deployment

### Step 1: Install Firebase CLI (if not installed)
```bash
npm install -g firebase-tools
```

### Step 2: Login to Firebase
```bash
firebase login
```

### Step 3: Navigate to functions directory
```bash
cd functions
```

### Step 4: Install dependencies
```bash
npm install
```

### Step 5: Deploy Cloud Functions
```bash
firebase deploy --only functions
```

Or deploy specific function:
```bash
firebase deploy --only functions:phonePeCallback
```

---

## 📋 What's Been Set Up

### 1. **phonePeCallback** (HTTP Function)
- **URL**: `https://us-central1-rapsappweb-4f4b6.cloudfunctions.net/phonePeCallback`
- **Purpose**: Receives payment status updates from PhonePe
- **Features**:
  - Verifies PhonePe checksum for security
  - Updates payment status in Firebase
  - Activates user account on successful payment
  - Sends push notification to user
  - Handles payment failures

### 2. **checkPaymentStatus** (Callable Function)
- **Purpose**: Manual payment status check from app
- **Features**:
  - Queries Firebase for payment record
  - Checks status with PhonePe API
  - Returns current payment state

---

## 🔧 Configure PhonePe Webhook

### In PhonePe Dashboard:
1. Go to https://business.phonepe.com/
2. Navigate to **Settings** → **Webhooks**
3. Add Webhook URL:
   ```
   https://us-central1-rapsappweb-4f4b6.cloudfunctions.net/phonePeCallback
   ```
4. Save changes

---

## 📱 Payment Flow After Deployment

```
1. User clicks "Pay ₹39"
2. App calls PhonePe API → Gets payment URL
3. User completes payment in PhonePe app/browser
4. PhonePe sends callback to Cloud Function ✅
5. Cloud Function:
   - Verifies payment
   - Updates Firebase (status = completed)
   - Sets user.isActive = true
   - Sets user.activationPaid = true
   - Sends push notification
6. User account is ACTIVATED! 🎉
```

---

## 🧪 Testing

### Test the callback locally:
```bash
cd functions
npm run serve
```

This starts local emulator at:
```
http://localhost:5001/rapsappweb-4f4b6/us-central1/phonePeCallback
```

### Test with curl:
```bash
curl -X POST http://localhost:5001/rapsappweb-4f4b6/us-central1/phonePeCallback \
  -H "Content-Type: application/json" \
  -d '{"response": "BASE64_ENCODED_RESPONSE"}'
```

---

## 📊 Monitor Functions

### View logs:
```bash
firebase functions:log
```

### View specific function logs:
```bash
firebase functions:log --only phonePeCallback
```

### Real-time logs:
```bash
firebase functions:log --only phonePeCallback --tail
```

---

## ✅ Deployment Checklist

- [ ] Firebase CLI installed
- [ ] Logged into Firebase (`firebase login`)
- [ ] Functions dependencies installed (`cd functions && npm install`)
- [ ] Functions deployed (`firebase deploy --only functions`)
- [ ] Webhook URL added to PhonePe Dashboard
- [ ] Test payment made
- [ ] Callback received and processed
- [ ] User account activated
- [ ] Push notification sent

---

## 🔐 Security Features

✅ **Checksum Verification** - Every callback is verified with SHA256
✅ **Transaction ID Validation** - Only valid transactions are processed
✅ **Firebase Security** - Only authenticated requests
✅ **Salt Key Protection** - Stored securely in Cloud Functions
✅ **HTTPS Only** - All communication encrypted

---

## 📞 Need Help?

If deployment fails or callback doesn't work:

1. Check Firebase Functions logs:
   ```bash
   firebase functions:log --tail
   ```

2. Verify webhook URL in PhonePe Dashboard

3. Test with PhonePe UAT environment first

4. Contact PhonePe support: support@phonepe.com

---

## 🎯 Next Steps

1. **Deploy the functions** (see Step 5 above)
2. **Add webhook URL** to PhonePe Dashboard
3. **Test a payment** with ₹39
4. **Monitor logs** to see callback
5. **Verify user activation** in Firebase Console

---

## 💡 Production Checklist

Before going live:
- [ ] Tested in UAT environment
- [ ] Webhook URL configured in PhonePe Production
- [ ] Salt key secured
- [ ] Error handling tested
- [ ] Push notifications working
- [ ] Firestore rules configured
- [ ] Backup payment verification method in place

---

**Ready to deploy? Run:**
```bash
cd functions
npm install
firebase deploy --only functions
```

**Your callback URL will be:**
```
https://us-central1-rapsappweb-4f4b6.cloudfunctions.net/phonePeCallback
```

🚀 **Add this URL to PhonePe Dashboard and you're live!**
