/** 工作台导航和目标店铺选择共享同一份账号与页面偏好。 */
import React, { Suspense, lazy, useEffect, useState } from 'react';
import type { ProductCopyRecord } from '../shared/types';
import { extensionApi } from '../shared/extension-api';
import { Button, Flex, Layout as AntLayout, Menu, Select, Space, Spin, Typography, theme } from 'antd';
import { CopyOutlined, DatabaseOutlined, RocketOutlined, SettingOutlined, ShopOutlined } from '@ant-design/icons';
import { useAccounts } from '../hooks/useAccounts';
import { BUILD_TIME } from '../shared/build-info';
import { CredentialErrorProvider } from '../contexts/CredentialErrorContext';
import { TaobaoLoginProvider, TaobaoLoginIndicator } from '../contexts/TaobaoLoginContext';
import {
  useDashboardUiPreferencesStore,
  type DashboardModuleType,
} from '../stores/dashboard-ui-preferences-store';

const ProductCopyPage = lazy(() => import('../pages/product-copy/ProductCopyPage'));
const StoreManagementPage = lazy(() => import('../pages/store-management/StoreManagementPage'));

const SettingsPage = lazy(() => import('../pages/settings/SettingsPage'));

const ProductLibraryPage = lazy(() => import('../pages/product-library/ProductLibraryPage'));

const ProductPublishingPage = lazy(() => import('../pages/product-publishing/ProductPublishingPage'));

const ShopCollectionPage = lazy(() => import('../pages/shop-collection/ShopCollectionPage'));

const MODULES: { key: DashboardModuleType; label: string }[] = [
  { key: 'productCopy', label: '单链接复制' },
  { key: 'shopCollection', label: '店铺采集' },
  { key: 'productLibrary', label: '商品采集' },
  { key: 'productPublishing', label: '商品上架' },
  { key: 'storeManagement', label: '店铺管理' },
  { key: 'settings', label: '设置' },
];

const moduleIcons: Record<DashboardModuleType, React.ReactNode> = {
  productCopy: <CopyOutlined />,
  shopCollection: <ShopOutlined />,
  productLibrary: <DatabaseOutlined />,
  productPublishing: <RocketOutlined />,
  storeManagement: <ShopOutlined />,
  settings: <SettingOutlined />,
};

const PageFallback: React.FC = () => (
  <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    <Spin />
  </div>
);

const Layout: React.FC = () => {
  const [version, setVersion] = useState('');
  const [libraryProduct, setLibraryProduct] = useState<ProductCopyRecord>();
  const { token } = theme.useToken();
  const {
    accounts, activeAccountId, fetchAccounts, addAccount, removeAccount, switchAccount,
  } = useAccounts();
  const {
    activeModule,
    hydrate,
    setActiveModule,
  } = useDashboardUiPreferencesStore();

  useEffect(() => {
    void hydrate();
    fetchAccounts();
    extensionApi.app.version().then((v: string) => setVersion(v));
  }, []);

  const goStoreManagement = () => setActiveModule('storeManagement');

  return (
    <TaobaoLoginProvider>
      <CredentialErrorProvider onNavigateToSettings={goStoreManagement}>
        <AntLayout className="workspace" hasSider>
          <AntLayout.Sider theme="light" width={168} breakpoint="md" collapsedWidth={64} className="workspace-sidebar"
            style={{ borderInlineEnd: `${token.lineWidth}px solid ${token.colorBorderSecondary}` }}>
            <Typography.Text className="workspace-brand" strong title={version ? `v${version} · 构建 ${BUILD_TIME}` : undefined}>
              店小七
            </Typography.Text>
            <Menu
              aria-label="工作台导航"
              mode="inline"
              selectedKeys={[activeModule]}
              onClick={({ key }) => setActiveModule(key as DashboardModuleType)}
              items={MODULES.map(item => ({
                ...item,
                icon: moduleIcons[item.key],
              }))}
            />
          </AntLayout.Sider>
          <AntLayout className="workspace-main">
            <AntLayout.Header className="workspace-header" style={{
              background: token.colorBgContainer,
              borderBottom: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
            }}>
              <Flex align="center" justify="space-between" gap="middle" wrap="wrap">
                <Space wrap>
                  <Typography.Text strong>{MODULES.find(module => module.key === activeModule)?.label}</Typography.Text>
                  {activeModule === 'productCopy' && (
                    <Typography.Text type="secondary">从淘宝或天猫复制到微信小店</Typography.Text>
                  )}
                </Space>
                <Flex align="center" gap="middle" wrap="wrap" className="workspace-toolbar">
                  {activeModule !== 'productLibrary' && activeModule !== 'shopCollection' && (
                    <Space wrap>
                      <Typography.Text type="secondary">目标店铺</Typography.Text>
                      {accounts.length ? (
                        <Select aria-label="目标店铺" className="workspace-shop-select"
                          value={activeAccountId || undefined} placeholder="选择微信小店"
                          options={accounts.map(({ id, name }) => ({ value: id, label: name }))}
                          onChange={switchAccount} />
                      ) : (
                        <Button icon={<ShopOutlined />} onClick={goStoreManagement}>绑定微信小店</Button>
                      )}
                    </Space>
                  )}
                  <TaobaoLoginIndicator />
                </Flex>
              </Flex>
            </AntLayout.Header>
            <AntLayout.Content className="workspace-content">
              <Suspense fallback={<PageFallback />}>
                {/* 切去设置下载规则时保留正在填写的商品。 */}
                {activeModule !== 'storeManagement' && (
                  <div hidden={activeModule !== 'productCopy'}>
                    <ProductCopyPage accountId={activeAccountId} onNavigateToStoreManagement={goStoreManagement} />
                  </div>
                )}
                {activeModule === 'productLibrary' && (
                  <ProductLibraryPage onCopy={product => {
                    setLibraryProduct(product);
                    setActiveModule('productPublishing');
                  }} />
                )}
                {(activeModule === 'productPublishing' || (activeModule === 'settings' && libraryProduct)) && (
                  <div hidden={activeModule !== 'productPublishing'}>
                    <ProductPublishingPage key={activeAccountId} accountId={activeAccountId} accounts={accounts} product={libraryProduct}
                      onSelectProduct={setLibraryProduct} onNavigateToStoreManagement={goStoreManagement} />
                  </div>
                )}
                {activeModule === 'shopCollection' && <ShopCollectionPage />}
                {activeModule === 'settings' && <SettingsPage accountId={activeAccountId} />}
                {activeModule === 'storeManagement' && (
                  <StoreManagementPage accounts={accounts} activeAccountId={activeAccountId}
                    addAccount={addAccount} removeAccount={removeAccount} switchAccount={switchAccount} />
                )}
              </Suspense>
            </AntLayout.Content>
          </AntLayout>
        </AntLayout>
      </CredentialErrorProvider>
    </TaobaoLoginProvider>
  );
};

export default Layout;
