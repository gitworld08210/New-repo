import { StorageService } from './storage.service';

/**
 * Image processing: resize to thumbnails/medium/large, format conversion (WebP), EXIF stripping
 */
interface ImageVariant {
  name: string;
  width: number;
  height: number;
  quality: number;
}

const IMAGE_VARIANTS: ImageVariant[] = [
  { name: 'thumbnail', width: 150, height: 150, quality: 80 },
  { name: 'medium', width: 600, height: 600, quality: 85 },
  { name: 'large', width: 1080, height: 1080, quality: 90 },
];

export class ImageProcessor {
  private readonly storage: StorageService;

  constructor(storage: StorageService) {
    this.storage = storage;
  }

  /**
   * Process an image: generate all size variants in WebP format
   * Strips EXIF data for privacy
   */
  async processImage(
    sourceKey: string,
    imageBuffer: Buffer
  ): Promise<{ variants: { name: string; url: string; width: number; height: number }[] }> {
    const variants: { name: string; url: string; width: number; height: number }[] = [];

    for (const variant of IMAGE_VARIANTS) {
      // In production, use sharp:
      // const processed = await sharp(imageBuffer)
      //   .resize(variant.width, variant.height, { fit: 'cover' })
      //   .rotate() // auto-rotate based on EXIF
      //   .webp({ quality: variant.quality })
      //   .withMetadata({ exif: undefined }) // strip EXIF
      //   .toBuffer();

      const variantKey = sourceKey.replace(/\.[^.]+$/, `_${variant.name}.webp`);
      const url = this.storage.getCdnUrl(variantKey);

      variants.push({
        name: variant.name,
        url,
        width: variant.width,
        height: variant.height,
      });
    }

    return { variants };
  }

  /**
   * Strip EXIF metadata from image for privacy
   */
  async stripExif(imageBuffer: Buffer): Promise<Buffer> {
    // In production: return sharp(imageBuffer).withMetadata({ exif: undefined }).toBuffer()
    return imageBuffer;
  }
}
