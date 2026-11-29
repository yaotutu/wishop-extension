import { create } from 'zustand';

/** 工作台可保存的导航位置。历史模块会在读取偏好时回退到商品复制。 */
export type DashboardModuleType = 'productCopy' | 'storeManagement' | 'settings' | 'productLibrary' | 'productPublishing' | 'shopCollection';

interface DashboardUiPreferences {
  activeModule: DashboardModuleType;
}

interface DashboardUiPreferencesState extends DashboardUiPreferences {
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setActiveModule: (activeModule: DashboardModuleType) => void;
}

const STORAGE_KEY = 'dashboardUiPreferences';
const DEFAULT_PREFERENCES: DashboardUiPreferences = {
  activeModule: 'productCopy',
};
const MODULES = new Set<DashboardModuleType>(['productCopy', 'storeManagement', 'settings', 'productLibrary', 'productPublishing', 'shopCollection']);

function parsePreferences(value: unknown): DashboardUiPreferences {
  const saved = value as Partial<DashboardUiPreferences> | undefined;
  return {
    activeModule: saved?.activeModule && MODULES.has(saved.activeModule)
      ? saved.activeModule
      : DEFAULT_PREFERENCES.activeModule,
  };
}

function persistPreferences(state: DashboardUiPreferencesState): void {
  const { activeModule } = state;
  void chrome.storage.local.set({
    [STORAGE_KEY]: { activeModule },
  }).catch(() => {});
}

export const useDashboardUiPreferencesStore = create<DashboardUiPreferencesState>((set, get) => ({
  ...DEFAULT_PREFERENCES,
  hydrated: false,
  async hydrate() {
    const data = await chrome.storage.local.get(STORAGE_KEY);
    set({ ...parsePreferences(data[STORAGE_KEY]), hydrated: true });
  },
  setActiveModule(activeModule) {
    set({ activeModule });
    persistPreferences(get());
  },
}));
