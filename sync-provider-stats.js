#!/usr/bin/env node

/**
 * Sync Provider Stats - Updates serviceProviders collection with completed/active services
 * Run this to fix missing stats in Firebase
 */

const admin = require('firebase-admin');
const serviceAccount = require('./serviceAccountKey.json');

// Initialize Firebase Admin
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: 'https://rapsappweb-4f4b6.firebaseio.com'
});

const db = admin.firestore();

async function syncProviderStats(providerId) {
  try {
    console.log(`\n🔄 Syncing stats for provider: ${providerId}`);
    
    // Get all orders for this provider
    const ordersSnapshot = await db.collection('orders')
      .where('providerId', '==', providerId)
      .get();
    
    const acceptedServices = [];
    const activeServices = [];
    const completedServices = [];
    let totalEarnings = 0;
    let completedJobs = 0;
    
    ordersSnapshot.forEach(doc => {
      const order = doc.data();
      const orderId = doc.id;
      const status = order.status;
      
      console.log(`  📋 Order ${orderId}: ${status}`);
      
      if (status === 'confirmed' || status === 'accepted') {
        acceptedServices.push(orderId);
      }
      
      if (status === 'in-progress' || status === 'in_progress') {
        activeServices.push(orderId);
      }
      
      if (status === 'completed') {
        completedServices.push(orderId);
        completedJobs++;
        const amount = order.payment?.total || order.totalPrice || 0;
        totalEarnings += amount;
        console.log(`    💰 Earned: ₹${amount}`);
      }
    });
    
    console.log(`\n📊 Stats Summary:`);
    console.log(`  ✅ Accepted: ${acceptedServices.length}`);
    console.log(`  🔄 Active: ${activeServices.length}`);
    console.log(`  ✔️  Completed: ${completedServices.length}`);
    console.log(`  💰 Total Earnings: ₹${totalEarnings}`);
    
    // Update provider document
    const providerRef = db.collection('serviceProviders').doc(providerId);
    await providerRef.update({
      acceptedServices: acceptedServices,
      activeServices: activeServices,
      completedServices: completedServices,
      completedJobs: completedJobs,
      totalEarnings: totalEarnings,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    
    console.log(`\n✅ Provider stats synced successfully!`);
    return true;
    
  } catch (error) {
    console.error(`\n❌ Error syncing provider stats:`, error.message);
    return false;
  }
}

async function syncAllProviders() {
  try {
    console.log('🔄 Syncing all providers...\n');
    
    const providersSnapshot = await db.collection('serviceProviders').get();
    let successCount = 0;
    let failCount = 0;
    
    for (const doc of providersSnapshot.docs) {
      const success = await syncProviderStats(doc.id);
      if (success) successCount++;
      else failCount++;
    }
    
    console.log(`\n📊 Summary:`);
    console.log(`  ✅ Success: ${successCount}`);
    console.log(`  ❌ Failed: ${failCount}`);
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    process.exit(0);
  }
}

// Main execution
const args = process.argv.slice(2);

if (args.length > 0) {
  // Sync specific provider
  syncProviderStats(args[0]).then(() => process.exit(0));
} else {
  // Sync all providers
  syncAllProviders();
}
