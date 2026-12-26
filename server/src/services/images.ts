import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import env from '../config/env.js';
import { ApiError } from '../middleware/error.js';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGE_COUNT = 5;
const MAX_IMAGE_PIXELS = 25_000_000;

type ImageFormat = 'jpeg' | 'png' | 'webp' | 'gif';

const formats = new Map<string, ImageFormat>([
  ['.jpg', 'jpeg'], ['.jpeg', 'jpeg'], ['.png', 'png'], ['.webp', 'webp'], ['.gif', 'gif'],
]);

const uploadDirectory = path.resolve(env.UPLOAD_DIR);
mkdirSync(uploadDirectory, { recursive: true });

export interface StoredImage {
  url: string;
  path: string;
}

export function imageFormat(filename: string): ImageFormat | undefined {
  return formats.get(path.extname(filename).toLowerCase());
}

function matchesSignature(buffer: Buffer, format: ImageFormat): boolean {
  switch (format) {
    case 'jpeg': return buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
    case 'png': return buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    case 'gif': return ['GIF87a', 'GIF89a'].includes(buffer.toString('ascii', 0, 6));
    case 'webp': return buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  }
}

async function validateImage(file: Express.Multer.File): Promise<{ buffer: Buffer; extension: string }> {
  if (!file.buffer.length) throw new ApiError(400, 'Image is empty');
  if (file.buffer.length > MAX_IMAGE_BYTES) throw new ApiError(413, 'Image must be at most 5 MB');
  const format = imageFormat(file.originalname);
  if (!format || !matchesSignature(file.buffer, format)) {
    throw new ApiError(400, 'Image content does not match an allowed file format');
  }

  let buffer: Buffer;
  try {
    // Decode and rebuild the image to ensure valid pixel data and remove metadata.
    const image = sharp(file.buffer, { animated: true, failOn: 'warning', limitInputPixels: MAX_IMAGE_PIXELS });
    const metadata = await image.metadata();
    const height = metadata.pageHeight ?? metadata.height;
    if (metadata.format !== format || !metadata.width || !height ||
        metadata.width * height * (metadata.pages ?? 1) > MAX_IMAGE_PIXELS) {
      throw new ApiError(400, 'Image format or dimensions are invalid (maximum 25 megapixels across all frames)');
    }
    if (format === 'jpeg') image.autoOrient();
    buffer = await image.toFormat(format).toBuffer();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, 'Invalid image content or image dimensions');
  }
  if (buffer.length > MAX_IMAGE_BYTES) throw new ApiError(413, 'Processed image must be at most 5 MB');
  return { buffer, extension: format === 'jpeg' ? 'jpg' : format };
}

async function removeFile(filename: string): Promise<void> {
  try {
    await unlink(filename);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') console.error('[upload cleanup]', error);
  }
}

export function removeStoredImage(image: StoredImage): Promise<void> {
  return removeFile(image.path);
}

// Only files created for listings can be removed through listing deletion.
export function isListingImage(url: string): boolean {
  return /^\/uploads\/listing-[a-f0-9-]{36}\.(jpg|png|webp|gif)$/.test(url);
}

export async function removeListingImages(urls: string[]): Promise<void> {
  const files = urls.filter(isListingImage);
  await Promise.all(files.map(url => removeFile(path.join(uploadDirectory, path.basename(url)))));
}

async function persistImage(buffer: Buffer, extension: string, prefix: string): Promise<StoredImage> {
  const filename = `${prefix}${randomUUID()}.${extension}`;
  const finalPath = path.join(uploadDirectory, filename);
  const temporaryPath = path.join(uploadDirectory, `.${filename}.tmp`);
  let temporaryCreated = false;
  try {
    // Publish only complete files. Express static ignores the temporary dotfile.
    await writeFile(temporaryPath, buffer, { flag: 'wx' });
    temporaryCreated = true;
    await rename(temporaryPath, finalPath);
  } catch (error) {
    if (temporaryCreated || (error as NodeJS.ErrnoException).code !== 'EEXIST') await removeFile(temporaryPath);
    throw error;
  }
  return { url: `/uploads/${filename}`, path: finalPath };
}

export async function storeImages(files: Express.Multer.File[], purpose?: 'listing'): Promise<StoredImage[]> {
  if (files.length === 0 || files.length > MAX_IMAGE_COUNT) {
    throw new ApiError(400, 'Upload between one and five images');
  }
  // Validate every file before publishing any of them. Preserve upload order.
  const validated: Awaited<ReturnType<typeof validateImage>>[] = [];
  for (const file of files) validated.push(await validateImage(file));

  const stored: StoredImage[] = [];
  try {
    const prefix = purpose === 'listing' ? 'listing-' : '';
    for (const image of validated) stored.push(await persistImage(image.buffer, image.extension, prefix));
    return stored;
  } catch (error) {
    await Promise.all(stored.map(removeStoredImage));
    throw error;
  }
}
