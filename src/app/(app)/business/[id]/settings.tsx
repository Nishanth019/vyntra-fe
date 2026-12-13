import { router } from 'expo-router';
import { useState } from 'react';

import { OrganisationForm } from '@/components/organisation-form';
import { isPg } from '@/lib/pg';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorBanner } from '@/components/ui/error-banner';
import { api, ApiError } from '@/lib/api';
import { useBusiness } from '@/lib/business';
import { confirm } from '@/lib/confirm';
import { useT } from '@/lib/i18n';

export default function OrganisationSettingsScreen() {
  const t = useT();
  const { account, setAccount } = useBusiness();
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  async function deleteOrganisation() {
    const ok = await confirm(
      t('settings.delete_title'),
      t('settings.delete_message', { name: account.name }),
      t('common.delete'),
    );
    if (!ok) return;

    setDeleting(true);
    setDeleteError('');
    try {
      await api.deleteBusinessAccount(account.id);
      router.dismissTo('/');
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
      setDeleteError(e.message);
      setDeleting(false);
    }
  }

  return (
    <OrganisationForm
      account={account}
      pg={isPg(account)}
      submitLabel={t('settings.save_changes')}
      onSubmit={async (input) => {
        setAccount(await api.updateBusinessAccount(account.id, input));
        router.back();
      }}
      footer={
        <Card title={t('settings.danger_zone')} subtitle={t('settings.danger_zone_subtitle')} tone="danger">
          {deleteError ? <ErrorBanner message={deleteError} /> : null}
          <Button
            title={t('settings.delete_organisation')}
            icon="trash"
            variant="danger"
            loading={deleting}
            onPress={deleteOrganisation}
          />
        </Card>
      }
    />
  );
}
