import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  Bell,
  Database,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Sun,
  Users,
} from 'lucide-react-native';
import { useApp } from '@/context/AppContext';
import type { BillingRecord, ConsumerModel } from '@/types';
import { supabase } from '@/utils/supabase';
import { compareMeterNumbers } from '@/utils/recordSorting';

const PAGE_SIZE = 20;
const currentMonthLabel = () => {
  const now = new Date();
  return `${now.toLocaleString('en-US', { month: 'short' })}-${String(now.getFullYear()).slice(-2)}`;
};
const money = (value: number) => `Rs. ${Math.round(value).toLocaleString('en-PK')}`;

type HomeRow = {
  consumer: ConsumerModel;
  bill?: BillingRecord;
  units: number;
  total: number;
  remaining: number;
  status: string;
};

export default function AdminHomeScreen() {
  const router = useRouter();
  const { consumers, billingRecords, isOnline, isLoading, refreshData, isDarkMode, toggleTheme } =
    useApp();
  const [search, setSearch] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [page, setPage] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [pendingRequests, setPendingRequests] = useState(0);

  React.useEffect(() => {
    if (!isOnline) return;
    void supabase
      .from('access_requests')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending')
      .then(({ count }) => setPendingRequests(count ?? 0));
  }, [isOnline]);

  const currentBills = useMemo(() => {
    const label = currentMonthLabel();
    return billingRecords.filter((bill) => bill.monthYear === label);
  }, [billingRecords]);
  const billByConsumer = useMemo(() => {
    const map = new Map<string, BillingRecord>();
    for (const bill of currentBills) map.set(bill.consumerId, bill);
    return map;
  }, [currentBills]);

  const allRows = useMemo<HomeRow[]>(
    () =>
      consumers
        .filter((consumer) => showInactive || consumer.isActive)
        .sort((a, b) => compareMeterNumbers(a.meterNumber, b.meterNumber))
        .map((consumer) => {
          const bill = billByConsumer.get(consumer.id);
          const total = bill?.totalRupees ?? 0;
          const remaining = Math.max(0, total - (bill?.receivingAmount ?? 0));
          return {
            consumer,
            bill,
            units: bill?.unitsConsumed ?? 0,
            total,
            remaining,
            status: !bill
              ? 'Not billed'
              : remaining <= 0
                ? 'Paid'
                : bill.receivingAmount > 0
                  ? 'Partial'
                  : 'Unpaid',
          };
        }),
    [consumers, showInactive, billByConsumer]
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allRows;
    return allRows.filter((row) =>
      [row.consumer.fullName, row.consumer.meterNumber, row.consumer.serialNumber].some((value) =>
        value.toLowerCase().includes(q)
      )
    );
  }, [allRows, search]);
  const visibleRows = filteredRows.slice(0, (page + 1) * PAGE_SIZE);

  const totals = useMemo(
    () =>
      currentBills.reduce(
        (acc, bill) => {
          acc.billed += bill.totalRupees;
          acc.received += bill.receivingAmount;
          acc.remaining += Math.max(0, bill.totalRupees - bill.receivingAmount);
          if (bill.totalRupees - bill.receivingAmount > 0) acc.outstandingBills += 1;
          return acc;
        },
        { billed: 0, received: 0, remaining: 0, outstandingBills: 0 }
      ),
    [currentBills]
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshData(true);
    } catch (error) {
      Alert.alert(
        'Refresh failed',
        error instanceof Error ? error.message : 'Unable to refresh data.'
      );
    } finally {
      setRefreshing(false);
    }
  }, [refreshData]);

  const renderRow = ({ item }: { item: HomeRow }) => (
    <Pressable
      onPress={() =>
        router.push({
          pathname: '/(admin)/(tabs)/database',
          params: { consumerId: item.consumer.id },
        })
      }
      className="border-border bg-surface mb-2 rounded-2xl border px-3 py-3">
      <View className="flex-row items-center">
        <View className="flex-1 pr-2">
          <Text numberOfLines={1} className="text-text text-sm font-bold">
            {item.consumer.fullName}
          </Text>
          <Text className="text-text-muted mt-1 text-[10px]">
            Meter {item.consumer.meterNumber}
          </Text>
        </View>
        <View className="w-[20%]">
          <Text className="text-text-muted text-[9px]">UNITS</Text>
          <Text className="text-text mt-1 text-sm font-semibold">
            {item.units.toLocaleString('en-PK')}
          </Text>
        </View>
        <View className="w-[30%]">
          <Text className="text-text-muted text-[9px]">TOTAL BILL</Text>
          <Text className="text-text mt-1 text-sm font-semibold">{money(item.total)}</Text>
        </View>
        <View className="w-[19%] items-end">
          <Text
            className={`rounded-full px-2 py-1 text-[9px] font-bold ${item.status === 'Paid' ? 'bg-success-bg text-success' : item.status === 'Partial' ? 'bg-warning-bg text-warning' : 'bg-background text-text-secondary'}`}>
            {item.status}
          </Text>
        </View>
      </View>
      {item.consumer.isActive ? null : (
        <Text className="text-warning mt-2 text-[10px] font-semibold">INACTIVE CONSUMER</Text>
      )}
    </Pressable>
  );

  return (
    <View className="bg-background flex-1">
      <View className="px-4 pt-5 pb-3">
        <View className="mb-4 flex-row items-center justify-between">
          <View>
            <Text className="text-tertiary text-xs font-semibold tracking-widest uppercase">
              NEAR POWER · ADMIN
            </Text>
            <Text className="text-text mt-1 text-2xl font-bold">Dashboard</Text>
            <Text className="text-text-muted mt-1 text-xs">
              {currentMonthLabel()} billing overview
            </Text>
          </View>
          <View className="flex-row gap-2">
            <Pressable
              onPress={toggleTheme}
              accessibilityRole="button"
              accessibilityLabel={isDarkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className="border-border bg-surface h-10 w-10 items-center justify-center rounded-xl border">
              {isDarkMode ? (
                <Sun size={18} color={isDarkMode ? '#E9D9EC' : '#62446A'} />
              ) : (
                <Moon size={18} color="#62446A" />
              )}
            </Pressable>
            <Pressable
              onPress={() => router.push('/(admin)/requests')}
              className="border-border bg-surface h-10 w-10 items-center justify-center rounded-xl border">
              <Bell size={18} color="#8A6B8F" />
              {pendingRequests > 0 ? (
                <View className="bg-danger absolute -top-1 -right-1 min-w-4 rounded-full px-1">
                  <Text className="text-center text-[9px] font-bold text-white">
                    {pendingRequests > 9 ? '9+' : pendingRequests}
                  </Text>
                </View>
              ) : null}
            </Pressable>
            <Pressable
              onPress={refresh}
              className="border-border bg-surface h-10 w-10 items-center justify-center rounded-xl border">
              <RefreshCw size={17} color="#8A6B8F" />
            </Pressable>
          </View>
        </View>
        <View className="bg-hero border-border-strong rounded-3xl p-4">
          <Text className="text-on-hero text-xs font-semibold tracking-widest uppercase opacity-85">
            CURRENT-MONTH · BILLING
          </Text>
          <Text className="text-on-hero mt-2 text-3xl font-bold">{money(totals.billed)}</Text>
          <View className="mt-4 flex-row gap-2">
            <View className="bg-hero-overlay flex-1 rounded-2xl p-3">
              <Text className="text-on-hero text-[10px] opacity-85">REMAINING</Text>
              <Text className="text-on-hero mt-1 text-base font-bold">
                {money(totals.remaining)}
              </Text>
            </View>
            <View className="bg-hero-overlay flex-1 rounded-2xl p-3">
              <Text className="text-on-hero text-[10px] opacity-85">RECEIVED</Text>
              <Text className="text-on-hero mt-1 text-base font-bold">
                {money(totals.received)}
              </Text>
            </View>
          </View>
          <View className="mt-3 flex-row items-center justify-between">
            <Text className="text-on-hero text-xs opacity-90">
              {currentBills.length} bills · {totals.outstandingBills} with balance
            </Text>
            <Text className="text-on-hero text-xs font-semibold">
              {consumers.filter((c) => c.isActive).length} Active consumers
            </Text>
          </View>
        </View>
      </View>
      <View className="px-4 pb-2">
        <View className="border-input-border bg-input mb-2 h-11 flex-row items-center rounded-xl border px-3">
          <Search size={16} color="#897F85" />
          <TextInput
            value={search}
            onChangeText={(value) => {
              setSearch(value);
              setPage(0);
            }}
            placeholder="Search name, meter or serial"
            placeholderTextColor="#897F85"
            className="text-text ml-2 flex-1 text-sm"
          />
        </View>
        <View className="border-border bg-surface flex-row items-center justify-between rounded-xl border px-3 py-2">
          <View className="flex-row items-center gap-2">
            <Users size={16} color="#8A6B8F" />
            <Text className="text-text text-xs font-semibold">Show inactive consumers</Text>
          </View>
          <Switch
            value={showInactive}
            onValueChange={(value) => {
              setShowInactive(value);
              setPage(0);
            }}
          />
        </View>
        <View className="mt-3 flex-row items-center justify-between">
          <Text className="text-text text-sm font-bold">
            Consumers <Text className="text-text-muted font-normal">· {filteredRows.length}</Text>
          </Text>
          <Text className="text-text-muted text-[10px]">Sorted by meter number</Text>
        </View>
        <View className="mt-2 flex-row px-3">
          <Text className="text-text-muted flex-1 text-[9px] font-bold">CONSUMER NAME</Text>
          <Text className="text-text-muted w-[24%] text-[9px] font-bold">UNITS</Text>
          <Text className="text-text-muted w-[30%] text-[9px] font-bold">TOTAL BILL</Text>
          <Text className="text-text-muted w-[18%] text-[9px] font-bold">STATUS</Text>
        </View>
      </View>
      {isLoading && !consumers.length ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator />
        </View>
      ) : (
        <FlatList
          data={visibleRows}
          keyExtractor={(item) => item.consumer.id}
          renderItem={({ item }) => <View className="px-4">{renderRow({ item })}</View>}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
          onEndReached={() => {
            if (visibleRows.length < filteredRows.length) setPage((value) => value + 1);
          }}
          onEndReachedThreshold={0.4}
          contentContainerStyle={{ paddingBottom: 120, paddingHorizontal: 0 }}
          ListEmptyComponent={
            <Text className="text-text-muted px-4 py-8 text-center text-sm">
              No consumers match this filter.
            </Text>
          }
        />
      )}
    </View>
  );
}
