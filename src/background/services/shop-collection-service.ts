import { collectRenderedShopShelf } from '../../content/taobao/adapters/shop-shelf-adapter.ts';

/** Open exactly the submitted storefront in the current Chrome. */
export async function collectShopLinks(raw: string, resumeTabId?: number): Promise<Awaited<ReturnType<typeof collectRenderedShopShelf>> & { tabId: number }> {
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error('请输入有效的淘宝或天猫店铺地址'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.port ||
      !/^(shop\d+\.taobao\.com|[\w-]+\.tmall\.com)$/u.test(url.hostname) || url.hostname === 'detail.tmall.com') {
    throw new Error('请输入淘宝或天猫店铺 HTTPS 地址');
  }
  // Each collection reads only the page opened for this request.
  const tab = resumeTabId === undefined
    ? await chrome.tabs.create({ url: url.href, active: true })
    : await chrome.tabs.get(resumeTabId).catch(() => undefined);
  if (!tab) throw new Error('原店铺标签页已关闭，请重新提取');
  if (resumeTabId !== undefined && (!tab.url || new URL(tab.url).origin !== url.origin)) {
    throw new Error('原标签页已离开该店铺，请返回店铺后继续');
  }
  if (tab.id === undefined) throw new Error('未能打开店铺标签页');
  const [entry] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: collectRenderedShopShelf, args: [url.origin] });
  if (!entry?.result) throw new Error('无法读取店铺页面，请确认页面已打开');
  return { ...entry.result, tabId: tab.id };
}
