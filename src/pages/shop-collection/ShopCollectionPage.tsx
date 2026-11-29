import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Alert, Button, Card, Form, Input, Space, Typography, message } from 'antd';
import { extensionApi } from '../../shared/extension-api';

const statusText = {
  complete: '页面已显示列表结束',
  verification: '需要处理登录或安全验证；已保留本次提取结果',
  no_items: '没有读到商品卡片，请确认淘宝标签页已显示商品',
  unconfirmed: '未确认采全：页面没有显示列表结束',
  loading_stalled: '列表仍显示加载中，但等待约 30 秒没有新增商品；已保留链接',
};

/** Link-only collection; the user decides whether to copy the result to the detail queue. */
export default function ShopCollectionPage() {
  type Result = Awaited<ReturnType<typeof extensionApi.shopCollection.collect>>;
  const [result, setResult] = useState<(Result & { url: string })>();
  const collect = useMutation({
    mutationFn: ({ url, tabId }: { url: string; tabId?: number }) => extensionApi.shopCollection.collect(url, tabId),
    onSuccess: (data, request) => setResult(previous => ({
      ...data,
      url: request.url,
      links: request.tabId === previous?.tabId && previous
        ? [...new Set([...previous.links, ...data.links])]
        : data.links,
    })),
  });
  const text = result?.links.join('\n') ?? '';
  return <Card title="提取店铺商品链接">
    <Space orientation="vertical" style={{ width: '100%' }}>
      <Typography.Text type="secondary">打开你提交的店铺页面。此处只提取链接，不采集详情或上架。</Typography.Text>
      <Form layout="vertical" onFinish={({ url }: { url: string }) => collect.mutate({ url: url.trim() })}>
        <Form.Item name="url" label="店铺地址" rules={[{ required: true, whitespace: true }]}><Input placeholder="https://shop123456.taobao.com/" /></Form.Item>
        <Button type="primary" htmlType="submit" loading={collect.isPending}>提取商品链接</Button>
      </Form>
      {collect.isPending && <Alert type="info" title="正在读取店铺货架并等待后续商品加载" />}
      {collect.error && <Alert type="error" title={collect.error.message} />}
      {result && <>
        <Alert type={result.reason === 'complete' ? 'success' : 'warning'} title={`${statusText[result.reason]}（${result.links.length} 条）`} />
        {result.reason !== 'complete' && <>
          <Typography.Text>可在刚打开的店铺页手动向下滚动，等商品加载后回到这里继续提取。</Typography.Text>
          <Button loading={collect.isPending} onClick={() => collect.mutate({ url: result.url, tabId: result.tabId })}>继续读取原页面</Button>
        </>}
        <Input.TextArea rows={12} readOnly value={text} />
        <Button disabled={!text} onClick={() => void navigator.clipboard.writeText(text).then(() => message.success('已复制链接'), () => message.error('复制失败，请手动复制'))}>复制链接</Button>
      </>}
    </Space>
  </Card>;
}
