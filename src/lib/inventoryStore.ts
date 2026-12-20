import { STORE_TYPES } from "@/config/storeTypes";
import {
  AppState,
  DEFAULT_OWNER_SETTINGS,
  Product,
  StockMovement,
  StoreProfile,
  StoreTypeId,
} from "@/types/inventory";

const STORAGE_KEY = "stockflow_app_state_v1";

export function generateId(prefix: string): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function hoursAgoISO(hoursAgo: number): string {
  return new Date(Date.now() - hoursAgo * 60 * 60 * 1000).toISOString();
}

export function buildSeededProductsForStore(
  storeId: string,
  type: StoreTypeId,
  timestamp = new Date().toISOString()
): Product[] {
  const preset = STORE_TYPES[type];
  return preset.seedProducts.map((seed, index) => ({
    ...seed,
    id: `${storeId}-prod-${index + 1}`,
    storeId,
    updatedAt: timestamp,
    meta: seed.meta ? { ...seed.meta } : undefined,
  }));
}

export function createDefaultState(): AppState {
  const now = new Date().toISOString();

  const medStoreId = "store-medcare";
  const techStoreId = "store-urbantech";

  const stores: StoreProfile[] = [
    {
      id: medStoreId,
      name: "MedCare Pharmacy",
      type: "medical",
      createdAt: hoursAgoISO(240),
    },
    {
      id: techStoreId,
      name: "UrbanTech Retail",
      type: "electronics",
      createdAt: hoursAgoISO(120),
    },
  ];

  const medProducts = buildSeededProductsForStore(medStoreId, "medical", now);
  const techProducts = buildSeededProductsForStore(
    techStoreId,
    "electronics",
    now
  );

  const medMovements: StockMovement[] = [
    {
      id: "mov-med-1",
      storeId: medStoreId,
      productId: medProducts[0].id,
      productName: medProducts[0].name,
      type: "IN",
      quantityChange: 50,
      reason: "Supplier restock — MedCore Pharma",
      timestamp: hoursAgoISO(2),
    },
    {
      id: "mov-med-2",
      storeId: medStoreId,
      productId: medProducts[1].id,
      productName: medProducts[1].name,
      type: "OUT",
      quantityChange: -12,
      reason: "Counter retail sales",
      timestamp: hoursAgoISO(5),
    },
    {
      id: "mov-med-3",
      storeId: medStoreId,
      productId: medProducts[5].id,
      productName: medProducts[5].name,
      type: "OUT",
      quantityChange: -4,
      reason: "Prescription dispensation",
      timestamp: hoursAgoISO(14),
    },
    {
      id: "mov-med-4",
      storeId: medStoreId,
      productId: medProducts[7].id,
      productName: medProducts[7].name,
      type: "OUT",
      quantityChange: -10,
      reason: "Clinic bulk order fulfillment",
      timestamp: hoursAgoISO(26),
    },
    {
      id: "mov-med-5",
      storeId: medStoreId,
      productId: medProducts[3].id,
      productName: medProducts[3].name,
      type: "ADJUST",
      quantityChange: -2,
      reason: "Damaged seal audit removal",
      timestamp: hoursAgoISO(48),
    },
    {
      id: "mov-med-6",
      storeId: medStoreId,
      productId: medProducts[2].id,
      productName: medProducts[2].name,
      type: "IN",
      quantityChange: 30,
      reason: "Weekly chronic-care replenishment",
      timestamp: hoursAgoISO(72),
    },
  ];

  const techMovements: StockMovement[] = [
    {
      id: "mov-tech-1",
      storeId: techStoreId,
      productId: techProducts[1].id,
      productName: techProducts[1].name,
      type: "IN",
      quantityChange: 15,
      reason: "Purchase order #PO-408 received",
      timestamp: hoursAgoISO(3),
    },
    {
      id: "mov-tech-2",
      storeId: techStoreId,
      productId: techProducts[5].id,
      productName: techProducts[5].name,
      type: "OUT",
      quantityChange: -2,
      reason: "In-store flagship phone sales",
      timestamp: hoursAgoISO(11),
    },
    {
      id: "mov-tech-3",
      storeId: techStoreId,
      productId: techProducts[7].id,
      productName: techProducts[7].name,
      type: "OUT",
      quantityChange: -6,
      reason: "Online order batch dispatch",
      timestamp: hoursAgoISO(30),
    },
    {
      id: "mov-tech-4",
      storeId: techStoreId,
      productId: techProducts[2].id,
      productName: techProducts[2].name,
      type: "ADJUST",
      quantityChange: -1,
      reason: "Open-box demo unit allocation",
      timestamp: hoursAgoISO(54),
    },
  ];

  return {
    stores,
    activeStoreId: medStoreId,
    products: [...medProducts, ...techProducts],
    movements: [...medMovements, ...techMovements],
    settings: { ...DEFAULT_OWNER_SETTINGS },
  };
}

function isValidStoreType(value: unknown): value is StoreTypeId {
  return (
    value === "medical" ||
    value === "grocery" ||
    value === "electronics" ||
    value === "apparel" ||
    value === "general"
  );
}

function normalizeLoadedState(raw: unknown): AppState | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }

  const candidate = raw as Partial<AppState>;
  if (!Array.isArray(candidate.stores) || candidate.stores.length === 0) {
    return null;
  }

  const stores = candidate.stores.filter(
    (store): store is StoreProfile =>
      Boolean(store) &&
      typeof store.id === "string" &&
      typeof store.name === "string" &&
      isValidStoreType(store.type)
  );

  if (stores.length === 0) {
    return null;
  }

  const activeStoreId =
    typeof candidate.activeStoreId === "string" &&
    stores.some((store) => store.id === candidate.activeStoreId)
      ? candidate.activeStoreId
      : stores[0].id;

  const products = Array.isArray(candidate.products) ? candidate.products : [];
  const movements = Array.isArray(candidate.movements)
    ? candidate.movements
    : [];

  const settings = {
    ...DEFAULT_OWNER_SETTINGS,
    ...(candidate.settings && typeof candidate.settings === "object"
      ? candidate.settings
      : {}),
  };

  return {
    stores,
    activeStoreId,
    products,
    movements,
    settings,
  };
}

/**
 * Loads the persisted application state.
 * To swap to Supabase later: replace the localStorage lookup below with
 * async fetches from your `stores`, `products`, `stock_movements`, and
 * `owner_settings` tables (scoped to the authenticated owner's user_id).
 */
export function loadAppState(): AppState {
  if (typeof window === "undefined") {
    return createDefaultState();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initialState = createDefaultState();
      saveAppState(initialState);
      return initialState;
    }

    const parsed = normalizeLoadedState(JSON.parse(raw));
    if (!parsed) {
      const fallbackState = createDefaultState();
      saveAppState(fallbackState);
      return fallbackState;
    }

    return parsed;
  } catch {
    const fallbackState = createDefaultState();
    saveAppState(fallbackState);
    return fallbackState;
  }
}

/**
 * Persists the application state to localStorage.
 * To swap to Supabase later: perform targeted upserts/deletes per mutation
 * (`supabase.from("products").upsert(...)`, etc.) instead of serializing
 * the full state blob here.
 */
export function saveAppState(state: AppState): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode access errors.
  }
}

/**
 * Resets persisted data back to the initial multi-store demo state.
 * To swap to Supabase later: call an RPC or edge function that resets the
 * demo rows for the current workspace.
 */
export function resetDemoState(): AppState {
  const freshState = createDefaultState();
  saveAppState(freshState);
  return freshState;
}
