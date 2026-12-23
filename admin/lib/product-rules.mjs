export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_IMAGES_PER_PRODUCT = 12;
export const AUDIENCES = new Set(['men', 'women', 'boys', 'girls', 'unisex_kids', 'unisex']);
export const STATUSES = new Set(['draft', 'published', 'archived']);
export const MIME_EXTENSIONS = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

export function decodeImageDataUrl(dataUrl, declaredMime) {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(dataUrl || ''));
  if (!match || match[1] !== declaredMime || !MIME_EXTENSIONS.has(match[1])) {
    throw new Error('An uploaded image is not a valid JPEG, PNG or WebP data URL.');
  }
  const bytes = Buffer.from(match[2], 'base64');
  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES || bytes.toString('base64') !== match[2]) {
    throw new Error('An uploaded image is empty or exceeds the 10 MB limit.');
  }
  const validSignature = declaredMime === 'image/jpeg'
    ? bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
    : declaredMime === 'image/png'
      ? bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
      : bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  if (!validSignature) throw new Error('An uploaded image does not match its declared format.');
  return { bytes, extension: MIME_EXTENSIONS.get(declaredMime) };
}

export function validateProductInput(input, productId, existing, products) {
  if (!input || typeof input !== 'object') throw new Error('Product details are required.');
  const name = String(input.name || '').trim();
  if (!name) throw new Error('Product name is required.');
  if (name.length > 200) throw new Error('Product name is too long.');
  const category = String(input.category || '').trim();
  if (!category) throw new Error('Category is required.');
  const targetAudience = String(input.targetAudience || 'unisex').trim().toLowerCase();
  if (!AUDIENCES.has(targetAudience)) throw new Error('Choose a valid target audience.');
  const status = String(input.status || 'draft').trim().toLowerCase();
  if (!STATUSES.has(status)) throw new Error('Choose a valid publication status.');
  const price = Number(input.price);
  if (!Number.isFinite(price) || price < 0 || price > 100000000) throw new Error('Enter a valid price.');
  const isSale = Boolean(input.isSale);
  let previousPrice = input.previousPrice === null || input.previousPrice === undefined || input.previousPrice === ''
    ? null
    : Number(input.previousPrice);
  if (previousPrice !== null && (!Number.isFinite(previousPrice) || previousPrice < 0 || previousPrice > 100000000)) {
    throw new Error('Enter a valid previous price.');
  }
  if (isSale && (previousPrice === null || previousPrice <= price)) {
    throw new Error('A sale item needs a previous price higher than the current price.');
  }
  if (!isSale) previousPrice = null;
  const stock = Number(input.stock);
  if (!Number.isInteger(stock) || stock < 0 || stock > 10000000) throw new Error('Stock must be a whole number of zero or more.');
  const skuInput = String(input.sku || '').trim();
  const sku = skuInput || `DIOC-${productId.slice(0, 6).toUpperCase()}`;
  if (sku.length > 100) throw new Error('SKU is too long.');
  const duplicateSku = products.find((item) => item.id !== productId && String(item.sku || '').toLowerCase() === sku.toLowerCase());
  if (duplicateSku) throw new Error(`SKU "${sku}" is already used by "${duplicateSku.name}".`);
  const images = Array.isArray(input.images) ? input.images : [];
  if (images.length > MAX_IMAGES_PER_PRODUCT) throw new Error(`A product can have at most ${MAX_IMAGES_PER_PRODUCT} images.`);
  const existingImages = new Map((existing?.images || []).map((image) => [image.id, image]));
  for (const image of images) {
    if (image && typeof image === 'object' && image.id) {
      if (!existingImages.has(image.id)) throw new Error('An existing product image could not be found.');
    } else if (image && typeof image === 'object' && image.dataUrl) {
      decodeImageDataUrl(image.dataUrl, image.mimeType);
    } else {
      throw new Error('An image is missing its data.');
    }
  }
  return {
    name,
    description: String(input.description || '').trim().slice(0, 20000),
    sku,
    category: category.slice(0, 120),
    collection: String(input.collection || '').trim().slice(0, 120),
    targetAudience,
    price,
    previousPrice,
    stock,
    sizes: String(input.sizes || '').trim().slice(0, 500),
    colours: String(input.colours || '').trim().slice(0, 500),
    tags: String(input.tags || '').trim().slice(0, 500),
    featured: Boolean(input.featured),
    isNew: Boolean(input.isNew),
    isSale,
    status,
    images,
  };
}
