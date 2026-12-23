export type ProductImage = {
  id?: string;
  fileName?: string;
  mimeType: string;
  size?: number;
  url?: string;
  dataUrl?: string;
  name?: string;
};

export type Product = {
  id: string;
  name: string;
  description: string;
  sku: string;
  category: string;
  collection: string;
  targetAudience: string;
  price: number;
  previousPrice: number | null;
  stock: number;
  sizes: string;
  colours: string;
  tags: string;
  featured: boolean;
  isNew: boolean;
  isSale: boolean;
  status: string;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  images: ProductImage[];
};

export type ProductInput = Omit<Product, 'id' | 'createdAt' | 'updatedAt' | 'publishedAt'> & {
  id?: string;
};

export type Settings = {
  storeName: string;
  storePhone: string;
  storeEmail: string;
  currency: string;
  lowStockThreshold: number;
  lockTimeoutMinutes: number;
  websiteRepository: string;
  storefrontUrl: string;
  autoPublish: boolean;
};

export type Activity = {
  id: string;
  action: string;
  entityType: string;
  details: Record<string, unknown>;
  createdAt: string;
};

export type PublishingJob = {
  id: string;
  mode: string;
  websiteRoot: string;
  status: string;
  message: string;
  commitHash?: string | null;
  cloudflareVersionId?: string | null;
  catalogVersion?: string | null;
  createdAt: string;
};

export type DashboardData = {
  totalProducts: number;
  publishedProducts: number;
  draftProducts: number;
  archivedProducts: number;
  totalStock: number;
  lowStock: number;
  inventoryEvents: number;
  lastPublishingJob: PublishingJob | null;
  recentActivity: Activity[];
};

export type InventoryRecord = {
  id: string;
  productId: string;
  productName: string;
  change: number;
  reason: string;
  stockAfter: number;
  createdAt: string;
};

export type Backup = {
  fileName: string;
  size: number;
  createdAt: string;
};
