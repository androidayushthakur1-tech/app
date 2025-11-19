# PhonePe Payment Gateway Integration Guide

## 🎯 Overview
This guide will help you integrate PhonePe payment gateway for the ₹39 activation fee in RapsApp Service Provider.

---

## 📋 Prerequisites

### 1. PhonePe Business Account
- Visit: https://business.phonepe.com/
- Sign up for a merchant account
- Complete KYC verification
- Get your credentials

### 2. Required Credentials
You need these from PhonePe Dashboard:
- **Merchant ID** (e.g., `M123456789012345`)
- **Salt Key** (e.g., `abc123-xyz456-...`)
- **Salt Index** (usually `1` for production)

---

## 🔧 Implementation Steps

### Step 1: Update Configuration

Open `/services/phonePeService.js` and update:

```javascript
const PHONEPE_CONFIG = {
  merchantId: 'YOUR_MERCHANT_ID',      // Replace with actual Merchant ID
  saltKey: 'YOUR_SALT_KEY',            // Replace with actual Salt Key
  saltIndex: '1',                       // Your salt index
  
  // Choose environment
  apiEndpoint: 'https://api-preprod.phonepe.com/apis/hermes',  // UAT (Testing)
  // apiEndpoint: 'https://api.phonepe.com/apis/hermes',        // Production
};
```

### Step 2: Backend API Setup (CRITICAL)

⚠️ **SECURITY REQUIREMENT**: PhonePe requires checksum generation using SHA256 with your salt key. This MUST be done on a secure backend server, never in the mobile app.

#### Option A: Node.js Backend

Create a backend API endpoint:

```javascript
const crypto = require('crypto');
const axios = require('axios');

app.post('/api/phonepe/initiate', async (req, res) => {
  const { merchantId, transactionId, amount, userId } = req.body;
  
  const payload = {
    merchantId: merchantId,
    merchantTransactionId: transactionId,
    merchantUserId: userId,
    amount: amount * 100, // Convert to paise
    redirectUrl: 'YOUR_REDIRECT_URL',
    redirectMode: 'REDIRECT',
    callbackUrl: 'YOUR_CALLBACK_URL',
    paymentInstrument: {
      type: 'PAY_PAGE'
    }
  };
  
  // Generate checksum
  const base64Payload = Buffer.from(JSON.stringify(payload)).toString('base64');
  const checksumString = base64Payload + '/pg/v1/pay' + SALT_KEY;
  const checksum = crypto.createHash('sha256').update(checksumString).digest('hex') + '###' + SALT_INDEX;
  
  // Make request to PhonePe
  const response = await axios.post(
    'https://api-preprod.phonepe.com/apis/hermes/pg/v1/pay',
    {
      request: base64Payload
    },
    {
      headers: {
        'Content-Type': 'application/json',
        'X-VERIFY': checksum
      }
    }
  );
  
  res.json(response.data);
});
```

#### Option B: Firebase Cloud Functions

Create a Cloud Function:

```javascript
const functions = require('firebase-functions');
const crypto = require('crypto');
const axios = require('axios');

exports.initiatePhonePePayment = functions.https.onCall(async (data, context) => {
  // Your checksum generation and PhonePe API call here
});
```

### Step 3: Update Mobile App

In `/services/phonePeService.js`, update the `initiatePhonePePayment` function to call your backend API:

```javascript
export const initiatePhonePePayment = async (paymentData) => {
  try {
    // Call your backend API
    const response = await fetch('YOUR_BACKEND_URL/api/phonepe/initiate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(paymentData),
    });
    
    const result = await response.json();
    
    if (result.success && result.data.instrumentResponse.redirectInfo) {
      // Open PhonePe payment page
      const paymentUrl = result.data.instrumentResponse.redirectInfo.url;
      await Linking.openURL(paymentUrl);
      
      return {
        success: true,
        transactionId: paymentData.transactionId,
        paymentUrl: paymentUrl,
      };
    }
    
    return { success: false, error: 'Payment URL not found' };
  } catch (error) {
    return { success: false, error: error.message };
  }
};
```

### Step 4: Handle Payment Callback

Create a callback handler in your backend:

```javascript
app.post('/api/phonepe/callback', (req, res) => {
  const { response } = req.body;
  
  // Decode base64 response
  const decodedResponse = Buffer.from(response, 'base64').toString('utf-8');
  const paymentResponse = JSON.parse(decodedResponse);
  
  // Verify checksum
  const checksumString = response + '/pg/v1/status' + SALT_KEY;
  const calculatedChecksum = crypto.createHash('sha256').update(checksumString).digest('hex');
  
  if (calculatedChecksum === req.headers['x-verify'].split('###')[0]) {
    // Checksum verified, update payment status in database
    if (paymentResponse.code === 'PAYMENT_SUCCESS') {
      // Update Firebase: set activationPaid = true, isActive = true
    }
  }
  
  res.json({ success: true });
});
```

---

## 🧪 Testing

### UAT Environment
- Use test cards provided by PhonePe
- Endpoint: `https://api-preprod.phonepe.com/apis/hermes`

### Test Credentials
PhonePe provides test credentials in their dashboard for UAT environment.

---

## 📱 Payment Flow

1. User clicks "Pay ₹39 & Activate"
2. App calls backend API with payment details
3. Backend generates checksum and calls PhonePe API
4. PhonePe returns payment URL
5. App opens PhonePe payment page (web/app)
6. User completes payment
7. PhonePe sends callback to your backend
8. Backend verifies and updates Firebase
9. User account becomes active

---

## 🔐 Security Checklist

- [ ] Salt key stored only on backend server
- [ ] Checksum generation done server-side
- [ ] Callback URL protected with verification
- [ ] SSL/TLS enabled on backend
- [ ] Transaction IDs are unique
- [ ] Payment amounts validated server-side

---

## 📚 Resources

- PhonePe Docs: https://developer.phonepe.com/docs
- Integration Guide: https://developer.phonepe.com/v1/docs/payment-gateway
- Business Portal: https://business.phonepe.com/

---

## 🆘 Support

Contact PhonePe Support:
- Email: support@phonepe.com
- Phone: 080-68727374

---

## ⚡ Quick Start (What to Tell Me)

**Just provide these 3 things:**

1. **Merchant ID**: `_________________`
2. **Salt Key**: `_________________`
3. **Salt Index**: `_________________`
4. **Environment**: [ ] UAT Testing  [ ] Production

I'll set it up for you immediately! 🚀
