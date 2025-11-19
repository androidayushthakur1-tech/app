// Wallet/Earnings Screen
// Comprehensive earnings management with balance, transactions, and withdrawals

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  StatusBar,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS, GRADIENTS } from '../constants/theme';
import { auth, db } from '../config/firebase';
import { doc, getDoc, collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { getCompletedRequests } from '../services/requestService';

const { width } = Dimensions.get('window');

const WalletScreen = ({ navigation }) => {
  const [selectedFilter, setSelectedFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [transactions, setTransactions] = useState([]);
  const [walletData, setWalletData] = useState({
    totalBalance: 0,
    pendingAmount: 0,
    thisMonthEarnings: 0,
    totalIncome: 0,
    totalWithdrawals: 0,
    completedJobs: 0,
  });

  useEffect(() => {
    loadWalletData();
  }, []);

  const loadWalletData = async () => {
    try {
      const user = auth.currentUser;
      if (!user) {
        setLoading(false);
        return;
      }

      // Get provider data
      const providerRef = doc(db, 'serviceProviders', user.uid);
      const providerSnap = await getDoc(providerRef);
      
      if (!providerSnap.exists()) {
        setLoading(false);
        return;
      }

      const providerData = providerSnap.data();
      
      // Get completed requests for transactions
      const completedResult = await getCompletedRequests(user.uid);
      const completedOrders = completedResult.success ? (completedResult.data || []) : [];

      // Build transactions from completed orders
      const transactionsList = [];
      let totalIncome = 0;

      completedOrders.forEach((order) => {
        const orderAmount = order.totalPrice || order.payment?.total || 0;
        const providerEarning = orderAmount; // 100% to provider - no commission
        
        totalIncome += providerEarning;

        transactionsList.push({
          id: order.id,
          type: 'credit',
          title: order.serviceName || order.name || 'Service',
          customer: order.customerName || 'Customer',
          amount: providerEarning,
          date: order.completedAt?.toDate ? order.completedAt.toDate().toLocaleDateString('en-IN') : 'N/A',
          time: order.completedAt?.toDate ? order.completedAt.toDate().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : 'N/A',
          status: 'completed',
          timestamp: order.completedAt?.toDate ? order.completedAt.toDate() : new Date(0),
          // Complete order details
          orderDetails: order,
        });
      });

      // Sort by date (newest first)
      transactionsList.sort((a, b) => b.timestamp - a.timestamp);

      // Calculate this month's earnings
      const now = new Date();
      const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const thisMonthEarnings = transactionsList
        .filter(t => t.timestamp >= thisMonthStart && t.type === 'credit')
        .reduce((sum, t) => sum + t.amount, 0);

      console.log('📊 Wallet Calculations:');
      console.log('- Total Income from completed orders:', totalIncome);
      console.log('- This month start:', thisMonthStart.toLocaleDateString());
      console.log('- This month earnings:', thisMonthEarnings);
      console.log('- Completed jobs:', completedOrders.length);

      // Get withdrawals from provider data
      const totalWithdrawals = providerData.totalWithdrawals || 0;
      const pendingAmount = providerData.pendingEarnings || 0;
      
      // Use actual calculated income instead of stored totalEarnings
      // This ensures accuracy even if Firebase data is outdated
      const balance = totalIncome - totalWithdrawals;

      setWalletData({
        totalBalance: balance,
        pendingAmount: pendingAmount,
        thisMonthEarnings: thisMonthEarnings,
        totalIncome: totalIncome, // Use calculated income
        totalWithdrawals: totalWithdrawals,
        completedJobs: completedOrders.length,
      });

      setTransactions(transactionsList);

    } catch (error) {
      console.error('Error loading wallet data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadWalletData();
  };

  const filterButtons = [
    { id: 'all', label: 'All' },
    { id: 'credit', label: 'Income' },
    { id: 'debit', label: 'Withdrawals' },
  ];

  const filteredTransactions = selectedFilter === 'all'
    ? transactions
    : transactions.filter(t => t.type === selectedFilter);

  if (loading) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.header}>
          <Text style={styles.headerTitle}>My Wallet</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading wallet data...</Text>
        </View>
      </View>
    );
  }

  const renderBalanceCard = () => (
    <LinearGradient
      colors={GRADIENTS.primary}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.balanceCard}
    >
      <View style={styles.balanceHeader}>
        <View>
          <Text style={styles.balanceLabel}>Total Balance</Text>
          <Text style={styles.balanceAmount}>₹{walletData.totalBalance.toLocaleString()}</Text>
        </View>
        <TouchableOpacity style={styles.walletIconContainer}>
          <Ionicons name="wallet" size={32} color={COLORS.white} />
        </TouchableOpacity>
      </View>

      <View style={styles.balanceFooter}>
        <View style={styles.balanceInfo}>
          <Ionicons name="briefcase-outline" size={16} color={COLORS.white} />
          <Text style={styles.balanceInfoText}>Jobs: {walletData.completedJobs}</Text>
        </View>
        <View style={styles.balanceInfo}>
          <Ionicons name="trending-up" size={16} color={COLORS.white} />
          <Text style={styles.balanceInfoText}>This month: ₹{walletData.thisMonthEarnings.toLocaleString()}</Text>
        </View>
      </View>

      <View style={styles.withdrawalNotice}>
        <Ionicons name="information-circle-outline" size={18} color="rgba(255,255,255,0.9)" />
        <Text style={styles.withdrawalNoticeText}>
          Money not available for withdrawal yet
        </Text>
      </View>
    </LinearGradient>
  );

  const renderStatsCards = () => (
    <View style={styles.statsContainer}>
      <View style={[styles.statCard, { backgroundColor: COLORS.successLight }]}>
        <View style={[styles.statIconContainer, { backgroundColor: COLORS.success }]}>
          <Ionicons name="arrow-down" size={20} color={COLORS.white} />
        </View>
        <Text style={styles.statLabel}>Total Income</Text>
        <Text style={[styles.statValue, { color: COLORS.success }]}>
          ₹{walletData.totalIncome.toLocaleString()}
        </Text>
      </View>

      <View style={[styles.statCard, { backgroundColor: COLORS.warningLight }]}>
        <View style={[styles.statIconContainer, { backgroundColor: COLORS.warning }]}>
          <Ionicons name="arrow-up" size={20} color={COLORS.white} />
        </View>
        <Text style={styles.statLabel}>Withdrawals</Text>
        <Text style={[styles.statValue, { color: COLORS.warning }]}>
          ₹{walletData.totalWithdrawals.toLocaleString()}
        </Text>
      </View>
    </View>
  );

  const renderFilterButtons = () => (
    <View style={styles.filterContainer}>
      {filterButtons.map((filter) => (
        <TouchableOpacity
          key={filter.id}
          style={[
            styles.filterButton,
            selectedFilter === filter.id && styles.filterButtonActive,
          ]}
          onPress={() => setSelectedFilter(filter.id)}
        >
          <Text
            style={[
              styles.filterButtonText,
              selectedFilter === filter.id && styles.filterButtonTextActive,
            ]}
          >
            {filter.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  const renderTransactionItem = (transaction) => {
    const isCredit = transaction.type === 'credit';
    
    return (
      <TouchableOpacity 
        key={transaction.id} 
        style={styles.transactionCard}
        onPress={() => {
          // Navigate to completed details with full order info
          if (transaction.orderDetails) {
            navigation.navigate('CompletedDetails', { 
              booking: transaction.orderDetails
            });
          }
        }}
      >
        <View
          style={[
            styles.transactionIcon,
            { backgroundColor: isCredit ? COLORS.successLight : COLORS.warningLight },
          ]}
        >
          <Ionicons
            name={isCredit ? 'arrow-down' : 'arrow-up'}
            size={20}
            color={isCredit ? COLORS.success : COLORS.warning}
          />
        </View>

        <View style={styles.transactionDetails}>
          <Text style={styles.transactionTitle}>{transaction.title}</Text>
          <Text style={styles.transactionCustomer}>{transaction.customer}</Text>
          <Text style={styles.transactionDate}>
            {transaction.date} • {transaction.time}
          </Text>
        </View>

        <View style={styles.transactionRight}>
          <Text
            style={[
              styles.transactionAmount,
              { color: isCredit ? COLORS.success : COLORS.warning },
            ]}
          >
            {isCredit ? '+' : '-'}₹{transaction.amount.toLocaleString()}
          </Text>
          <View
            style={[
              styles.statusBadge,
              { backgroundColor: COLORS.successLight },
            ]}
          >
            <Text style={[styles.statusText, { color: COLORS.success }]}>
              {transaction.status}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#667eea" translucent={false} />
      
      {/* Header */}
      <LinearGradient
        colors={['#667eea', '#764ba2']}
        style={styles.header}
      >
        <Text style={styles.headerTitle}>My Wallet</Text>
      </LinearGradient>

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
      >
        {/* Balance Card */}
        {renderBalanceCard()}

        {/* Stats Cards */}
        {renderStatsCards()}

        {/* Transaction History */}
        <View style={styles.historySection}>
          <View style={styles.historySectionHeader}>
            <Text style={styles.sectionTitle}>Transaction History</Text>
            <TouchableOpacity>
              <Text style={styles.seeAllText}>See All</Text>
            </TouchableOpacity>
          </View>

          {/* Filter Buttons */}
          {renderFilterButtons()}

          {/* Transactions List */}
          <View style={styles.transactionsList}>
            {filteredTransactions.length > 0 ? (
              filteredTransactions.map((transaction) =>
                renderTransactionItem(transaction)
              )
            ) : (
              <View style={styles.emptyState}>
                <Ionicons name="receipt-outline" size={64} color={COLORS.gray300} />
                <Text style={styles.emptyStateText}>No transactions yet</Text>
                <Text style={styles.emptyStateSubtext}>
                  Complete services to see your earnings here
                </Text>
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    paddingTop: Platform.OS === 'ios' ? 50 : StatusBar.currentHeight || 40,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  historyButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  loadingText: {
    marginTop: SPACING.md,
    fontSize: TYPOGRAPHY.body1,
    color: COLORS.textSecondary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  balanceCard: {
    margin: SPACING.lg,
    padding: SPACING.xl,
    borderRadius: BORDER_RADIUS.xl,
    ...SHADOWS.large,
  },
  balanceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.xl,
  },
  balanceLabel: {
    fontSize: TYPOGRAPHY.body2,
    fontWeight: '500',
    color: COLORS.white,
    opacity: 0.9,
    marginBottom: SPACING.xs,
  },
  balanceAmount: {
    fontSize: 36,
    fontWeight: '800',
    color: COLORS.white,
  },
  walletIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  balanceFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.lg,
  },
  balanceInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  balanceInfoText: {
    fontSize: TYPOGRAPHY.body3,
    fontWeight: '500',
    color: COLORS.white,
    marginLeft: SPACING.xs,
    opacity: 0.9,
  },
  withdrawalNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    marginTop: SPACING.md,
    gap: SPACING.xs,
  },
  withdrawalNoticeText: {
    fontSize: TYPOGRAPHY.body3,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.95)',
  },
  withdrawButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    marginTop: SPACING.sm,
  },
  withdrawButtonText: {
    fontSize: TYPOGRAPHY.button,
    fontWeight: '700',
    color: COLORS.primary,
    marginRight: SPACING.xs,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    marginBottom: SPACING.lg,
  },
  statCard: {
    flex: 1,
    padding: SPACING.lg,
    borderRadius: BORDER_RADIUS.lg,
    marginHorizontal: SPACING.xs,
  },
  statIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  statLabel: {
    fontSize: TYPOGRAPHY.body3,
    fontWeight: '500',
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
  },
  statValue: {
    fontSize: TYPOGRAPHY.h4,
    fontWeight: '700',
  },
  historySection: {
    paddingHorizontal: SPACING.lg,
  },
  historySectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  sectionTitle: {
    fontSize: TYPOGRAPHY.h5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  seeAllText: {
    fontSize: TYPOGRAPHY.body2,
    fontWeight: '600',
    color: COLORS.primary,
  },
  filterContainer: {
    flexDirection: 'row',
    marginBottom: SPACING.lg,
  },
  filterButton: {
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: COLORS.gray100,
    marginRight: SPACING.sm,
  },
  filterButtonActive: {
    backgroundColor: COLORS.primary,
  },
  filterButtonText: {
    fontSize: TYPOGRAPHY.body2,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  filterButtonTextActive: {
    color: COLORS.white,
  },
  transactionsList: {
    gap: SPACING.md,
  },
  transactionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    padding: SPACING.lg,
    borderRadius: BORDER_RADIUS.lg,
    ...SHADOWS.card,
  },
  transactionIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  transactionDetails: {
    flex: 1,
  },
  transactionTitle: {
    fontSize: TYPOGRAPHY.body1,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  transactionCustomer: {
    fontSize: TYPOGRAPHY.body3,
    fontWeight: '400',
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  transactionDate: {
    fontSize: TYPOGRAPHY.body3,
    fontWeight: '400',
    color: COLORS.textTertiary,
  },
  transactionRight: {
    alignItems: 'flex-end',
  },
  transactionAmount: {
    fontSize: TYPOGRAPHY.h6,
    fontWeight: '700',
    marginBottom: SPACING.xs,
  },
  statusBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: BORDER_RADIUS.badge,
  },
  statusText: {
    fontSize: TYPOGRAPHY.caption,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyStateText: {
    fontSize: TYPOGRAPHY.body1,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: SPACING.md,
  },
  emptyStateSubtext: {
    fontSize: TYPOGRAPHY.body2,
    color: COLORS.textTertiary,
    marginTop: SPACING.xs,
    textAlign: 'center',
  },
});

export default WalletScreen;
