import { useState } from 'react';
import { Button, Form, Input, Modal, message } from 'antd';
import { extensionApi } from '../../shared/extension-api';
import { AI_SERVICE_SETUP_SUGGESTION, type AiServiceSettings } from '../../shared/settings';

/** 类目转换和属性补齐共用现有本地 AI 设置。打开弹窗时不回填已保存的密钥。 */
export default function AiServiceSettingsButton() {
  const [form] = Form.useForm<AiServiceSettings>();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  // 仅在地址未变时允许复用已有密钥，避免把旧服务的密钥发给新地址。
  const [savedKeyBaseUrl, setSavedKeyBaseUrl] = useState<string | null>(null);
  const currentBaseUrl = Form.useWatch('baseUrl', form);
  const canReuseKey = savedKeyBaseUrl !== null && currentBaseUrl?.trim() === savedKeyBaseUrl;

  async function show() {
    setBusy(true);
    try {
      const { aiService } = await extensionApi.settings.get();
      setSavedKeyBaseUrl(aiService.apiKey ? aiService.baseUrl : null);
      setOpen(true);
      form.setFieldsValue({
        baseUrl: aiService.baseUrl || AI_SERVICE_SETUP_SUGGESTION.baseUrl,
        model: aiService.model || AI_SERVICE_SETUP_SUGGESTION.model,
        apiKey: '',
      });
    } catch {
      message.error('无法读取 AI 服务设置');
    } finally {
      setBusy(false);
    }
  }

  async function save(values: AiServiceSettings) {
    setBusy(true);
    try {
      const apiKey = values.apiKey?.trim();
      await extensionApi.settings.update({
        aiService: { baseUrl: values.baseUrl.trim(), model: values.model.trim(), ...(apiKey ? { apiKey } : {}) },
      });
      form.resetFields();
      setOpen(false);
      message.success('AI 服务设置已保存');
    } catch {
      message.error('无法保存 AI 服务设置');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button size="small" loading={busy && !open} onClick={() => void show()}>AI 服务设置</Button>
      <Modal title="AI 服务设置" open={open} forceRender okText="保存" confirmLoading={busy}
        onOk={() => form.submit()} onCancel={() => { if (!busy) { form.resetFields(); setOpen(false); } }}>
        <Form form={form} layout="vertical" onFinish={save}>
          <Form.Item name="baseUrl" label="OpenAI 兼容地址" rules={[{ required: true, whitespace: true }]}>
            <Input placeholder="例如：https://api.example.com/v1" />
          </Form.Item>
          <Form.Item name="model" label="模型 ID" rules={[{ required: true, whitespace: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="apiKey" label="API Key" rules={canReuseKey ? [] : [{ required: true, whitespace: true }]}>
            <Input.Password autoComplete="off" placeholder={canReuseKey ? '留空保留现有密钥' : '输入服务提供的密钥'} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
