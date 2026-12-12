import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { Sidebar } from '@/components/side-menu';
import { LoadingState } from '@/components/ui/states';
import { useResource } from '@/hooks/use-resource';
import { useStackOptions } from '@/hooks/use-stack-options';
import { useWideLayout } from '@/hooks/use-wide-layout';
import { api, ApiError } from '@/lib/api';
import { BusinessContext } from '@/lib/business';
import { useT } from '@/lib/i18n';
import { defaultBusiness } from '@/lib/default-business';
import { isPg } from '@/lib/pg';
import { useSession } from '@/lib/session';

/** Loads the business account once and shares it with every screen inside it. */
export default function BusinessLayout() {
  const stackOptions = useStackOptions();
  const t = useT();
  const wide = useWideLayout();
  const id = Number(useLocalSearchParams<{ id: string }>().id);

  const { admin } = useSession();

  // The business opened last becomes the default; one the admin lost access to is forgotten.
  const fetchAccount = useCallback(async () => {
    try {
      const account = await api.businessAccount(id);
      if (admin) defaultBusiness.set(admin.id, account.id);
      return account;
    } catch (e) {
      if (e instanceof ApiError && (e.status === 403 || e.status === 404) && admin) {
        await defaultBusiness.clear(admin.id);
        router.replace({ pathname: '/', params: { switch: '1' } });
      }
      throw e;
    }
  }, [id, admin]);
  const { data: account, setData: setAccount, error, retry } = useResource(fetchAccount);

  if (!account) return <LoadingState error={error} onRetry={retry} />;

  return (
    <BusinessContext value={{ account, setAccount }}>
      {/* Desktop browsers keep the menu open on the left; phones use the slide-out menu. */}
      <View style={styles.row}>
        {wide ? <Sidebar /> : null}
        <View style={styles.flex}>
          <Stack screenOptions={stackOptions}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false, title: account.name }} />
            <Stack.Screen name="settings" options={{ title: t('nav.organisation_settings') }} />
            <Stack.Screen name="members/new" options={{ title: t('nav.add_member') }} />
            <Stack.Screen name="members/import" options={{ title: t('nav.import_members') }} />
            <Stack.Screen name="members/[memberId]" options={{ title: t('nav.member_profile') }} />
            <Stack.Screen name="members/edit" options={{ title: t('nav.edit_member') }} />
            <Stack.Screen name="members/payment" options={{ title: t('nav.record_payment') }} />
            <Stack.Screen name="members/history" options={{ title: isPg(account) ? t('nav.history') : t('nav.member_history') }} />
            <Stack.Screen name="members/plan" options={{ title: t('nav.membership') }} />
            <Stack.Screen name="notifications" options={{ title: t('nav.notifications') }} />
            <Stack.Screen name="notification-settings" options={{ title: t('nav.notification_settings') }} />
            <Stack.Screen name="plans/index" options={{ title: t('nav.plans') }} />
            <Stack.Screen name="plans/new" options={{ title: t('nav.add_plan') }} />
            <Stack.Screen name="plans/[planId]" options={{ title: t('nav.edit_plan') }} />
            <Stack.Screen name="attendance/index" options={{ title: t('nav.attendance') }} />
            <Stack.Screen name="attendance/mark" options={{ title: t('nav.mark_attendance') }} />
            <Stack.Screen name="attendance/report" options={{ title: t('nav.attendance_report') }} />
            <Stack.Screen name="staff/index" options={{ title: t('nav.manage_staff') }} />
            <Stack.Screen name="staff/new" options={{ title: t('nav.add_staff') }} />
            <Stack.Screen name="staff/[staffId]" options={{ title: t('nav.staff') }} />
            <Stack.Screen name="admins/index" options={{ title: t('nav.manage_admins') }} />
            <Stack.Screen name="admins/new" options={{ title: t('nav.add_admin') }} />
            <Stack.Screen name="admins/[adminId]" options={{ title: t('nav.edit_admin') }} />
            <Stack.Screen name="staff/salaries" options={{ title: t('nav.staff_salaries') }} />
            <Stack.Screen name="expenses/index" options={{ title: t('nav.expenses') }} />
            <Stack.Screen name="expenses/new" options={{ title: t('nav.add_expense') }} />
            <Stack.Screen name="expenses/[expenseId]" options={{ title: t('nav.expense') }} />
            <Stack.Screen name="pg/settings" options={{ title: t('nav.pg_settings') }} />
            <Stack.Screen name="pg/rooms/new" options={{ title: t('nav.add_room') }} />
            <Stack.Screen name="pg/rooms/[roomId]" options={{ title: t('nav.edit_room') }} />
            <Stack.Screen name="pg/tenants/new" options={{ title: t('nav.add_tenant') }} />
            <Stack.Screen name="pg/tenants/[memberId]" options={{ title: t('nav.tenant') }} />
            <Stack.Screen name="pg/tenants/edit" options={{ title: t('nav.edit_tenant') }} />
            <Stack.Screen name="pg/tenants/rent" options={{ title: t('nav.record_rent') }} />
            <Stack.Screen name="pg/tenants/charge" options={{ title: t('nav.add_charge') }} />
            <Stack.Screen name="pg/tenants/discount" options={{ title: t('nav.discount') }} />
            <Stack.Screen name="pg/tenants/deposit" options={{ title: t('nav.security_deposit') }} />
            <Stack.Screen name="pg/tenants/shift" options={{ title: t('nav.shift_bed') }} />
            <Stack.Screen name="pg/tenants/notice" options={{ title: t('nav.give_notice') }} />
            <Stack.Screen name="pg/tenants/checkout" options={{ title: t('nav.check_out') }} />
            <Stack.Screen name="pg/tenants/move-in" options={{ title: t('nav.move_back_in') }} />
          </Stack>
        </View>
      </View>
    </BusinessContext>
  );
}

const styles = StyleSheet.create({
  row: {
    flex: 1,
    flexDirection: 'row',
  },
  flex: {
    flex: 1,
  },
});
