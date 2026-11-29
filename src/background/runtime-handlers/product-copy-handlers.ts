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
import { getProductCopyCreatedProduct } from '../store/product-copy-created-product-repository.ts';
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
    async 'productCopy:getCategoryReuse'([copyId]) {
      return getProductCopyCategoryReuse(copyId as string);
    },
    async 'productCopy:publication'([accountId, copyId, productId, action]) {
      if (typeof accountId !== 'string' || !accountId || typeof copyId !== 'string' || !copyId || typeof productId !== 'string' || !/^\d+$/u.test(productId)) {
        throw new Error('缺少有效的店铺或商品 ID');
      }
      if (action !== 'check' && action !== 'submit') throw new Error('不支持的发布操作');
      if (action === 'submit') {
        const localDraft = await getProductCopyCreatedProduct(accountId, copyId);
        if (localDraft?.productId !== productId || !localDraft.skuVerified) {
          throw new Error('当前草稿缺少通过的逐 SKU 对账记录，不能提审');
        }
      }
      return runPublicationAction(await getListingClient(accountId), productId, action);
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
