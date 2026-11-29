import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Space, Typography } from 'antd';
import { extensionApi } from '../../shared/extension-api';
import type { WxCategoryProductRuleCacheStatus } from '../../shared/types';
import { queryKeys } from '../../query/query-keys';
import AiServiceSettingsButton from './AiServiceSettingsButton';

/** 类目发品规则缓存状态一句话：未加载 / 下载进度 / 缓存覆盖与失败数。 */
function describeRuleCacheStatus(status?: WxCategoryProductRuleCacheStatus): string {
  if (!status || status.total === 0) return '类目规则：未加载';
  if (status.syncing) {
    const current = status.currentPath ? `（${status.currentPath}）` : '';
    return `类目规则下载中 ${status.processed}/${status.total}${current}`;
  }
  if (status.failed > 0) return `类目规则：已缓存 ${status.cached}/${status.total}，失败 ${status.failed}`;
  return `类目规则：已缓存 ${status.cached}/${status.total}`;
}

/** 发品前的配置集中在设置页，类目下载只能由用户手动发起。 */
export default function SettingsPage({ accountId }: { accountId: string }) {
  const queryClient = useQueryClient();
  const status = useQuery({
    queryKey: queryKeys.wxCategoryData.productRuleCacheStatus,
    queryFn: () => extensionApi.wxCategoryData.getProductRuleCacheStatus(),
    refetchInterval: query => query.state.data?.syncing ? 1500 : false,
  });
  const download = useMutation({
    mutationFn: () => extensionApi.wxCategoryData.downloadProductRules({ accountId }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.wxCategoryData.productRuleCacheStatus }),
  });

  return (
    <div className="workspace-page">
      <Card title="类目发品规则">
        <Space vertical>
          <Typography.Text type="secondary">
            {status.isPending ? '正在读取类目规则状态' : describeRuleCacheStatus(status.data)}
          </Typography.Text>
          {!accountId && <Alert type="info" title="请先绑定并选择目标微信小店" />}
          {status.error && <Alert type="error" title={status.error.message} />}
          {download.error && <Alert type="error" title={download.error.message} />}
          <Button type="primary" loading={download.isPending} disabled={!accountId || status.data?.syncing}
            onClick={() => download.mutate()}>
            下载类目发品规则
          </Button>
        </Space>
      </Card>
      <Card title="AI 服务">
        <Space vertical>
          <Typography.Text type="secondary">用于辅助匹配微信小店的商品类目和属性。</Typography.Text>
          <AiServiceSettingsButton />
        </Space>
      </Card>
    </div>
  );
}
