import { router, useLocalSearchParams } from 'expo-router';

import { OrganisationForm } from '@/components/organisation-form';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';

export default function NewAccountScreen() {
  const t = useT();
  const { typeId, typeName } = useLocalSearchParams<{ typeId: string; typeName?: string }>();

  return (
    <OrganisationForm
      submitLabel={t('settings.create_organisation')}
      pg={/pg|hostel/i.test(typeName ?? '')}
      onSubmit={async (input) => {
        const account = await api.createBusinessAccount({ ...input, business_type_id: Number(typeId) });
        router.replace({ pathname: '/business/[id]', params: { id: account.id } });
      }}
    />
  );
}
