import mongoose, { Schema, Document, Model } from 'mongoose';

export enum ProductCategory {
  DRESSES = 'dresses',
  TOPS = 'tops',
  BOTTOMS = 'bottoms',
  OUTERWEAR = 'outerwear',
  SHOES = 'shoes',
  ACCESSORIES = 'accessories',
  BAGS = 'bags',
  JEWELRY = 'jewelry',
}

export enum ProductStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
  OUT_OF_STOCK = 'out_of_stock',
  DISCONTINUED = 'discontinued',
}

export interface IProductVariant {
  size?: string;
  color?: string;
  sku: string;
  price: number;
  comparePrice?: number;
  stock: number;
  images: string[];
  weight?: number;
  dimensions?: {
    length: number;
    width: number;
    height: number;
  };
}

export interface IProductReview {
  userId: mongoose.Types.ObjectId;
  rating: number;
  title: string;
  comment: string;
  images?: string[];
  helpful: number;
  isVerifiedPurchase: boolean;
  createdAt: Date;
}

// Extend the interface to include virtual properties
export interface IProduct extends Document {
  name: string;
  slug: string;
  description: string;
  category: ProductCategory;
  subcategory?: string;
  brand?: string;
  variants: IProductVariant[];
  images: string[];
  tags: string[];
  avgRating: number;
  totalReviews: number;
  reviews: IProductReview[];
  status: ProductStatus;
  isFeatured: boolean;
  isNewProduct: boolean;  // ✅ Changed from 'isNew' to 'isNewProduct'
  isOnSale: boolean;
  saleEndDate?: Date;
  seo: {
    title: string;
    description: string;
    keywords: string[];
  };
  vendorId: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
  // Virtual properties
  lowestPrice: number;
  highestPrice: number;
  totalStock: number;
  isAvailable: boolean;
}

const ProductVariantSchema = new Schema<IProductVariant>({
  size: { type: String, trim: true },
  color: { type: String, trim: true },
  sku: { type: String, required: true, unique: true, trim: true },
  price: { type: Number, required: true, min: 0 },
  comparePrice: { type: Number, min: 0 },
  stock: { type: Number, required: true, min: 0, default: 0 },
  images: [{ type: String, trim: true }],
  weight: { type: Number, min: 0 },
  dimensions: {
    length: { type: Number, min: 0 },
    width: { type: Number, min: 0 },
    height: { type: Number, min: 0 },
  },
});

const ProductReviewSchema = new Schema<IProductReview>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  title: { type: String, required: true, trim: true, maxlength: 100 },
  comment: { type: String, required: true, trim: true, maxlength: 1000 },
  images: [{ type: String, trim: true }],
  helpful: { type: Number, default: 0 },
  isVerifiedPurchase: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

const ProductSchema = new Schema<IProduct>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: Object.values(ProductCategory),
      required: true,
    },
    subcategory: {
      type: String,
      trim: true,
    },
    brand: {
      type: String,
      trim: true,
    },
    variants: [ProductVariantSchema],
    images: [{ type: String, required: true, trim: true }],
    tags: [{ type: String, trim: true }],
    avgRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    totalReviews: {
      type: Number,
      default: 0,
    },
    reviews: [ProductReviewSchema],
    status: {
      type: String,
      enum: Object.values(ProductStatus),
      default: ProductStatus.DRAFT,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    isNewProduct: {  // ✅ Changed from 'isNew' to 'isNewProduct'
      type: Boolean,
      default: false,
    },
    isOnSale: {
      type: Boolean,
      default: false,
    },
    saleEndDate: {
      type: Date,
    },
    seo: {
      title: { type: String, trim: true, maxlength: 60 },
      description: { type: String, trim: true, maxlength: 160 },
      keywords: [{ type: String, trim: true }],
    },
    vendorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes
ProductSchema.index({ slug: 1 });
ProductSchema.index({ category: 1, status: 1 });
ProductSchema.index({ vendorId: 1 });
ProductSchema.index({ avgRating: -1 });
ProductSchema.index({ createdAt: -1 });
ProductSchema.index({ tags: 1 });
ProductSchema.index({ 'variants.sku': 1 });
ProductSchema.index({ 'variants.price': 1 });
ProductSchema.index({ isFeatured: 1, isNewProduct: 1, isOnSale: 1 });  // ✅ Updated

// Virtuals
ProductSchema.virtual('lowestPrice').get(function (this: IProduct) {
  if (!this.variants || this.variants.length === 0) return 0;
  return Math.min(...this.variants.map((v) => v.price));
});

ProductSchema.virtual('highestPrice').get(function (this: IProduct) {
  if (!this.variants || this.variants.length === 0) return 0;
  return Math.max(...this.variants.map((v) => v.price));
});

ProductSchema.virtual('totalStock').get(function (this: IProduct) {
  if (!this.variants || this.variants.length === 0) return 0;
  return this.variants.reduce((sum, v) => sum + v.stock, 0);
});

ProductSchema.virtual('isAvailable').get(function (this: IProduct) {
  return this.status === ProductStatus.PUBLISHED && this.totalStock > 0;
});

// ✅ Middleware - using async/await (no 'next' parameter)
ProductSchema.pre('save', async function(this: IProduct) {
  if (this.isModified('variants')) {
    const hasSalePrice = this.variants.some(
      (v) => v.comparePrice && v.comparePrice > v.price
    );
    this.isOnSale = hasSalePrice;
  }
});

export const Product: Model<IProduct> = mongoose.model<IProduct>(
  'Product',
  ProductSchema
);