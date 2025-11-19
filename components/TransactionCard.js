// TransactionCard Component
// Displays a wallet transaction with type (credit/debit), amount, and details

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const TransactionCard = ({ transaction }) => {
  const isCredit = transaction.type === 'credit';

  return (
    <View style={styles.card}>
      <View style={styles.leftSection}>
        <View style={[styles.iconContainer, { backgroundColor: isCredit ? '#E8F5E9' : '#FFEBEE' }]}>
          <Ionicons 
            name={isCredit ? 'arrow-down-outline' : 'arrow-up-outline'} 
            size={24} 
            color={isCredit ? '#4CAF50' : '#f44336'} 
          />
        </View>
        <View style={styles.detailsContainer}>
          <Text style={styles.description}>{transaction.description}</Text>
          <Text style={styles.dateTime}>{transaction.date} • {transaction.time}</Text>
          {transaction.customerName && (
            <Text style={styles.customerName}>Customer: {transaction.customerName}</Text>
          )}
        </View>
      </View>
      <View style={styles.rightSection}>
        <Text style={[styles.amount, { color: isCredit ? '#4CAF50' : '#f44336' }]}>
          {isCredit ? '+' : '-'}₹{transaction.amount}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  detailsContainer: {
    flex: 1,
  },
  description: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  dateTime: {
    fontSize: 13,
    color: '#999',
    marginBottom: 2,
  },
  customerName: {
    fontSize: 13,
    color: '#666',
    fontStyle: 'italic',
  },
  rightSection: {
    marginLeft: 12,
  },
  amount: {
    fontSize: 18,
    fontWeight: 'bold',
  },
});

export default TransactionCard;
