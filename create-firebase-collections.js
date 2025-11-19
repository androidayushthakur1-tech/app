const admin = require('firebase-admin');

// Initialize Firebase Admin
const serviceAccount = require('./functions/serviceAccountKey.json');
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function createCollections() {
  try {
    console.log('🚀 Creating Firebase collections...\n');

    // 1. Create customerFeedbacks collection with sample document
    console.log('📝 Creating customerFeedbacks collection...');
    const customerFeedbackRef = await db.collection('customerFeedbacks').add({
      orderId: 'SAMPLE_ORDER_001',
      customerId: 'SAMPLE_CUSTOMER',
      customerName: 'Sample Customer',
      providerId: 'SAMPLE_PROVIDER',
      rating: 5,
      feedback: 'Very cooperative customer! Great experience.',
      cooperationLevel: 'excellent',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    console.log('✅ customerFeedbacks created with ID:', customerFeedbackRef.id);

    // 2. Create platformFeedbacks collection with sample document
    console.log('\n📝 Creating platformFeedbacks collection...');
    const platformFeedbackRef = await db.collection('platformFeedbacks').add({
      orderId: 'SAMPLE_ORDER_001',
      providerId: 'SAMPLE_PROVIDER',
      rating: 4,
      feedback: 'App is great! Payment process could be faster.',
      aspects: {
        appUsability: 5,
        paymentProcess: 3,
        customerSupport: 4,
        orderMatching: 5,
      },
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    console.log('✅ platformFeedbacks created with ID:', platformFeedbackRef.id);

    console.log('\n🎉 All collections created successfully!');
    console.log('\n📊 Collections created:');
    console.log('   - customerFeedbacks');
    console.log('   - platformFeedbacks');
    console.log('\n✅ You can now delete the sample documents from Firebase Console if needed.');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error creating collections:', error);
    process.exit(1);
  }
}

createCollections();
