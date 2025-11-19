/**
 * Feedback Service
 * Handles customer and platform feedback operations
 */

import { db } from '../config/firebase';
import { collection, query, where, getDocs, orderBy, limit } from 'firebase/firestore';

/**
 * Get customer's average rating from provider feedbacks
 * @param {string} customerId - Customer ID
 * @returns {Promise<{averageRating: number, totalRatings: number}>}
 */
export const getCustomerAverageRating = async (customerId) => {
  try {
    if (!customerId) {
      return { averageRating: 0, totalRatings: 0 };
    }

    const feedbacksRef = collection(db, 'customerFeedbacks');
    const q = query(
      feedbacksRef,
      where('customerId', '==', customerId)
    );

    const querySnapshot = await getDocs(q);
    
    if (querySnapshot.empty) {
      return { averageRating: 0, totalRatings: 0 };
    }

    let totalRating = 0;
    let count = 0;

    querySnapshot.forEach((doc) => {
      const data = doc.data();
      if (data.rating && typeof data.rating === 'number') {
        totalRating += data.rating;
        count++;
      }
    });

    const averageRating = count > 0 ? (totalRating / count) : 0;

    return {
      averageRating: parseFloat(averageRating.toFixed(1)),
      totalRatings: count,
    };

  } catch (error) {
    console.error('Error fetching customer rating:', error);
    return { averageRating: 0, totalRatings: 0 };
  }
};

/**
 * Get provider's average rating from customer feedbacks
 * (Future use - if customers rate providers)
 * @param {string} providerId - Provider ID
 * @returns {Promise<{averageRating: number, totalRatings: number}>}
 */
export const getProviderAverageRating = async (providerId) => {
  try {
    if (!providerId) {
      return { averageRating: 0, totalRatings: 0 };
    }

    // This would be used if customers rate providers
    // Currently providers rate customers
    const feedbacksRef = collection(db, 'providerFeedbacks');
    const q = query(
      feedbacksRef,
      where('providerId', '==', providerId)
    );

    const querySnapshot = await getDocs(q);
    
    if (querySnapshot.empty) {
      return { averageRating: 0, totalRatings: 0 };
    }

    let totalRating = 0;
    let count = 0;

    querySnapshot.forEach((doc) => {
      const data = doc.data();
      if (data.rating && typeof data.rating === 'number') {
        totalRating += data.rating;
        count++;
      }
    });

    const averageRating = count > 0 ? (totalRating / count) : 0;

    return {
      averageRating: parseFloat(averageRating.toFixed(1)),
      totalRatings: count,
    };

  } catch (error) {
    console.error('Error fetching provider rating:', error);
    return { averageRating: 0, totalRatings: 0 };
  }
};

/**
 * Get recent feedbacks for a customer
 * @param {string} customerId - Customer ID
 * @param {number} limitCount - Number of recent feedbacks to fetch
 * @returns {Promise<Array>}
 */
export const getRecentCustomerFeedbacks = async (customerId, limitCount = 5) => {
  try {
    if (!customerId) {
      return [];
    }

    const feedbacksRef = collection(db, 'customerFeedbacks');
    const q = query(
      feedbacksRef,
      where('customerId', '==', customerId),
      orderBy('createdAt', 'desc'),
      limit(limitCount)
    );

    const querySnapshot = await getDocs(q);
    const feedbacks = [];

    querySnapshot.forEach((doc) => {
      feedbacks.push({
        id: doc.id,
        ...doc.data(),
      });
    });

    return feedbacks;

  } catch (error) {
    console.error('Error fetching recent customer feedbacks:', error);
    return [];
  }
};

/**
 * Get all platform feedbacks (for admin analysis)
 * @param {number} limitCount - Number of feedbacks to fetch
 * @returns {Promise<Array>}
 */
export const getPlatformFeedbacks = async (limitCount = 50) => {
  try {
    const feedbacksRef = collection(db, 'platformFeedbacks');
    const q = query(
      feedbacksRef,
      orderBy('createdAt', 'desc'),
      limit(limitCount)
    );

    const querySnapshot = await getDocs(q);
    const feedbacks = [];

    querySnapshot.forEach((doc) => {
      feedbacks.push({
        id: doc.id,
        ...doc.data(),
      });
    });

    return feedbacks;

  } catch (error) {
    console.error('Error fetching platform feedbacks:', error);
    return [];
  }
};

export default {
  getCustomerAverageRating,
  getProviderAverageRating,
  getRecentCustomerFeedbacks,
  getPlatformFeedbacks,
};
