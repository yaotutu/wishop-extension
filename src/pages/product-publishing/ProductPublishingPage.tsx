import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Card, Drawer, Select, Space, Table, Tag } from 'antd';
import { queryKeys } from '../../query/query-keys';
import { extensionApi } from '../../shared/extension-api';
import type { Account, ProductCopyCreatedProductRecord, ProductCopyRecord } from '../../shared/types';
import ManualPublication, { publicationLabels } from '../product-copy/ManualPublication';
import ProductCopyPage from '../product-copy/ProductCopyPage';

interface Props {
  accountId: string;
  accounts: Account[];
  product?: ProductCopyRecord;
  onSelectProduct: (product?: ProductCopyRecord) => void;
  onNavigateToStoreManagement: () => void;
}

/** 为当前店铺发已采商品，并按店铺浏览发布记录。 */
export default function ProductPublishingPage({ accountId, accounts, product, onSelectProduct, onNavigateToStoreManagement }: Props) {
  const [filter, setFilter] = useState<string>();
  const [selected, setSelected] = useState<{ accountId: string; id: string }>();
  const library = useQuery({ queryKey: queryKeys.productCopy.list, queryFn: extensionApi.productCopy.list });
  const records = useQuery({
    queryKey: queryKeys.productCopy.createdProducts(accountId),
    queryFn: () => extensionApi.productCopy.listCreatedProducts(accountId),
    enabled: Boolean(accountId),
  });
  const productRecords = useQuery({
    queryKey: queryKeys.productCopy.createdProductsForCopy(filter ?? ''),
    queryFn: () => extensionApi.productCopy.listCreatedProductsForCopy(filter!),
    enabled: Boolean(filter),
  });
  const activeRecords = filter ? productRecords : records;
  const record = activeRecords.data?.find(item => item.id === selected?.id && item.accountId === selected?.accountId);
  const productOptions = (library.data ?? []).map(item => ({ value: item.id, label: `${item.title}（${item.id}）` }));
  const recordOptions = Array.from(new Map([
    ...productOptions.map(option => [option.value, option] as const),
    ...(records.data ?? []).map(item => [item.copyId, {
      value: item.copyId, label: `${item.title}（${item.copyId}）`,
    }] as const),
  ]).values());
  const shopNames = new Map(accounts.map(account => [account.id, account.name]));
  const error = library.error ?? activeRecords.error;

  return (
    <div className="workspace-page">
      {error && <Alert type="error" title={error.message} />}
      {!accountId && <Alert type="info" title="请先在顶部选择目标微信小店" />}
      <Card title="选择本地商品">
        <Select aria-label="本地商品" placeholder="搜索商品标题或本地 ID" allowClear
          style={{ width: '100%', maxWidth: 620 }} value={product?.id} options={productOptions}
          loading={library.isFetching} showSearch={{ optionFilterProp: 'label' }}
          onChange={id => onSelectProduct(library.data?.find(item => item.id === id))} />
      </Card>
      {product && accountId && (
        <ProductCopyPage key={`${accountId}:${product.id}`} accountId={accountId} libraryProduct={product}
          onChooseLibraryProduct={() => onSelectProduct(undefined)} onNavigateToStoreManagement={onNavigateToStoreManagement} />
      )}
      {(accountId || recordOptions.length > 0) && <Card title={filter ? '该商品在各店铺的上架记录' : '当前店铺的上架记录'} extra={(
        <Select aria-label="按本地商品筛选上架记录" placeholder="按商品查看各店铺" allowClear value={filter}
          style={{ width: 200 }} options={recordOptions} showSearch={{ optionFilterProp: 'label' }} onChange={setFilter} />
      )}>
        <Table<ProductCopyCreatedProductRecord> rowKey="id" size="small" scroll={{ x: 650 }} loading={activeRecords.isFetching}
          dataSource={activeRecords.data ?? []} columns={[
            { title: '商品', dataIndex: 'title', ellipsis: true },
            { title: '本地商品 ID', dataIndex: 'copyId', width: 170 },
            { title: '店铺', width: 150, render: (_, item) => shopNames.get(item.accountId) ?? item.accountId },
            { title: '微信商品 ID', dataIndex: 'productId', width: 150 },
            { title: '发布状态', width: 180, render: (_, item) => (
              <Tag color={item.publication?.state === 'online' ? 'success' : undefined}>
                {item.publication ? publicationLabels[item.publication.state] : '已创建 · 待查询'}
              </Tag>
            ) },
            { title: '操作', width: 100, render: (_, item) => (
              <Button size="small" onClick={() => setSelected({ accountId: item.accountId, id: item.id })}>发布详情</Button>
            ) },
          ]} />
      </Card>}
      <Drawer title="发布详情" open={Boolean(record)} onClose={() => setSelected(undefined)}>
        {record && <Space vertical style={{ width: '100%' }}>
          <span>{shopNames.get(record.accountId) ?? record.accountId} · {record.title} · {record.productId}</span>
          <ManualPublication key={`${record.id}:${record.productId}`} draft={record}
            verified={record.skuVerified === true} publication={record.publication} />
        </Space>}
      </Drawer>
    </div>
  );
}
