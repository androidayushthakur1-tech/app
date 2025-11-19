#!/bin/bash

echo "🧪 Testing Provider Notifications System"
echo ""
echo "This will create a test notification in Firestore"
echo ""

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${YELLOW}📝 Enter Provider ID:${NC}"
read PROVIDER_ID

if [ -z "$PROVIDER_ID" ]; then
    echo "❌ Provider ID is required"
    exit 1
fi

echo ""
echo -e "${YELLOW}📝 Enter Notification Title:${NC}"
read TITLE

if [ -z "$TITLE" ]; then
    TITLE="Test Notification"
fi

echo ""
echo -e "${YELLOW}📝 Enter Notification Message:${NC}"
read MESSAGE

if [ -z "$MESSAGE" ]; then
    MESSAGE="This is a test message from the notification system"
fi

echo ""
echo -e "${GREEN}✅ Creating notification...${NC}"
echo ""
echo "Provider ID: $PROVIDER_ID"
echo "Title: $TITLE"
echo "Message: $MESSAGE"
echo ""

# Create a temporary Node.js script to add the notification
cat > /tmp/test-notification.js << EOF
const admin = require('firebase-admin');
const serviceAccount = require('$(pwd)/functions/serviceAccountKey.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function sendTestNotification() {
  try {
    const notificationRef = await db.collection('providerNotifications').add({
      providerId: '$PROVIDER_ID',
      title: '$TITLE',
      message: '$MESSAGE',
      type: 'custom',
      priority: 'high',
      screen: 'Notifications',
      action: 'navigate',
      data: {
        test: true,
        timestamp: Date.now()
      },
      read: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    
    console.log('✅ Test notification created:', notificationRef.id);
    console.log('📱 Push notification should be sent automatically via Cloud Function');
    console.log('🔍 Check Firebase Functions logs: firebase functions:log --tail');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

sendTestNotification();
EOF

# Check if service account key exists
if [ ! -f "functions/serviceAccountKey.json" ]; then
    echo ""
    echo -e "${YELLOW}⚠️  Service account key not found${NC}"
    echo ""
    echo "Alternative: Use Firebase Console"
    echo "1. Go to: https://console.firebase.google.com/"
    echo "2. Select project: rapsappweb-4f4b6"
    echo "3. Go to Firestore Database"
    echo "4. Collection: providerNotifications"
    echo "5. Add document with these fields:"
    echo ""
    echo "   providerId: $PROVIDER_ID"
    echo "   title: $TITLE"
    echo "   message: $MESSAGE"
    echo "   type: custom"
    echo "   priority: high"
    echo "   read: false"
    echo "   createdAt: (timestamp - now)"
    echo ""
    rm /tmp/test-notification.js
    exit 0
fi

# Run the script
cd functions
node /tmp/test-notification.js

# Cleanup
rm /tmp/test-notification.js

echo ""
echo -e "${GREEN}✅ Done!${NC}"
echo ""
echo "📊 Monitor the logs:"
echo "firebase functions:log --only sendProviderNotification --tail"
