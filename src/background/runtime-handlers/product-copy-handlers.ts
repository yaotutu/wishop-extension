import { collectShopLinks, finishShopCollection } from '../services/shop-collection-service.ts';
import { readProductCopyBatch, updateProductCopyBatch } from '../services/product-copy-batch-service.ts';
import { getProductCopyCategoryReuse } from '../services/product-copy-reuse-service.ts';
import type {
  CreatePreparedWxDraftBoxProductInput,
  CreateProductCopySessionInput,
  ProductCopyDefaultSettingsPatch,
  CreateWxDraftBoxProductInput,
  CreateWxDraftBoxProductPrepareInput,
  CreateWxProductDraftSuggestionInput,
  DeleteCreatedWxDraftBoxProductInput,
  TaobaoProductSnapshot,
  TaobaoSecurityChallengeSnapshot,
} from '../../shared/types.ts';
import type { RuntimeHandlerMap } from '../router/runtime-router.ts';
import { getProductCopyCreatedProduct, listCreatedProductsForCopy, listProductCopyCreatedProducts, saveProductCopyPublication } from '../store/product-copy-created-product-repository.ts';
import {
  getProductCopyDefaultSettings,
  saveProductCopyDefaultSettings,
} from '../store/product-copy-default-settings-repository.ts';
import {
  completeProductCopySession,
  failProductCopySession,
  openProductCopySession,
  productCopyRecordStore,
  reportProductCopyChallenge,
  resolveProductCopyChallenge,
  updateProductCopySessionStatus,
} from '../services/product-copy-session-service.ts';
import { createWxProductFullCategorySuggestion } from '../services/product-copy-full-category-ai-service.ts';
import {
  createPreparedWxDraftBoxProduct,
  createWxDraftBoxProductFromCopyRecord,
  deleteCreatedWxDraftBoxProduct,
  prepareWxDraftBoxProductFromCopyRecord,
} from '../services/product-copy-wx-draft-service.ts';
import { getProductCopyDraftParameterOptions } from '../services/product-copy-parameter-options-service.ts';

import { getListingClient } from '../wxshop/client-registry';
import { runPublicationAction } from '../wxshop/listing/publication.ts';

type GetCurrentTabSession = (sender?: chrome.runtime.MessageSender) => Promise<unknown>;

export function createProductCopyRuntimeHandlers(
  getCurrentTabSession: GetCurrentTabSession,
): RuntimeHandlerMap {
  return {
    async 'shopCollection:collect'([command]) {
      if (command && typeof command === 'object') {
        if ('taskId' in command && typeof command.taskId === 'string') return collectShopLinks({ taskId: command.taskId });
        if ('url' in command && typeof command.url === 'string') return collectShopLinks({ url: command.url });
      }
      throw new Error('请输入店铺地址');
    },
    async 'shopCollection:finish'([taskId]) {
      if (typeof taskId === 'string') finishShopCollection(taskId);
    },
    async 'productCopy:getBatch'() { return readProductCopyBatch(); },
    async 'productCopy:updateBatch'([command]) {
      return updateProductCopyBatch(command as import('../../shared/types.ts').ProductCopyBatchCommand);
    },
    async 'productCopy:getCategoryReuse'([copyId]) {
      return getProductCopyCategoryReuse(copyId as string);
    },
    async 'productCopy:listCreatedProductsForCopy'([copyId]) {
      if (typeof copyId !== 'string' || !copyId) throw new Error('请先选择本地商品');
      return listCreatedProductsForCopy(copyId);
    },
    async 'productCopy:listCreatedProducts'([accountId]) {
      if (typeof accountId !== 'string' || !accountId) throw new Error('请先选择目标微信小店');
      return listProductCopyCreatedProducts(accountId);
    },
    async 'productCopy:publication'([accountId, copyId, productId, action]) {
      if (typeof accountId !== 'string' || !accountId || typeof copyId !== 'string' || !copyId || typeof productId !== 'string' || !/^\d+$/u.test(productId)) {
        throw new Error('缺少有效的店铺或商品 ID');
      }
      if (action !== 'check' && action !== 'submit') throw new Error('不支持的发布操作');
      const localDraft = await getProductCopyCreatedProduct(accountId, copyId);
      if (localDraft?.productId !== productId) throw new Error('该微信商品与当前店铺和本地商品的上架记录不匹配');
      if (action === 'submit' && !localDraft.skuVerified) {
        throw new Error('当前草稿缺少通过的逐 SKU 对账记录，不能提审');
      }
      const publication = await runPublicationAction(await getListingClient(accountId), productId, action);
      await saveProductCopyPublication(accountId, copyId, productId, publication);
      return publication;
    },
    async 'productCopy:list'() {
      return productCopyRecordStore.list();
    },
    async 'productCopy:remove'(args) {
      await productCopyRecordStore.remove(args[0] as string);
    },
    async 'productCopy:getDraftParameterOptions'(args) {
      return getProductCopyDraftParameterOptions(args[0] as string);
    },
    async 'productCopy:getCreatedProduct'(args) {
      return getProductCopyCreatedProduct(args[0] as string, args[1] as string);
    },
    async 'productCopy:getDefaultSettings'(args) {
      return getProductCopyDefaultSettings(args[0] as string);
    },
    async 'productCopy:saveDefaultSettings'(args) {
      return saveProductCopyDefaultSettings(args[0] as string, args[1] as ProductCopyDefaultSettingsPatch);
    },
    async 'productCopy:open'(args) {
      return openProductCopySession(args[0] as CreateProductCopySessionInput);
    },
    async 'productCopy:getCurrentTabSession'(_args, sender) {
      return getCurrentTabSession(sender);
    },
    async 'productCopy:markPageReady'(args) {
      return updateProductCopySessionStatus(args[0] as string, 'page-ready');
    },
    async 'productCopy:reportChallenge'(args) {
      return reportProductCopyChallenge(args[0] as string, args[1] as TaobaoSecurityChallengeSnapshot);
    },
    async 'productCopy:resolveChallenge'(args) {
      return resolveProductCopyChallenge(args[0] as string);
    },
    async 'productCopy:complete'(args) {
      return completeProductCopySession(args[0] as string, args[1] as TaobaoProductSnapshot);
    },
    async 'productCopy:fail'(args) {
      return failProductCopySession(args[0] as string, args[1] as string);
    },
    async 'productCopy:suggestWxCategoryFromFullList'(args) {
      return createWxProductFullCategorySuggestion(args[0] as CreateWxProductDraftSuggestionInput);
    },
    async 'productCopy:prepareWxDraftBoxProduct'(args) {
      return prepareWxDraftBoxProductFromCopyRecord(args[0] as CreateWxDraftBoxProductPrepareInput);
    },
    async 'productCopy:createPreparedWxDraftBoxProduct'(args) {
      return createPreparedWxDraftBoxProduct(args[0] as CreatePreparedWxDraftBoxProductInput);
    },
    async 'productCopy:createWxDraftBoxProduct'(args) {
      return createWxDraftBoxProductFromCopyRecord(args[0] as CreateWxDraftBoxProductInput);
    },
    async 'productCopy:deleteCreatedWxDraftBoxProduct'(args) {
      return deleteCreatedWxDraftBoxProduct(args[0] as DeleteCreatedWxDraftBoxProductInput);
    },
  };
}
