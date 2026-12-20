export type StoreTypeId =
  | "medical"
  | "grocery"
  | "electronics"
  | "apparel"
  | "general";

export type CustomFieldKey =
  | "batchNumber"
  | "expiryDate"
  | "saltComposition"
  | "rackLocation"
  | "requiresRx"
  | "unit"
  | "brand"
  | "serialOrImei"
  | "warrantyMonths"
  | "size"
  | "color"
  | "shelfLocation";

export type CustomFieldInputType =
  | "text"
  | "date"
  | "number"
  | "boolean"
  | "select";

export interface CustomFieldConfig {
  label: string;
  key: CustomFieldKey;
  inputType: CustomFieldInputType;
  options?: string[];
}

export interface ProductMeta {
  batchNumber?: string;
  expiryDate?: string;
  saltComposition?: string;
  rackLocation?: string;
  requiresRx?: boolean;
  unit?: string;
  brand?: string;
  serialOrImei?: string;
  warrantyMonths?: number;
  size?: string;
  color?: string;
  shelfLocation?: string;
}

export interface Product {
  id: string;
  storeId: string;
  name: string;
  sku: string;
  category: string;
  costPrice: number;
  sellingPrice: number;
  quantity: number;
  minStock: number;
  supplier: string;
  updatedAt: string;
  meta?: ProductMeta;
}

export type SeedProduct = Omit<Product, "id" | "storeId" | "updatedAt">;

export type StockMovementType = "IN" | "OUT" | "ADJUST";

export interface StockMovement {
  id: string;
  storeId: string;
  productId: string;
  productName: string;
  type: StockMovementType;
  quantityChange: number;
  reason: string;
  timestamp: string;
}

export interface StoreProfile {
  id: string;
  name: string;
  type: StoreTypeId;
  createdAt: string;
}

export type CurrencySymbol = "$" | "₹" | "€" | "£";

export interface OwnerSettings {
  /** Default: "1234" */
  ownerPin: string;
  currencySymbol: CurrencySymbol;
  hideCostFromStaff: boolean;
  allowStaffDelete: boolean;
  isDemoMode: boolean;
}

export const DEFAULT_OWNER_SETTINGS: OwnerSettings = {
  ownerPin: "1234",
  currencySymbol: "$",
  hideCostFromStaff: true,
  allowStaffDelete: false,
  isDemoMode: true,
};

export interface AppState {
  stores: StoreProfile[];
  activeStoreId: string;
  products: Product[];
  movements: StockMovement[];
  settings: OwnerSettings;
}

export interface StoreTypePreset {
  id: StoreTypeId;
  label: string;
  description: string;
  enableExpiryAlerts: boolean;
  categories: string[];
  fields: CustomFieldConfig[];
  seedProducts: SeedProduct[];
}
