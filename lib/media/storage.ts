import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { execFile } from 'child_process';
import { promisify } from 'util';
import sharp from 'sharp';
import prisma from '@/lib/db';

const execFileAsync = promisify(execFile);

const UPLOAD_BASE_DIR = path.resolve(process.cwd(), 'public', 'uploads');
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
  'image/bmp',
  'image/x-ms-bmp',
  'image/tiff',
  'image/svg+xml',
  'image/heic',
  'image/heif',
  'image/x-icon',
  'image/vnd.microsoft.icon',
]);

const ALLOWED_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.avif',
  '.gif',
  '.bmp',
  '.tif',
  '.tiff',
  '.svg',
  '.heic',
  '.heif',
  '.ico',
]);

const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/ogg',
  'video/x-m4v',
  'video/x-matroska',
  'video/x-msvideo',
  'video/mpeg',
  'video/3gpp',
]);

const ALLOWED_VIDEO_EXTENSIONS = new Set([
  '.mp4',
  '.webm',
  '.mov',
  '.m4v',
  '.ogv',
  '.ogg',
  '.mkv',
  '.avi',
  '.mpeg',
  '.mpg',
  '.3gp',
]);

const VIDEO_EXT_MIME_MAP: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.m4v': 'video/mp4',
  '.ogv': 'video/ogg',
  '.ogg': 'video/ogg',
  '.mkv': 'video/x-matroska',
  '.avi': 'video/x-msvideo',
  '.mpeg': 'video/mpeg',
  '.mpg': 'video/mpeg',
  '.3gp': 'video/3gpp',
};

const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB raw image upload cap
const MAX_VIDEO_SIZE_BYTES = 80 * 1024 * 1024; // 80 MB video upload cap

export function ensureUploadDir() {
  if (!fs.existsSync(UPLOAD_BASE_DIR)) {
    fs.mkdirSync(UPLOAD_BASE_DIR, { recursive: true });
  }
}

export interface ProcessedMedia {
  id: string;
  url: string;
  filename: string;
  mimeType: string;
  originalSize: number;
  fileSize: number;
  savedPercent: number;
  width: number;
  height: number;
  alt?: string;
}

function resolveImageMimeOrExt(originalFilename: string, rawMimeType: string): { valid: boolean; kind: 'image' | 'video'; effectiveMime: string; ext: string } {
  const normalizedMime = (rawMimeType || '').trim().toLowerCase();
  const ext = path.extname(originalFilename || '').trim().toLowerCase();

  if (ALLOWED_VIDEO_MIMES.has(normalizedMime) || (normalizedMime.startsWith('video/') && ALLOWED_VIDEO_EXTENSIONS.has(ext))) {
    const safeExt = ALLOWED_VIDEO_EXTENSIONS.has(ext) ? ext : '.mp4';
    return { valid: true, kind: 'video', effectiveMime: VIDEO_EXT_MIME_MAP[safeExt] || normalizedMime || 'video/mp4', ext: safeExt };
  }

  if ((!normalizedMime || normalizedMime === 'application/octet-stream') && ALLOWED_VIDEO_EXTENSIONS.has(ext)) {
    return { valid: true, kind: 'video', effectiveMime: VIDEO_EXT_MIME_MAP[ext] || 'video/mp4', ext };
  }

  if (ALLOWED_MIME_TYPES.has(normalizedMime)) {
    return { valid: true, kind: 'image', effectiveMime: normalizedMime, ext };
  }

  if ((!normalizedMime || normalizedMime === 'application/octet-stream') && ALLOWED_EXTENSIONS.has(ext)) {
    return { valid: true, kind: 'image', effectiveMime: `image/${ext.replace('.', '')}`, ext };
  }

  if (normalizedMime.startsWith('image/') && ALLOWED_EXTENSIONS.has(ext)) {
    return { valid: true, kind: 'image', effectiveMime: normalizedMime, ext };
  }

  return { valid: false, kind: 'image', effectiveMime: normalizedMime, ext };
}

export async function processAndSaveImage(
  buffer: Buffer,
  originalFilename: string,
  mimeType: string,
  altText?: string
): Promise<ProcessedMedia> {
  ensureUploadDir();

  const { valid, kind, effectiveMime, ext } = resolveImageMimeOrExt(originalFilename, mimeType);
  if (!valid) {
    throw new Error(
      `Unsupported media type "${mimeType || ext || 'unknown'}". Allowed images: JPG, PNG, WebP, AVIF, GIF, BMP, TIFF, SVG, HEIC, ICO. Allowed videos: MP4, WebM, MOV, M4V, OGV, MKV, AVI.`
    );
  }

  const originalSize = buffer.length;
  const safeBaseName = path.basename(originalFilename || 'media').replace(/[^a-zA-Z0-9.-]/g, '_');
  const uniqueId = crypto.randomBytes(8).toString('hex');

  if (kind === 'video') {
    if (buffer.length > MAX_VIDEO_SIZE_BYTES) {
      throw new Error(`Video file size ${(buffer.length / (1024 * 1024)).toFixed(2)}MB exceeds maximum 80MB limit.`);
    }

    const rawFilename = `${Date.now()}-${uniqueId}-raw${ext || '.mp4'}`;
    const rawPath = path.join(UPLOAD_BASE_DIR, rawFilename);
    await fs.promises.writeFile(rawPath, buffer);

    let targetFilename = `${Date.now()}-${uniqueId}.mp4`;
    let targetPath = path.join(UPLOAD_BASE_DIR, targetFilename);
    let finalMime = 'video/mp4';
    let finalSize = buffer.length;

    try {
      // Automatically remove bottom-right AI/stock corner watermarks & trim 2% border via ffmpeg
      await execFileAsync(
        'ffmpeg',
        [
          '-y',
          '-i',
          rawPath,
          '-vf',
          'delogo=x=iw*0.84:y=ih*0.86:w=iw*0.15:h=ih*0.13:show=0,crop=iw*0.96:ih*0.96:iw*0.02:ih*0.02,scale=trunc(iw/2)*2:trunc(ih/2)*2',
          '-c:v',
          'libx264',
          '-preset',
          'fast',
          '-crf',
          '23',
          '-c:a',
          'aac',
          '-b:a',
          '128k',
          '-movflags',
          '+faststart',
          targetPath,
        ],
        { timeout: 60000 }
      );
      const stat = await fs.promises.stat(targetPath);
      if (stat.size > 0) {
        finalSize = stat.size;
        await fs.promises.unlink(rawPath).catch(() => {});
      } else {
        throw new Error('Empty ffmpeg output');
      }
    } catch {
      targetFilename = `${Date.now()}-${uniqueId}${ext || '.mp4'}`;
      targetPath = path.join(UPLOAD_BASE_DIR, targetFilename);
      await fs.promises.rename(rawPath, targetPath);
      finalMime = effectiveMime;
      finalSize = buffer.length;
    }

    const publicUrl = `/uploads/${targetFilename}`;

    const record = await prisma.articleImage.create({
      data: {
        url: publicUrl,
        filename: targetFilename,
        alt: altText || safeBaseName,
        fileSize: finalSize,
        mimeType: finalMime,
        width: null,
        height: null,
      },
    });

    return {
      id: record.id,
      url: publicUrl,
      filename: targetFilename,
      mimeType: finalMime,
      originalSize,
      fileSize: finalSize,
      savedPercent: originalSize > 0 ? Math.max(0, Math.round(((originalSize - finalSize) / originalSize) * 100)) : 0,
      width: 0,
      height: 0,
      alt: record.alt || undefined,
    };
  }

  if (buffer.length > MAX_FILE_SIZE_BYTES) {
    throw new Error(`File size ${(buffer.length / (1024 * 1024)).toFixed(2)}MB exceeds maximum 20MB limit.`);
  }

  const targetFilename = `${Date.now()}-${uniqueId}.webp`;
  const targetPath = path.join(UPLOAD_BASE_DIR, targetFilename);

  const isAnimatedGif = effectiveMime === 'image/gif' || ext === '.gif';
  const isSvg = effectiveMime === 'image/svg+xml' || ext === '.svg';

  const sharpInstance = isSvg
    ? sharp(buffer, { density: 200 })
    : isAnimatedGif
    ? sharp(buffer, { animated: true })
    : sharp(buffer);

  const { data: optimizedBuffer, info } = await sharpInstance
    .rotate()
    .resize({
      width: 1600,
      height: 1600,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .webp({
      quality: 78,
      effort: 5,
    })
    .toBuffer({ resolveWithObject: true });

  await fs.promises.writeFile(targetPath, optimizedBuffer);

  const publicUrl = `/uploads/${targetFilename}`;
  const fileSize = optimizedBuffer.length;
  const savedPercent =
    originalSize > 0
      ? Math.max(0, Math.round(((originalSize - fileSize) / originalSize) * 100))
      : 0;

  const record = await prisma.articleImage.create({
    data: {
      url: publicUrl,
      filename: targetFilename,
      alt: altText || safeBaseName,
      fileSize,
      mimeType: 'image/webp',
      width: info.width || null,
      height: info.height || null,
    },
  });

  return {
    id: record.id,
    url: publicUrl,
    filename: targetFilename,
    mimeType: 'image/webp',
    originalSize,
    fileSize,
    savedPercent,
    width: info.width || 0,
    height: info.height || 0,
    alt: record.alt || undefined,
  };
}

export async function deleteMedia(id: string): Promise<boolean> {
  const media = await prisma.articleImage.findUnique({ where: { id } });
  if (!media) return false;

  const filePath = path.join(UPLOAD_BASE_DIR, path.basename(media.filename));
  if (fs.existsSync(filePath)) {
    try {
      await fs.promises.unlink(filePath);
    } catch (e) {
      console.warn('Failed to delete media file from disk:', e);
    }
  }

  await prisma.articleImage.delete({ where: { id } });
  return true;
}
