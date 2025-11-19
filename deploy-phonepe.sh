#!/bin/bash

echo "🚀 Deploying PhonePe Cloud Functions..."
echo ""

# Navigate to functions directory
cd functions

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
fi

# Deploy functions
echo ""
echo "☁️  Deploying to Firebase..."
firebase deploy --only functions:phonePeCallback,functions:checkPaymentStatus,functions:sendProviderNotification,functions:sendCustomNotification,functions:sendBatchNotifications,functions:syncProviderStats

echo ""
echo "✅ Deployment complete!"
echo ""
echo "📋 PhonePe Setup:"
echo "1. Copy this URL to PhonePe Dashboard webhook settings:"
echo "   https://us-central1-rapsappweb-4f4b6.cloudfunctions.net/phonePeCallback"
echo ""
echo "🔔 Notifications Setup:"
echo "2. Notifications are ready! Just create documents in 'providerNotifications' collection"
echo "   See NOTIFICATIONS_GUIDE.md for details"
echo ""
echo "📊 Monitor:"
echo "3. Monitor logs with: firebase functions:log --tail"
