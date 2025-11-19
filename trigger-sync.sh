#!/bin/bash

echo "🔄 Manually triggering syncProviderStats for your completed services..."
echo ""
echo "This will update one of your orders to trigger the sync function."
echo ""

# Use Firebase Firestore to update a field (this will trigger the Cloud Function)
firebase firestore:update orders/YOUR_ORDER_ID --data '{"_syncTrigger": "true"}' 2>/dev/null

echo ""
echo "⚠️  To manually trigger the sync:"
echo ""
echo "1. Go to Firebase Console: https://console.firebase.google.com/project/rapsappweb-4f4b6/firestore"
echo "2. Open 'orders' collection"
echo "3. Click on any of your COMPLETED orders"
echo "4. Click 'Edit field' or 'Add field'"
echo "5. Add a temporary field: syncTrigger = true"
echo "6. Save"
echo ""
echo "This will trigger the syncProviderStats function which will:"
echo "✅ Count all your completed services"
echo "✅ Calculate total earnings"
echo "✅ Update your serviceProviders document with acceptedServices, activeServices, completedServices arrays"
echo ""
echo "OR run this command with your provider ID:"
echo ""
echo "node -e \"
const admin = require('firebase-admin');
const serviceAccount = require('./functions/serviceAccountKey.json');
admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });

const providerId = process.argv[1];
admin.firestore().collection('orders')
  .where('serviceProviderId', '==', providerId)
  .limit(1)
  .get()
  .then(snap => {
    if (!snap.empty) {
      const doc = snap.docs[0];
      return doc.ref.update({ _triggerSync: true }).then(() => {
        console.log('✅ Sync triggered!');
        process.exit(0);
      });
    } else {
      console.log('❌ No orders found for this provider');
      process.exit(1);
    }
  });
\" YOUR_PROVIDER_ID"

echo ""
echo "Replace YOUR_PROVIDER_ID with your actual service provider ID"
