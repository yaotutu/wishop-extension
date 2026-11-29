import { useMutation } from '@tanstack/react-query';
import { Alert, Button, Space } from 'antd';
import { extensionApi } from '../../shared/extension-api';
import type { ProductCopyPublication, ProductCopyPublicationAction } from '../../shared/types';

const labels: Record<ProductCopyPublication['state'], string> = {
  draft: '草稿待提审', reviewing: '提审已受理或审核中', rejected: '审核未通过',
  approved: '审核已通过，尚未确认线上可售', online: '已确认正式上架', unknown: '未能确认发布状态',
};

/** 只由按钮发起操作；平台审核后的自动流转不会触发第二次写入。 */
export default function ManualPublication({ draft, verified }: {
  draft: { accountId: string; copyId: string; productId: string };
  verified: boolean;
}) {
  const operation = useMutation({
    mutationFn: (action: ProductCopyPublicationAction) => extensionApi.productCopy.publication(draft.accountId, draft.copyId, draft.productId, action),
  });
  const state = operation.data?.state;
  return (
    <Space orientation="vertical" style={{ width: '100%' }}>
      <Alert
        type={state === 'online' ? 'success' : state === 'rejected' ? 'error' : 'info'}
        title={state ? labels[state] : '草稿已创建，尚未查询审核状态'}
        description={operation.data?.auditRemark ?? '提交审核是微信小店的上架申请。审核后可手动查询或确认是否已在线销售。'}
      />
      {!verified && <Alert type="warning" title="逐 SKU 对账未通过，不能提审" />}
      {operation.error && <Alert type="error" title={operation.error.message} />}
      <Space wrap>
        <Button type="primary" disabled={!verified || operation.isPending || (state !== undefined && state !== 'draft')}
          onClick={() => operation.mutate('submit')}>提交审核</Button>
        <Button disabled={operation.isPending} onClick={() => operation.mutate('check')}>查询审核状态</Button>
        <Button disabled={operation.isPending || (state !== 'approved' && state !== 'online')}
          onClick={() => operation.mutate('check')}>确认正式上架</Button>
      </Space>
    </Space>
  );
}
