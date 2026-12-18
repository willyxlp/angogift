'use client';
import { useState } from 'react';
import { Chip, State, StoreCard } from '@/components/shop/ui';
import { useArea } from '@/lib/area';
import { useApi } from '@/lib/hooks';
import { useT } from '@/lib/i18n';
import { Icon } from '@/components/icons';

export default function StoresPage() {
  const { t } = useT();
  const { municipality } = useArea();
  const stores = useApi<any[]>('/catalog/stores');
  const [mine, setMine] = useState(false);
  const list = (stores.data ?? []).filter((s) => !mine || s.municipality === municipality);
  return (
    <>
      <div className="row between" style={{ marginBottom: 14 }}>
        <h1 style={{ margin: 0 }}>{t('allStores')}</h1>
        <div className="row">
          <Chip on={!mine} onClick={() => setMine(false)}>{t('allStores')}</Chip>
          <Chip on={mine} onClick={() => setMine(true)}><Icon name="pin" size={16} />{municipality}</Chip>
        </div>
      </div>
      <State loading={stores.loading} error={stores.error} onRetry={stores.reload}>
        {list.length ? <div className="sgrid">{list.map((s) => <StoreCard key={s.id} s={s} />)}</div> : <div className="empty card">{t('noResults')}</div>}
      </State>
    </>
  );
}
