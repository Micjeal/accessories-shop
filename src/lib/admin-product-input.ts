import { AdminError, slugify } from "@/lib/admin";

const MAX_VARIANTS = 50;
const MAX_PRICE = 1_000_000_000;
const MAX_STOCK = 1_000_000_000;

export type AttributesMap = Record<string, string | number | boolean>;

/** A complete new variant (create, or a variant added during an update). */
export type NewVariantInput = {
  color: string;
  size: string;
  price: number;
  stock: number;
  /** null means "auto-generate"; a non-empty string is used verbatim. */
  sku: string | null;
  isActive: boolean;
  /** null = use the default low-stock threshold. */
  lowStockThreshold: number | null;
};

/** Partial update for an existing variant; omitted fields keep current values. */
export type ExistingVariantUpdate = {
  id: string;
  color?: string;
  size?: string;
  price?: number;
  stock?: number;
  /** undefined = keep current SKU; null = auto-generate a new one. */
  sku?: string | null;
  isActive?: boolean;
  /** undefined = keep current; null = clear (use default threshold). */
  lowStockThreshold?: number | null;
};

export type VariantUpdateInput = ExistingVariantUpdate | NewVariantInput;

export type ProductCreateInput = {
  name: string;
  /** null means auto-generate from name. */
  slug: string | null;
  categoryId: string;
  description: string;
  price: number;
  compareAtPrice: number | null;
  imageUrl: string | null;
  attributes: AttributesMap | null;
  isActive: boolean;
  isFeatured: boolean;
  variants: NewVariantInput[];
};

export type ProductUpdateInput = {
  name?: string;
  /** undefined = keep current slug; null = auto-generate from name. */
  slug?: string | null;
  categoryId?: string;
  description?: string;
  price?: number;
  compareAtPrice?: number | null;
  imageUrl?: string | null;
  attributes?: AttributesMap | null;
  isActive?: boolean;
  isFeatured?: boolean;
  /** When provided, this is the complete desired list of variants. */
  variants?: VariantUpdateInput[];
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(value: unknown, label: string, max: number): string {
  if (typeof value !== "string") {
    throw new AdminError(`${label} is required`, 400);
  }
  const trimmed = value.trim();
  if (!trimmed) {
    throw new AdminError(`${label} is required`, 400);
  }
  if (trimmed.length > max) {
    throw new AdminError(`${label} must be at most ${max} characters`, 400);
  }
  return trimmed;
}

function optionalTextOrNull(value: unknown, label: string, max: number): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") {
    throw new AdminError(`${label} must be text`, 400);
  }
  const trimmed = value.trim();
  if (trimmed.length > max) {
    throw new AdminError(`${label} must be at most ${max} characters`, 400);
  }
  return trimmed.length > 0 ? trimmed : null;
}

function nonNegativeInteger(value: unknown, label: string, max: number): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    throw new AdminError(`${label} must be a non-negative whole number`, 400);
  }
  if (value > max) {
    throw new AdminError(`${label} is too large`, 400);
  }
  return value;
}

function booleanValue(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") {
    throw new AdminError(`${label} must be true or false`, 400);
  }
  return value;
}

function parseSlugField(value: unknown): string | null {
  if (value === null) return null;
  if (typeof value !== "string") {
    throw new AdminError("Slug must be text", 400);
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  const normalized = slugify(trimmed);
  if (!normalized) {
    throw new AdminError("Slug must contain at least one letter or number", 400);
  }
  return normalized;
}

function parseLowStockThreshold(value: unknown, variantNumber: number): number | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > MAX_STOCK) {
    throw new AdminError(`Variant ${variantNumber} low-stock threshold must be a non-negative whole number`, 400);
  }
  return value;
}

function parseSkuField(value: unknown, variantNumber: number): string | null {
  if (value === null) return null;
  if (typeof value !== "string") {
    throw new AdminError(`Variant ${variantNumber} SKU must be text`, 400);
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > 60) {
    throw new AdminError(`Variant ${variantNumber} SKU must be at most 60 characters`, 400);
  }
  if (!/^[A-Za-z0-9._-]+$/.test(trimmed)) {
    throw new AdminError(
      `Variant ${variantNumber} SKU can only contain letters, numbers, dots, hyphens and underscores`,
      400,
    );
  }
  return trimmed;
}

function parseAttributesField(value: unknown): AttributesMap | null {
  if (value === null || value === undefined) return null;
  if (!isObject(value)) {
    throw new AdminError("Attributes must be an object of key/value pairs", 400);
  }
  const entries = Object.entries(value);
  if (entries.length > 30) {
    throw new AdminError("Attributes can have at most 30 entries", 400);
  }

  const result: AttributesMap = {};
  const seenKeys = new Set<string>();
  for (const [rawKey, rawValue] of entries) {
    const key = rawKey.trim();
    if (!key) {
      throw new AdminError("Attribute keys cannot be empty", 400);
    }
    if (key.length > 50) {
      throw new AdminError("Attribute keys must be at most 50 characters", 400);
    }
    const lowerKey = key.toLowerCase();
    if (seenKeys.has(lowerKey)) {
      throw new AdminError(`Duplicate attribute key: "${key}"`, 400);
    }
    seenKeys.add(lowerKey);

    if (typeof rawValue === "string") {
      if (rawValue.length > 300) {
        throw new AdminError(`Attribute "${key}" value must be at most 300 characters`, 400);
      }
      result[key] = rawValue.trim();
    } else if (typeof rawValue === "number") {
      if (!Number.isFinite(rawValue)) {
        throw new AdminError(`Attribute "${key}" must be a finite number`, 400);
      }
      result[key] = rawValue;
    } else if (typeof rawValue === "boolean") {
      result[key] = rawValue;
    } else {
      throw new AdminError(`Attribute "${key}" must be a string, number, or boolean`, 400);
    }
  }

  return Object.keys(result).length > 0 ? result : null;
}

function parseVariantList(
  raw: unknown,
  mode: "create" | "update",
): VariantUpdateInput[] {
  if (!Array.isArray(raw)) {
    throw new AdminError("Variants must be an array", 400);
  }
  if (raw.length === 0) {
    throw new AdminError("At least one variant is required", 400);
  }
  if (raw.length > MAX_VARIANTS) {
    throw new AdminError(`A product can have at most ${MAX_VARIANTS} variants`, 400);
  }

  const seenIds = new Set<string>();

  return raw.map((entry, index) => {
    const n = index + 1;
    if (!isObject(entry)) {
      throw new AdminError(`Variant ${n} is invalid`, 400);
    }

    const rawId = entry.id;
    let id: string | undefined;
    if (rawId !== undefined && rawId !== null && rawId !== "") {
      if (typeof rawId !== "string" || rawId.trim().length === 0) {
        throw new AdminError(`Variant ${n} has an invalid id`, 400);
      }
      id = rawId.trim();
      if (seenIds.has(id)) {
        throw new AdminError("Each variant can appear only once", 400);
      }
      seenIds.add(id);
    }

    if (id) {
      if (mode === "create") {
        throw new AdminError(
          `Variant ${n} cannot specify an id when creating a product`,
          400,
        );
      }
      const update: ExistingVariantUpdate = { id };
      if (entry.color !== undefined) {
        update.color = requiredString(entry.color, `Variant ${n} color`, 50);
      }
      if (entry.size !== undefined) {
        update.size = requiredString(entry.size, `Variant ${n} size`, 50);
      }
      if (entry.price !== undefined) {
        update.price = nonNegativeInteger(entry.price, `Variant ${n} price`, MAX_PRICE);
      }
      if (entry.stock !== undefined) {
        update.stock = nonNegativeInteger(entry.stock, `Variant ${n} stock`, MAX_STOCK);
      }
      if (entry.sku !== undefined) {
        update.sku = parseSkuField(entry.sku, n);
      }
      if (entry.isActive !== undefined) {
        update.isActive = booleanValue(entry.isActive, `Variant ${n} active status`);
      }
      if (entry.lowStockThreshold !== undefined) {
        update.lowStockThreshold = parseLowStockThreshold(entry.lowStockThreshold, n);
      }
      return update;
    }

    const variant: NewVariantInput = {
      color: requiredString(entry.color, `Variant ${n} color`, 50),
      size: requiredString(entry.size, `Variant ${n} size`, 50),
      price: nonNegativeInteger(entry.price, `Variant ${n} price`, MAX_PRICE),
      stock: nonNegativeInteger(entry.stock, `Variant ${n} stock`, MAX_STOCK),
      sku: entry.sku === undefined ? null : parseSkuField(entry.sku, n),
      isActive:
        entry.isActive === undefined ? true : booleanValue(entry.isActive, `Variant ${n} active status`),
      lowStockThreshold:
        entry.lowStockThreshold === undefined
          ? null
          : parseLowStockThreshold(entry.lowStockThreshold, n),
    };
    return variant;
  });
}

export function parseProductCreateInput(body: Record<string, unknown>): ProductCreateInput {
  const name = requiredString(body.name, "Product name", 120);
  const slug = body.slug === undefined ? null : parseSlugField(body.slug);
  const categoryId = requiredString(body.categoryId, "Category", 60);
  const description = requiredString(body.description, "Description", 5000);
  const price = nonNegativeInteger(body.price, "Base price", MAX_PRICE);

  let compareAtPrice: number | null = null;
  if (body.compareAtPrice !== undefined && body.compareAtPrice !== null) {
    compareAtPrice = nonNegativeInteger(body.compareAtPrice, "Compare-at price", MAX_PRICE);
  }

  const imageUrl =
    body.imageUrl === undefined
      ? null
      : optionalTextOrNull(body.imageUrl, "Image URL", 500);
  const attributes = body.attributes === undefined ? null : parseAttributesField(body.attributes);
  const isActive =
    body.isActive === undefined ? true : booleanValue(body.isActive, "Active status");
  const isFeatured =
    body.isFeatured === undefined ? false : booleanValue(body.isFeatured, "Featured status");

  if (body.variants === undefined) {
    throw new AdminError("At least one variant is required", 400);
  }
  const parsedVariants = parseVariantList(body.variants, "create");
  if (parsedVariants.some((variant) => "id" in variant)) {
    throw new AdminError("New variants cannot specify an id", 400);
  }

  return {
    name,
    slug,
    categoryId,
    description,
    price,
    compareAtPrice,
    imageUrl,
    attributes,
    isActive,
    isFeatured,
    variants: parsedVariants as NewVariantInput[],
  };
}

export function parseProductUpdateInput(body: Record<string, unknown>): ProductUpdateInput {
  const input: ProductUpdateInput = {};

  if ("name" in body) input.name = requiredString(body.name, "Product name", 120);
  if ("slug" in body) input.slug = parseSlugField(body.slug);
  if ("categoryId" in body) input.categoryId = requiredString(body.categoryId, "Category", 60);
  if ("description" in body) input.description = requiredString(body.description, "Description", 5000);
  if ("price" in body) input.price = nonNegativeInteger(body.price, "Base price", MAX_PRICE);
  if ("compareAtPrice" in body) {
    input.compareAtPrice =
      body.compareAtPrice === null
        ? null
        : nonNegativeInteger(body.compareAtPrice, "Compare-at price", MAX_PRICE);
  }
  if ("imageUrl" in body) {
    input.imageUrl = optionalTextOrNull(body.imageUrl, "Image URL", 500);
  }
  if ("attributes" in body) input.attributes = parseAttributesField(body.attributes);
  if ("isActive" in body) input.isActive = booleanValue(body.isActive, "Active status");
  if ("isFeatured" in body) input.isFeatured = booleanValue(body.isFeatured, "Featured status");
  if ("variants" in body) input.variants = parseVariantList(body.variants, "update");

  if (Object.keys(input).length === 0) {
    throw new AdminError("No product fields were provided to update", 400);
  }
  return input;
}
