import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Descriptions, Drawer, Form, Image, Input, InputNumber, Space, Table, Tag } from 'antd';
import { extensionApi } from '../../shared/extension-api';
import type { ProductCopyBatchCommand, ProductCopyBatchItem, ProductCopyRecord } from '../../shared/types';
import { queryKeys } from '../../query/query-keys';

const batchKey = ['productCopy', 'batch'] as const;
const statusLabels = { pending: '待采集', collecting: '采集中', completed: '已保存', failed: '失败' };

/** 队列只负责采集。库里的商品由用户单独选入现有复制向导。 */
export default function ProductLibraryPage({ onCopy }: { onCopy: (product: ProductCopyRecord) => void }) {
  const client = useQueryClient();
  const [preview, setPreview] = useState<ProductCopyRecord>();
  const [form] = Form.useForm<{ links: string; intervalMinutes: number }>();
  const batch = useQuery({ queryKey: batchKey, queryFn: extensionApi.productCopy.getBatch, refetchInterval: 2000 });
  const products = useQuery({
    queryKey: queryKeys.productCopy.list,
    queryFn: extensionApi.productCopy.list,
    refetchInterval: 3000,
  });
  const command = useMutation({
    mutationFn: extensionApi.productCopy.updateBatch,
    onSuccess: (state, input) => {
      client.setQueryData(batchKey, state);
      if (input.action === 'add') form.resetFields(['links']);
      void client.invalidateQueries({ queryKey: batchKey });
    },
  });
  const send = (input: ProductCopyBatchCommand) => command.mutate(input);
  const state = batch.data;
  const savedInterval = state?.intervalMinutes;
  useEffect(() => {
    if (savedInterval !== undefined && !form.isFieldTouched('intervalMinutes')) {
      form.setFieldValue('intervalMinutes', savedInterval);
    }
  }, [form, savedInterval]);

  return (
    <div className="workspace-page">
      <Card title="批量采集" extra={(
        <Button loading={command.isPending} disabled={!state?.running && !state?.items.some(item => item.status === 'pending' || item.status === 'collecting')}
          onClick={() => send({ action: state?.running ? 'pause' : 'resume' })}>
          {state?.running ? '暂停队列' : '开始 / 继续采集'}
        </Button>
      )}>
        <Form form={form} layout="vertical" initialValues={{ intervalMinutes: state?.intervalMinutes ?? 2 }}
          onFinish={values => send({ action: 'add', ...values })}>
          <Form.Item name="links" label="淘宝 / 天猫商品链接" rules={[{ required: true, whitespace: true }]}>
            <Input.TextArea rows={4} placeholder="每行粘贴一个商品详情链接，相同商品只入队一次" />
          </Form.Item>
          <Form.Item name="intervalMinutes" label="采集间隔（分钟）" rules={[{ required: true }]}>
            <InputNumber min={1} max={60} precision={0} />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={command.isPending}>加入队列</Button>
        </Form>
        {state?.pauseReason && <Alert showIcon type="warning" title={state.pauseReason} />}
        {(command.error || batch.error) && <Alert showIcon type="error" title={(command.error || batch.error)?.message} />}
        <Table<ProductCopyBatchItem> rowKey="key" size="small" loading={batch.isPending} dataSource={state?.items ?? []}
          scroll={{ x: 580 }} pagination={{ pageSize: 10 }} columns={[
            { title: '商品链接', dataIndex: 'url', ellipsis: true },
            { title: '状态', width: 100, render: (_, item) => <Tag>{statusLabels[item.status]}</Tag> },
            { title: '失败原因', dataIndex: 'error', width: 230 },
            { title: '操作', width: 90, render: (_, item) => item.status === 'failed' && (
              <Button size="small" disabled={command.isPending} onClick={() => send({ action: 'retry', key: item.key })}>重试</Button>
            ) },
          ]} />
      </Card>
      <Card title={`本地商品（${products.data?.length ?? 0}）`}>
        {products.error && <Alert showIcon type="error" title={products.error.message} />}
        <Table<ProductCopyRecord> rowKey="id" size="small" loading={products.isPending} dataSource={products.data ?? []}
          scroll={{ x: 620 }} pagination={{ pageSize: 10 }} columns={[
            { title: '商品', dataIndex: 'title', ellipsis: true },
            { title: '采集时间', width: 170, render: (_, item) => new Date(item.updatedAt).toLocaleString() },
            { title: '操作', width: 220, render: (_, item) => (
              <Space>
                <Button size="small" onClick={() => setPreview(item)}>预览</Button>
                <Button size="small" type="primary" onClick={() => onCopy(item)}>复制到微信小店</Button>
              </Space>
            ) },
          ]} />
      </Card>
      <Drawer open={Boolean(preview)} title="商品预览" size="large" onClose={() => setPreview(undefined)}>
        {preview && <Space vertical size="middle">
          <Descriptions column={1} items={[
            { key: 'title', label: '商品', children: preview.title },
            { key: 'price', label: '价格', children: preview.price.rangeText },
            { key: 'sku', label: '规格', children: `${preview.sku.matrix.length} 个 SKU` },
            ...preview.params.map((param, index) => ({ key: `param-${index}`, label: param.name, children: param.value })),
          ]} />
          <Image.PreviewGroup>
            <Space wrap>{preview.images.main.map((url, index) => <Image key={`${index}:${url}`} width={88} src={url} />)}</Space>
          </Image.PreviewGroup>
          {preview.detail.text && <div>{preview.detail.text}</div>}
          <Image.PreviewGroup>
            <Space wrap>{preview.images.detail.map((url, index) => <Image key={`${index}:${url}`} width={88} src={url} />)}</Space>
          </Image.PreviewGroup>
          <Button type="primary" onClick={() => { onCopy(preview); setPreview(undefined); }}>复制到微信小店</Button>
        </Space>}
      </Drawer>
    </div>
  );
}
