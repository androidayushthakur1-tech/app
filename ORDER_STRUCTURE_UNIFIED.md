# 📋 Unified Order Structure - Web & App

## Overview

This document defines the unified order data structure that must be consistent between:
- **Web** (Customer website) - Creates orders
- **App** (Service Provider app) - Manages/fulfills orders

---

## 🔄 Order Lifecycle

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        CUSTOMER ON WEBSITE                              │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│   1. Customer adds services to cart                                     │
│   2. Customer proceeds to checkout                                      │
│   3. Customer selects payment method:                                   │
│      - PhonePe (Prepaid) → Redirects to PhonePe                        │
│      - PAS (Pay After Service) → Order created directly                 │
│                                                                         │
│   ORDER CREATED:                                                        │
│   ┌─────────────────────────────────────────────────────────────────┐  │
│   │ status: 'pending' (PhonePe) or 'placed' (PAS)                   │  │
│   │ payment.status: 'pending' (PhonePe) or 'pending' (PAS)          │  │
│   │ payment.method: 'phonepe' or 'pas'                              │  │
│   └─────────────────────────────────────────────────────────────────┘  │
│                                                                         │
│   If PhonePe: After successful payment                                  │
│   ┌─────────────────────────────────────────────────────────────────┐  │
│   │ status: 'placed'                                                │  │
│   │ payment.status: 'completed'                                     │  │
│   └─────────────────────────────────────────────────────────────────┘  │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    SERVICE PROVIDER ON APP                              │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│   Provider sees order ONLY if:                                          │
│   - Order status is 'placed'                                            │
│   - Order's service names match provider's selected services            │
│   - Order is not already accepted by another provider                   │
│                                                                         │
│   4. Provider ACCEPTS the request                                       │
│   ┌─────────────────────────────────────────────────────────────────┐  │
│   │ status: 'confirmed'                                             │  │
│   │ providerId: <provider's UID>                                    │  │
│   │ providerName: <provider's name>                                 │  │
│   │ providerPhone: <provider's phone>                               │  │
│   │ confirmedAt: serverTimestamp()                                  │  │
│   └─────────────────────────────────────────────────────────────────┘  │
│                                                                         │
│   5. Provider STARTS the service (at scheduled time)                    │
│   ┌─────────────────────────────────────────────────────────────────┐  │
│   │ status: 'active'                                                │  │
│   │ startedAt: serverTimestamp()                                    │  │
│   └─────────────────────────────────────────────────────────────────┘  │
│                                                                         │
│   DURING SERVICE: Provider can add extra services                       │
│   ┌─────────────────────────────────────────────────────────────────┐  │
│   │ additionalServices: [{ name, price, duration, payment: {...} }] │  │
│   │ amountDue: updated (original due + new services)                │  │
│   └─────────────────────────────────────────────────────────────────┘  │
│                                                                         │
│   6. Provider COMPLETES the service                                     │
│   ┌─────────────────────────────────────────────────────────────────┐  │
│   │ status: 'completed'                                             │  │
│   │ completedAt: serverTimestamp()                                  │  │
│   └─────────────────────────────────────────────────────────────────┘  │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                        PAYMENT COLLECTION                               │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│   CASE A: Prepaid (PhonePe) + No Addons                                │
│   ✅ Order is fully paid. Customer can download invoice.               │
│                                                                         │
│   CASE B: Prepaid (PhonePe) + Addons Added                             │
│   ⚠️ Additional services need payment.                                 │
│   - App shows QR code / PhonePe button to collect addon payment        │
│   - Website shows "Pay ₹X for additional services"                     │
│                                                                         │
│   CASE C: PAS (Pay After Service) + No Addons                          │
│   ⚠️ Full payment pending.                                             │
│   - Website shows "Pay ₹X Now" button                                  │
│   - After payment: payment.status = 'completed'                        │
│                                                                         │
│   CASE D: PAS (Pay After Service) + Addons Added                       │
│   ⚠️ Full payment + addon payment pending.                             │
│   - Total due = original amount + addon amounts                        │
│   - Website shows "Pay ₹X Now" button                                  │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 📦 Firestore Order Document Structure

```typescript
// Collection: orders
// Document ID: Auto-generated or PS-XXXXX format

interface Order {
  // ===== IDENTIFICATION =====
  id: string;                    // Order ID (e.g., "PS-00024")
  orderId: string;               // Same as id (for compatibility)
  userId: string;                // Customer's Firebase UID
  userInfo: string;              // Same as userId (for legacy compatibility)
  
  // ===== SERVICE ITEMS =====
  items: OrderItem[];
  serviceNames: string[];        // Extracted service names for provider matching
                                 // e.g., ["Plumbing Repair", "AC Service"]
  
  // ===== CUSTOMER & ADDRESS =====
  address: {
    fullName: string;
    phone: string;
    email: string;
    houseNumber: string;
    streetAddress: string;
    landmark: string;
    city: string;
    state: string;
    pincode: string;
    country: string;
  };
  
  // ===== SCHEDULING =====
  scheduling: {
    date: string;                // "2025-01-15"
    time: string;                // "10:00"
  };
  scheduledDate: Timestamp;      // Combined date/time as Timestamp (for queries)
  
  // ===== ORDER STATUS =====
  // ONLY these values are valid:
  status: 'pending' | 'placed' | 'confirmed' | 'active' | 'completed' | 'cancelled';
  
  // ===== SERVICE PROVIDER =====
  providerId: string | null;
  providerName: string | null;
  providerPhone: string | null;
  providerEmail: string | null;
  
  // ===== PAYMENT - ORIGINAL ORDER =====
  payment: {
    method: 'phonepe' | 'pas';   // Payment method chosen at checkout
    status: 'pending' | 'completed' | 'failed';
    amount: number;              // Amount for original order
    transactionId: string | null;
    paidAt: Timestamp | null;
  };
  
  // ===== ADDITIONAL SERVICES (Added during service) =====
  additionalServices: AdditionalService[];
  
  // ===== PRICING =====
  subtotal: number;              // Sum of items prices
  discount: number;              // Promo discount applied
  total: number;                 // subtotal - discount (original order total)
  
  additionalTotal: number;       // Sum of additional services
  grandTotal: number;            // total + additionalTotal
  
  amountPaid: number;            // Total amount paid so far
  amountDue: number;             // grandTotal - amountPaid
  
  // ===== TIMESTAMPS =====
  createdAt: Timestamp;
  updatedAt: Timestamp;
  confirmedAt: Timestamp | null;
  startedAt: Timestamp | null;
  completedAt: Timestamp | null;
  cancelledAt: Timestamp | null;
  
  // ===== PROMO CODE =====
  promoCode: string | null;
  promoDiscount: number;
  
  // ===== NOTES =====
  customerNotes: string | null;
  providerNotes: string | null;
  cancellationReason: string | null;
}

interface OrderItem {
  id: string;                    // Service ID
  name: string;                  // Service name (IMPORTANT for matching)
  price: number;
  originalPrice: number;
  duration: string;              // e.g., "30 min"
  quantity: number;
  category: string;
  image: string;
  
  // Per-item scheduling (if different)
  scheduling: {
    date: string;
    time: string;
  };
  
  // Selected addons for this item
  addons: Addon[];
}

interface Addon {
  id: string;
  name: string;
  price: number;
  duration: string;
}

interface AdditionalService {
  id: string;                    // Unique ID for this addition
  serviceId: string;             // Reference to service in provider's portfolio
  name: string;
  price: number;
  duration: string;
  quantity: number;
  
  addedAt: Timestamp;
  addedBy: string;               // Provider UID
  
  // Payment tracking for this specific addition
  payment: {
    status: 'pending' | 'completed';
    method: 'phonepe' | 'cash';
    transactionId: string | null;
    paidAt: Timestamp | null;
    collectedBy: string | null;  // Provider UID if collected
  };
}
```

---

## 🔐 Status Values Reference

| Status | Set By | When | Payment Implication |
|--------|--------|------|---------------------|
| `pending` | Website | PhonePe payment initiated, waiting for completion | Payment in progress |
| `placed` | Website | Order successfully placed (PAS) or PhonePe payment completed | Ready for provider |
| `confirmed` | App | Provider accepts the order | Provider assigned |
| `active` | App | Provider starts the service | Service in progress |
| `completed` | App | Provider marks service as done | Ready for final payment (if PAS) |
| `cancelled` | Either | Order cancelled | Refund if prepaid |

---

## 💳 Payment Status Matrix

| Payment Method | Order Status | payment.status | amountDue | Customer Action |
|----------------|--------------|----------------|-----------|-----------------|
| PhonePe | pending | pending | total | Complete payment |
| PhonePe | placed | completed | 0 | None (paid) |
| PhonePe | completed + addons | completed | additionalTotal | Pay for addons |
| PAS | placed | pending | total | None yet |
| PAS | completed | pending | grandTotal | Must pay now |
| PAS | completed + addons | pending | grandTotal | Must pay now |

---

## 🎯 Provider Matching Logic

Providers see orders only when ALL conditions are met:

1. `order.status === 'placed'` (not pending, not already accepted)
2. At least one item in `order.serviceNames` matches provider's `selectedServices`
3. `order.providerId === null` (not already assigned)
4. Order not in provider's `ignoredRequests` array

```javascript
// Matching pseudocode
const providerServices = provider.selectedServices;  // Array of service names
const orderServices = order.serviceNames;            // Array of service names

const isMatch = orderServices.some(serviceName => 
  providerServices.some(providerService => 
    providerService.toLowerCase().includes(serviceName.toLowerCase()) ||
    serviceName.toLowerCase().includes(providerService.toLowerCase())
  )
);
```

---

## 📱 App UI Requirements

### New Requests Tab
- Show only orders matching provider's services
- Display: Service name, Customer name, Date/Time, Price
- Show payment method badge: "💳 Prepaid" or "💵 Pay After Service"
- Actions: Accept | Ignore

### Accepted Tab
- Orders provider has accepted but not started
- Show countdown to scheduled time
- Actions: Start Service | Cancel (with penalty)

### Active Tab
- Orders currently in progress
- Show timer (elapsed time)
- Display payment status: "✅ Paid" or "⚠️ Payment Due: ₹X"
- Actions: 
  - Add Service (from portfolio only)
  - Complete Service

### Add Service During Active Order
1. Show provider's portfolio services only
2. Customer selects service + addons
3. Provider adds to order
4. Update `additionalServices` array
5. Update `additionalTotal` and `amountDue`
6. Show payment collection option:
   - QR Code for PhonePe
   - Mark as "will pay later" (adds to final due)

### Service Completion
1. Check `amountDue`
2. If > 0:
   - Show "Collect Payment: ₹X"
   - PhonePe QR code option
   - Cannot complete until payment collected OR marked for later
3. If = 0:
   - Show "Complete Service" button
4. After completion:
   - Update status to 'completed'
   - Provider earnings updated

---

## 🌐 Website UI Requirements

### Account Page - Order History
- Show all orders with status badges
- For each order show:
  - Order ID, Date, Services, Total
  - Status badge (color-coded)
  - Payment badge: "✅ Paid" or "⚠️ Payment Due: ₹X"

### Payment Due Scenarios
1. **PAS Order Completed**:
   - Show "Pay Now ₹X" button (prominent orange)
   - Click -> PhonePe payment gateway
   - After success -> Update payment.status to 'completed'

2. **Additional Services Added**:
   - Show "Pay for Additional Services ₹X" button
   - List what was added
   - Click -> PhonePe payment

3. **Fully Paid**:
   - Show "Download Invoice" button
   - No payment buttons

---

## 🔧 Migration Notes

For existing orders in database:
- `status: 'in-progress'` → Keep as-is, treat same as 'active'
- `status: 'requested'` → Map to 'placed'
- Missing `serviceNames` → Extract from `items[].name`
- Missing `payment.method` → Default to 'pas'
- Missing `amountDue` → Calculate from totals and paid amounts

---

## 📝 Implementation Checklist

### Web Repository
- [ ] Update CheckoutPage to set `serviceNames` array
- [ ] Update order creation to use unified structure
- [ ] AccountPage shows payment status correctly
- [ ] AccountPage has Pay Now button for due amounts
- [ ] Invoice only available when fully paid

### App Repository
- [ ] requestService.js matches using `serviceNames`
- [ ] Status transitions follow unified values
- [ ] DashboardScreen shows payment status
- [ ] ServiceTimerScreen allows adding from portfolio only
- [ ] ServiceCompletionScreen handles all payment scenarios
- [ ] PhonePe QR code for payment collection

### Firebase
- [ ] Firestore rules allow all required fields
- [ ] Indexes for status + serviceNames queries
