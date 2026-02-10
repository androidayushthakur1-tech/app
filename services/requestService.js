// Request Service - Smart Order Matching & Management
// Matches service requests to providers based on their services
// Handles accept/ignore logic with Firebase real-time updates

import { 
  collection, 
  doc, 
  getDoc,
  getDocs, 
  updateDoc, 
  query, 
  where, 
  orderBy,
  onSnapshot,
  arrayUnion,
  arrayRemove,
  serverTimestamp,
  addDoc,
  Timestamp
} from 'firebase/firestore';
import { db, auth } from '../config/firebase';

/**
 * Get service requests that match the provider's services
 * Only shows requests for services the provider offers
 * Filters out accepted and ignored requests
 */
export const getMatchingRequests = async (providerId) => {
  try {
    console.log('🔍 Fetching matching requests for provider:', providerId);
    
    // Step 1: Get provider's selected services (IDs)
    const providerRef = doc(db, 'serviceProviders', providerId);
    const providerSnap = await getDoc(providerRef);
    
    if (!providerSnap.exists()) {
      console.error('❌ Provider not found');
      return { success: false, error: 'Provider profile not found' };
    }
    
    const providerData = providerSnap.data();
    
    // CHECK: Account must be BOTH active AND verified to receive requests
    if (!providerData.isActive || !providerData.isVerified) {
      console.log('🔒 Account not active or verified. Cannot receive requests.');
      console.log('   - isActive:', providerData.isActive);
      console.log('   - isVerified:', providerData.isVerified);
      return { 
        success: true, 
        data: [], 
        message: providerData.isVerified ? 'Your account is not active yet' : 'Your account is pending verification. You will receive service requests once verified and activated.' 
      };
    }
    
    const selectedServiceIds = providerData.selectedServices || [];
    const ignoredRequests = providerData.ignoredRequests || [];
    
    console.log('✅ Provider selected service IDs:', selectedServiceIds);
    console.log('🚫 Ignored requests:', ignoredRequests);
    
    if (selectedServiceIds.length === 0) {
      console.log('⚠️ Provider has no services selected');
      return { 
        success: true, 
        data: [], 
        message: 'Please add services to your portfolio first' 
      };
    }
    
    // Step 2: Get service names from service IDs
    const servicesSnapshot = await getDocs(collection(db, 'services'));
    const serviceNamesMap = {};
    
    servicesSnapshot.forEach((doc) => {
      serviceNamesMap[doc.id] = doc.data().name;
    });
    
    // Get list of service names that provider offers
    const myServiceNames = selectedServiceIds
      .map(id => serviceNamesMap[id])
      .filter(name => name); // Remove undefined values
    
    console.log('✅ Provider service names:', myServiceNames);
    
    if (myServiceNames.length === 0) {
      console.log('⚠️ No valid service names found');
      return { 
        success: true, 
        data: [], 
        message: 'Please check your services configuration' 
      };
    }
    
    // Step 3: Fetch orders with status 'pending' or 'placed'
    console.log('📦 Querying orders with status "pending" or "placed"...');
    const ordersRef = collection(db, 'orders');
    
    let q = query(ordersRef, where('status', '==', 'pending'));
    let ordersSnapshot = await getDocs(q);
    console.log('📦 Orders with status="pending":', ordersSnapshot.size);
    
    const qPlaced = query(ordersRef, where('status', '==', 'placed'));
    const placedSnapshot = await getDocs(qPlaced);
    console.log('📦 Orders with status="placed":', placedSnapshot.size);
    
    // Combine both results
    const allDocs = [...ordersSnapshot.docs, ...placedSnapshot.docs];
    
    // If still no orders found, fetch ALL orders (backward compatibility)
    if (allDocs.length === 0) {
      console.log('⚠️ No orders with status="pending" or "placed", fetching all orders...');
      q = query(ordersRef);
      ordersSnapshot = await getDocs(q);
      console.log('📦 Total orders (all statuses):', ordersSnapshot.size);
      allDocs.push(...ordersSnapshot.docs);
      
      // Log all statuses we found
      const statuses = {};
      ordersSnapshot.docs.forEach(doc => {
        const status = doc.data().status || 'no-status';
        statuses[status] = (statuses[status] || 0) + 1;
      });
      console.log('📊 Order statuses found:', statuses);
    }
    
    console.log('📦 Total orders to process:', allDocs.length);    // Sort manually in JavaScript (since Firebase index doesn't exist)
    const sortedDocs = allDocs.sort((a, b) => {
      const aTime = a.data().createdAt?.seconds || a.data().date || 0;
      const bTime = b.data().createdAt?.seconds || b.data().date || 0;
      return bTime - aTime; // Descending order (newest first)
    });
    
    // Step 4: Filter orders that match provider's services and fetch customer details
    const matchingRequests = [];
    
    // Use for...of instead of forEach to support async/await
    for (const doc of sortedDocs) {
      const orderData = doc.data();
      const orderId = doc.id;
      
      // Skip orders that are completed, cancelled, or already accepted
      const validStatuses = ['pending', 'placed', null, undefined];
      const rejectedStatuses = ['confirmed', 'accepted', 'in-progress', 'in_progress', 'completed', 'cancelled'];
      
      if (orderData.status && (rejectedStatuses.includes(orderData.status) || !validStatuses.includes(orderData.status))) {
        console.log(`⏭️ Order ${orderId} has status: ${orderData.status} (skipping)`);
        continue; // Skip to next order
      }
      
      // Check if this order is already accepted by someone (including current provider)
      if (orderData.acceptedBy) {
        console.log(`⏭️ Order ${orderId} already accepted by ${orderData.acceptedBy} (skipping)`);
        continue; // Skip to next order
      }
      
      // Double check: if order has acceptedAt timestamp, skip it
      if (orderData.acceptedAt) {
        console.log(`⏭️ Order ${orderId} has acceptedAt timestamp (skipping)`);
        continue; // Skip to next order
      }
      
      // Check if provider ignored this request
      if (ignoredRequests.includes(orderId)) {
        console.log(`🚫 Order ${orderId} ignored by provider`);
        continue; // Skip to next order
      }
      
      // Get service names - preferably from serviceNames array, fallback to items[0].name
      // The serviceNames array is set by the website for better provider matching
      let orderServiceNames = orderData.serviceNames || [];
      
      // Fallback: extract from items if serviceNames not present
      if (orderServiceNames.length === 0 && orderData.items) {
        orderServiceNames = orderData.items
          .map(item => item.name)
          .filter(name => name);
      }
      
      // If still no service names, check for single service field
      if (orderServiceNames.length === 0) {
        const singleService = orderData.serviceName || orderData.service;
        if (singleService) orderServiceNames = [singleService];
      }
      
      if (orderServiceNames.length === 0) {
        console.log(`⚠️ Order ${orderId} has no service names`);
        continue; // Skip to next order
      }
      
      console.log(`🔍 Checking order ${orderId}: [${orderServiceNames.join(', ')}] against provider [${myServiceNames.join(', ')}]`);
      
      // Check for match: any order service matches any provider service
      const isMatch = orderServiceNames.some(orderService => {
        const orderServiceLower = orderService.toLowerCase();
        return myServiceNames.some(providerService => {
          const providerServiceLower = providerService.toLowerCase();
          return providerServiceLower === orderServiceLower || 
                 providerServiceLower.includes(orderServiceLower) ||
                 orderServiceLower.includes(providerServiceLower);
        });
      });
      
      // Get first service name for display purposes
      const requestedService = orderServiceNames[0] || orderData.items?.[0]?.name || 'Service';
      
      if (isMatch) {
        console.log(`✅ Match found: [${orderServiceNames.join(', ')}] for order ${orderId}`);
        
        // Customer details are inside the address object!
        const addressObj = orderData.address || {};
        
        const customerDetails = {
          customerName: addressObj.fullName || orderData.fullName || orderData.name || orderData.customerName || 'Customer',
          customerPhone: addressObj.phone || orderData.phone || orderData.phoneNumber || orderData.mobile || 'Not provided',
          customerEmail: addressObj.email || orderData.email || 'Not provided',
          customerProfilePic: orderData.profilePicture || orderData.photoURL || null,
        };
        
        console.log(`👤 Customer details from address object:`, customerDetails);
        
        // Extract order details
        const item = orderData.items?.[0] || {};
        
        // Get scheduling info (date/time)
        const scheduling = orderData.scheduling || {};
        
        // Format order address (exclude customer name/phone/email from address string)
        let formattedAddress = 'Not provided';
        if (orderData.address && typeof orderData.address === 'object') {
          const addr = orderData.address;
          const parts = [
            addr.houseNumber,
            addr.streetAddress,
            addr.landmark,
            addr.city,
            addr.state,
            addr.pincode,
            addr.country
          ].filter(part => part && typeof part === 'string' && part.trim() !== '');
          if (parts.length > 0) formattedAddress = parts.join(', ');
        } else if (typeof orderData.address === 'string' && orderData.address) {
          formattedAddress = orderData.address;
        }
        
        // Get payment info - unified structure
        const payment = orderData.payment || {};
        const totalPrice = payment.total || payment.amount || orderData.totalPrice || item.price || 0;
        const paymentMethod = payment.method || orderData.paymentMethod || 'pas';
        const paymentStatus = payment.status || 'pending';
        const isPrepaid = paymentMethod === 'phonepe' && paymentStatus === 'completed';
        
        // Calculate amounts
        const amountPaid = orderData.amountPaid || (isPrepaid ? totalPrice : 0);
        const additionalTotal = orderData.additionalTotal || 0;
        const grandTotal = totalPrice + additionalTotal;
        const amountDue = orderData.amountDue || (grandTotal - amountPaid);
        
        const orderDetails = {
          id: orderId,
          orderId: orderId,
          ...orderData,
          
          // Service details
          name: requestedService,
          serviceName: requestedService,
          serviceNames: orderServiceNames, // All service names for this order
          servicePrice: item.price || 0,
          serviceAddons: item.addons || [],
          
          // Customer details (from fetched user data)
          ...customerDetails,
          
          // Booking details (from scheduling object)
          bookingDate: scheduling.date || orderData.date || 'Not scheduled',
          bookingTime: scheduling.time || orderData.time || 'Not scheduled',
          duration: item.duration || orderData.duration || '30 min',
          
          // Location
          address: formattedAddress,
          location: orderData.location || null,
          
          // Financial details - unified payment tracking
          totalPrice: totalPrice,
          additionalTotal: additionalTotal,
          grandTotal: grandTotal,
          amountPaid: amountPaid,
          amountDue: amountDue,
          estimatedEarnings: totalPrice, // 100% to provider - no commission
          
          // Payment info for display
          paymentMethod: paymentMethod,
          paymentStatus: paymentStatus,
          isPrepaid: isPrepaid,
          isPAS: paymentMethod === 'pas' || paymentMethod === 'Pay After Service',
          
          // Additional services added during service
          additionalServices: orderData.additionalServices || [],
          
          // Additional info
          notes: orderData.notes || orderData.specialInstructions || '',
          status: orderData.status || 'placed', // Default to 'placed' not 'pending'
          createdAt: orderData.createdAt,
        };
        
        console.log(`📦 Final order details for ${orderId}:`, {
          customerName: orderDetails.customerName,
          customerPhone: orderDetails.customerPhone,
          bookingDate: orderDetails.bookingDate,
          bookingTime: orderDetails.bookingTime,
          address: orderDetails.address,
          totalPrice: orderDetails.totalPrice,
        });
        
        matchingRequests.push(orderDetails);
      } else {
        console.log(`⏭️ No match: "${requestedService}" not in provider's list`);
      }
    }
    
    console.log('🎯 Matching requests:', matchingRequests.length);
    
    return { 
      success: true, 
      data: matchingRequests,
      count: matchingRequests.length
    };
    
  } catch (error) {
    console.error('❌ Error fetching matching requests:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Real-time listener for matching requests
 * Updates automatically when new orders arrive
 */
export const subscribeToMatchingRequests = (providerId, callback) => {
  try {
    console.log('🔔 Setting up real-time listener for provider:', providerId);
    
    // Listen to provider's services changes
    const providerRef = doc(db, 'serviceProviders', providerId);
    
    return onSnapshot(providerRef, async (providerSnap) => {
      if (!providerSnap.exists()) {
        callback({ success: false, error: 'Provider not found' });
        return;
      }
      
      // Fetch matching requests when provider data changes
      const result = await getMatchingRequests(providerId);
      callback(result);
    });
    
  } catch (error) {
    console.error('❌ Error setting up listener:', error);
    callback({ success: false, error: error.message });
    return () => {}; // Return empty unsubscribe function
  }
};

/**
 * Accept a service request
 * Marks the order as accepted and assigns to this provider
 */
export const acceptRequest = async (providerId, requestId) => {
  try {
    console.log('✅ Accepting request:', requestId, 'by provider:', providerId);
    
    const orderRef = doc(db, 'orders', requestId);
    const orderSnap = await getDoc(orderRef);
    
    if (!orderSnap.exists()) {
      return { success: false, error: 'Order not found' };
    }
    
    const orderData = orderSnap.data();
    
    // Check if already accepted by someone else
    if (orderData.acceptedBy && orderData.acceptedBy !== providerId) {
      console.log('⚠️ Order already accepted by another provider');
      return { 
        success: false, 
        error: 'This request has already been accepted by another provider' 
      };
    }
    
    // Get provider details for the customer notification
    const providerRef = doc(db, 'serviceProviders', providerId);
    const providerSnap = await getDoc(providerRef);
    const providerData = providerSnap.exists() ? providerSnap.data() : {};
    
    // Extract customer details properly
    const addressObj = orderData.address || {};
    const customerName = addressObj.fullName || orderData.fullName || orderData.customerName || 'Customer';
    const customerPhone = addressObj.phone || orderData.phone || orderData.customerPhone || '';
    const customerEmail = addressObj.email || orderData.email || orderData.customerEmail || '';
    
    // Update order status from "placed" to "confirmed"
    await updateDoc(orderRef, {
      status: 'confirmed',
      acceptedBy: providerId,
      acceptedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      providerName: providerData.name || providerData.fullName || 'Service Provider',
      providerPhone: providerData.phone || '',
      providerEmail: providerData.email || '',
      // Store customer info at root level for easy access
      customerName: customerName,
      customerPhone: customerPhone,
      customerEmail: customerEmail,
    });
    
    console.log('✅ Request accepted successfully - Status changed to confirmed');
    console.log('📝 Customer details stored:', { customerName, customerPhone, customerEmail });
    
    // Update provider's acceptedServices array in serviceProviders collection
    try {
      await updateDoc(providerRef, {
        acceptedServices: arrayUnion(requestId),
        updatedAt: serverTimestamp(),
      });
      console.log('✅ Added to provider acceptedServices array');
    } catch (providerError) {
      console.log('⚠️ Could not update provider acceptedServices:', providerError.message);
    }
    
    // Create notification for customer (if userInfo exists)
    if (orderData.userInfo) {
      try {
        await addDoc(collection(db, 'notifications'), {
          userId: orderData.userInfo,
          type: 'booking',
          title: 'Service Request Accepted! 🎉',
          message: `Your ${orderData.items?.[0]?.name || 'service'} request has been accepted by ${providerData.name || 'a provider'}. They will contact you soon!`,
          orderId: requestId,
          providerId: providerId,
          createdAt: serverTimestamp(),
          read: false,
        });
        console.log('✅ Customer notification created');
      } catch (notifError) {
        console.log('⚠️ Could not create notification:', notifError.message);
      }
    }
    
    return { 
      success: true, 
      message: 'Request accepted successfully! Customer will be notified.' 
    };
    
  } catch (error) {
    console.error('❌ Error accepting request:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Ignore a service request
 * Adds to provider's ignored list so they don't see it again
 */
export const ignoreRequest = async (providerId, requestId) => {
  try {
    console.log('🚫 Ignoring request:', requestId, 'by provider:', providerId);
    
    const providerRef = doc(db, 'serviceProviders', providerId);
    
    // Add to ignoredRequests array
    await updateDoc(providerRef, {
      ignoredRequests: arrayUnion(requestId),
      updatedAt: serverTimestamp(),
    });
    
    console.log('✅ Request ignored successfully');
    
    return { success: true, message: 'Request ignored' };
    
  } catch (error) {
    console.error('❌ Error ignoring request:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Un-ignore a request (in case provider changes mind)
 */
export const unignoreRequest = async (providerId, requestId) => {
  try {
    const providerRef = doc(db, 'serviceProviders', providerId);
    
    await updateDoc(providerRef, {
      ignoredRequests: arrayRemove(requestId),
      updatedAt: serverTimestamp(),
    });
    
    return { success: true, message: 'Request restored' };
    
  } catch (error) {
    console.error('❌ Error un-ignoring request:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Get request details by ID
 */
export const getRequestDetails = async (requestId) => {
  try {
    const orderRef = doc(db, 'orders', requestId);
    const orderSnap = await getDoc(orderRef);
    
    if (!orderSnap.exists()) {
      return { success: false, error: 'Request not found' };
    }
    
    return { success: true, data: { id: orderSnap.id, ...orderSnap.data() } };
    
  } catch (error) {
    console.error('❌ Error fetching request details:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Get provider's accepted requests
 */
export const getAcceptedRequests = async (providerId) => {
  try {
    const ordersRef = collection(db, 'orders');
    // Query for confirmed and in-progress orders accepted by this provider
    const q = query(
      ordersRef,
      where('acceptedBy', '==', providerId),
      where('status', 'in', ['confirmed', 'in-progress', 'accepted'])
    );
    
    const ordersSnapshot = await getDocs(q);
    
    console.log(`📦 Found ${ordersSnapshot.size} accepted orders for provider ${providerId}`);
    
    // Sort manually in JavaScript and add customer details
    const acceptedRequests = ordersSnapshot.docs
      .map(doc => {
        const orderData = doc.data();
        const addressObj = orderData.address || {};
        const item = orderData.items?.[0] || {};
        const scheduling = orderData.scheduling || {};
        
        // Format address
        let formattedAddress = 'Not provided';
        if (orderData.address && typeof orderData.address === 'object') {
          const addr = orderData.address;
          const parts = [
            addr.houseNumber,
            addr.streetAddress,
            addr.landmark,
            addr.city,
            addr.state,
            addr.pincode,
            addr.country
          ].filter(part => part && typeof part === 'string' && part.trim() !== '');
          if (parts.length > 0) formattedAddress = parts.join(', ');
        }
        
        return {
          id: doc.id,
          orderId: doc.id,
          ...orderData,
          // Customer details
          customerName: addressObj.fullName || orderData.fullName || 'Customer',
          customerPhone: addressObj.phone || orderData.phone || 'Not provided',
          customerEmail: addressObj.email || orderData.email || 'Not provided',
          // Service details
          name: item.name || orderData.serviceName || 'Service',
          serviceName: item.name || orderData.serviceName || 'Service',
          servicePrice: item.price || 0,
          serviceAddons: item.addons || [],
          // Booking details
          bookingDate: scheduling.date || orderData.date || 'Not scheduled',
          bookingTime: scheduling.time || orderData.time || 'Not scheduled',
          duration: item.duration || orderData.duration || '30 min',
          address: formattedAddress,
          totalPrice: orderData.payment?.total || orderData.totalPrice || item.price || 0,
        };
      })
      .sort((a, b) => {
        const aTime = a.acceptedAt?.seconds || 0;
        const bTime = b.acceptedAt?.seconds || 0;
        return bTime - aTime; // Newest first
      });
    
    return { success: true, data: acceptedRequests };
    
  } catch (error) {
    console.error('❌ Error fetching accepted requests:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Get provider's completed requests
 */
export const getCompletedRequests = async (providerId) => {
  try {
    const ordersRef = collection(db, 'orders');
    // Simplified query - removed orderBy to avoid index requirement
    const q = query(
      ordersRef,
      where('acceptedBy', '==', providerId),
      where('status', '==', 'completed')
    );
    
    const ordersSnapshot = await getDocs(q);
    
    console.log(`📦 Found ${ordersSnapshot.size} completed orders for provider ${providerId}`);
    
    // Sort manually in JavaScript and add customer details
    const completedRequests = ordersSnapshot.docs
      .map(doc => {
        const orderData = doc.data();
        const addressObj = orderData.address || {};
        const item = orderData.items?.[0] || {};
        const scheduling = orderData.scheduling || {};
        
        // Priority: root level > address object > defaults
        const customerName = orderData.customerName || addressObj.fullName || orderData.fullName || 'Unknown Customer';
        const customerPhone = orderData.customerPhone || addressObj.phone || orderData.phone || 'Not provided';
        const customerEmail = orderData.customerEmail || addressObj.email || orderData.email || 'Not provided';
        
        console.log(`📝 Order ${doc.id} customer:`, customerName);
        
        // Format address
        let formattedAddress = 'Not provided';
        if (orderData.address && typeof orderData.address === 'object') {
          const addr = orderData.address;
          const parts = [
            addr.houseNumber,
            addr.streetAddress,
            addr.landmark,
            addr.city,
            addr.state,
            addr.pincode,
            addr.country
          ].filter(part => part && typeof part === 'string' && part.trim() !== '');
          if (parts.length > 0) formattedAddress = parts.join(', ');
        }
        
        // Calculate total including additional services
        const addedServices = orderData.addedServices || [];
        const basePrice = item.price || orderData.servicePrice || 0;
        const additionalTotal = addedServices.reduce((sum, service) => {
          const servicePrice = service.price || 0;
          const quantity = service.quantity || 1;
          return sum + (servicePrice * quantity);
        }, 0);
        const finalTotal = basePrice + additionalTotal;
        
        return {
          id: doc.id,
          orderId: doc.id,
          ...orderData,
          // Customer details - prioritize root level
          customerName: customerName,
          customerPhone: customerPhone,
          customerEmail: customerEmail,
          // Service details
          name: item.name || orderData.serviceName || 'Service',
          serviceName: item.name || orderData.serviceName || 'Service',
          servicePrice: basePrice,
          serviceAddons: item.addons || [],
          // Additional services added during completion
          addedServices: addedServices,
          additionalServicesTotal: additionalTotal,
          // Booking details
          bookingDate: scheduling.date || orderData.date || 'Not scheduled',
          bookingTime: scheduling.time || orderData.time || 'Not scheduled',
          duration: item.duration || orderData.duration || '30 min',
          address: formattedAddress,
          // Use the final calculated total or fallback to payment data
          totalPrice: orderData.totalPrice || finalTotal || orderData.payment?.total || basePrice,
        };
      })
      .sort((a, b) => {
        const aTime = a.completedAt?.seconds || 0;
        const bTime = b.completedAt?.seconds || 0;
        return bTime - aTime; // Newest first
      });
    
    return { success: true, data: completedRequests };
    
  } catch (error) {
    console.error('❌ Error fetching completed requests:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Start job (change status to in_progress)
 */
export const startJob = async (requestId, providerId) => {
  try {
    console.log('▶️ Starting job:', requestId);
    
    const orderRef = doc(db, 'orders', requestId);
    const orderSnap = await getDoc(orderRef);
    
    if (!orderSnap.exists()) {
      return { success: false, error: 'Order not found' };
    }
    
    const orderData = orderSnap.data();
    
    // Update order status to in-progress
    await updateDoc(orderRef, {
      status: 'in-progress',
      startedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    
    console.log('✅ Job started successfully - Status changed to in-progress');
    
    // Update provider's stats
    if (providerId) {
      try {
        const providerRef = doc(db, 'serviceProviders', providerId);
        await updateDoc(providerRef, {
          activeServices: arrayUnion(requestId),
          updatedAt: serverTimestamp(),
        });
        console.log('✅ Added to provider activeServices array');
      } catch (providerError) {
        console.log('⚠️ Could not update provider activeServices:', providerError.message);
      }
    }
    
    // Notify customer
    if (orderData.userInfo) {
      try {
        await addDoc(collection(db, 'notifications'), {
          userId: orderData.userInfo,
          type: 'booking',
          title: 'Service Started! 🚀',
          message: `Your ${orderData.items?.[0]?.name || 'service'} has been started by the provider.`,
          orderId: requestId,
          providerId: providerId,
          createdAt: serverTimestamp(),
          read: false,
        });
        console.log('✅ Service started notification sent to customer');
      } catch (notifError) {
        console.log('⚠️ Could not create notification:', notifError.message);
      }
    }
    
    return { success: true, message: 'Job started successfully!' };
    
  } catch (error) {
    console.error('❌ Error starting job:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Complete job
 */
export const completeJob = async (requestId, providerId) => {
  try {
    console.log('✅ Completing job:', requestId);
    
    const orderRef = doc(db, 'orders', requestId);
    const orderSnap = await getDoc(orderRef);
    
    if (!orderSnap.exists()) {
      return { success: false, error: 'Order not found' };
    }
    
    const orderData = orderSnap.data();
    
    // Extract customer details properly
    const addressObj = orderData.address || {};
    const customerName = orderData.customerName || addressObj.fullName || orderData.fullName || 'Customer';
    const customerPhone = orderData.customerPhone || addressObj.phone || orderData.phone || '';
    const customerEmail = orderData.customerEmail || addressObj.email || orderData.email || '';
    
    // Update order status to completed
    await updateDoc(orderRef, {
      status: 'completed',
      completedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      // Ensure customer details are stored at root level
      customerName: customerName,
      customerPhone: customerPhone,
      customerEmail: customerEmail,
    });
    
    console.log('✅ Job completed successfully - Status changed to completed');
    console.log('📝 Customer details stored:', { customerName, customerPhone, customerEmail });
    
    // Update provider stats
    if (providerId) {
      try {
        const providerRef = doc(db, 'serviceProviders', providerId);
        const providerSnap = await getDoc(providerRef);
        const providerData = providerSnap.exists() ? providerSnap.data() : {};
        
        // Calculate earnings (100% - no commission)
        const totalPrice = orderData.payment?.total || orderData.totalPrice || 0;
        const providerEarning = totalPrice; // Partner keeps 100%
        const currentEarnings = providerData.totalEarnings || 0;
        const currentCompleted = providerData.completedJobs || 0;
        
        await updateDoc(providerRef, {
          completedServices: arrayUnion(requestId),
          completedJobs: currentCompleted + 1,
          totalEarnings: currentEarnings + providerEarning,
          // Remove from active and accepted arrays
          activeServices: providerData.activeServices?.filter(id => id !== requestId) || [],
          acceptedServices: providerData.acceptedServices?.filter(id => id !== requestId) || [],
          updatedAt: serverTimestamp(),
        });
        
        console.log(`✅ Provider stats updated - Completed: ${currentCompleted + 1}, Earnings: ₹${currentEarnings + providerEarning}`);
      } catch (providerError) {
        console.log('⚠️ Could not update provider stats:', providerError.message);
      }
    }
    
    // Create notification for customer
    if (orderData.userInfo) {
      try {
        await addDoc(collection(db, 'notifications'), {
          userId: orderData.userInfo,
          type: 'booking',
          title: 'Service Completed! 🎉',
          message: `Your ${orderData.items?.[0]?.name || 'service'} has been completed successfully!`,
          orderId: requestId,
          providerId: providerId,
          createdAt: serverTimestamp(),
          read: false,
        });
        console.log('✅ Service completed notification sent to customer');
      } catch (notifError) {
        console.log('⚠️ Could not create notification:', notifError.message);
      }
    }
    
    return { success: true, message: 'Service completed successfully!' };
    
  } catch (error) {
    console.error('❌ Error completing job:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Get provider statistics
 *//**
 * Create notification (helper function)
 */
const createNotification = async (notificationData) => {
  try {
    await addDoc(collection(db, 'notifications'), {
      ...notificationData,
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.error('⚠️ Error creating notification:', error);
    // Don't throw error, notification is not critical
  }
};

/**
 * Get statistics for dashboard
 */
export const getProviderStats = async (providerId) => {
  try {
    // Get total requests (accepted)
    const acceptedResult = await getAcceptedRequests(providerId);
    const completedResult = await getCompletedRequests(providerId);
    
    const totalActive = acceptedResult.success ? acceptedResult.data.length : 0;
    const totalCompleted = completedResult.success ? completedResult.data.length : 0;
    
    // Calculate actual earnings from completed orders (100% - no commission)
    let totalEarnings = 0;
    if (completedResult.success && completedResult.data) {
      totalEarnings = completedResult.data.reduce((sum, order) => {
        const orderAmount = order.totalPrice || order.payment?.total || 0;
        return sum + orderAmount;
      }, 0);
    }
    
    console.log('📊 Provider Stats - Total Earnings from completed orders:', totalEarnings);
    
    return {
      success: true,
      data: {
        activeRequests: totalActive,
        completedRequests: totalCompleted,
        totalEarnings: totalEarnings, // Real-time calculation
      }
    };
    
  } catch (error) {
    console.error('❌ Error fetching provider stats:', error);
    return { success: false, error: error.message };
  }
};

export default {
  getMatchingRequests,
  subscribeToMatchingRequests,
  acceptRequest,
  ignoreRequest,
  unignoreRequest,
  getRequestDetails,
  getAcceptedRequests,
  getCompletedRequests,
  startJob,
  completeJob,
  getProviderStats,
};
