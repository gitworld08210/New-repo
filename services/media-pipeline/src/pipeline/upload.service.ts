import { randomUUID } from 'crypto';
import { StorageService } from './storage.service';
import {
  BusinessLogicError,
  BusinessLogicErrorCodes,
  ResourceError,
  ResourceErrorCodes,
} from '@social/shared';

interface MultipartUpload {
  uploadId: string;
  key: string;
  parts: { partNumber: number; size: number; uploaded: boolean }[];
  totalSize: number;
  contentType: string;
  createdAt: Date;
}

const MAX_IMAGE_SIZE = 20 * 1024 * 1024; // 20MB
const MAX_VIDEO_SIZE = 500 * 1024 * 1024; // 500MB

/**
 * Multipart upload service with presigned URLs for S3/MinIO
 */
export class UploadService {
  private readonly storage: StorageService;
  private uploads: Map<string, MultipartUpload> = new Map();

  constructor(storage: StorageService) {
    this.storage = storage;
  }

  /**
   * Initiate a multipart upload and get presigned URLs for each part
   */
  async initiateUpload(input: {
    fileName: string;
    contentType: string;
    fileSize: number;
    userId: string;
  }): Promise<{ uploadId: string; presignedUrl: string; key: string }> {
    const isVideo = input.contentType.startsWith('video/');
    const maxSize = isVideo ? MAX_VIDEO_SIZE : MAX_IMAGE_SIZE;

    if (input.fileSize > maxSize) {
      throw new BusinessLogicError(
        BusinessLogicErrorCodes.INVALID_MEDIA_SIZE,
        `File size exceeds maximum of ${maxSize / (1024 * 1024)}MB`
      );
    }

    const uploadId = randomUUID();
    const ext = input.fileName.split('.').pop() || '';
    const key = `uploads/${input.userId}/${uploadId}.${ext}`;

    const presignedUrl = await this.storage.getPresignedUploadUrl(key, input.contentType);

    this.uploads.set(uploadId, {
      uploadId,
      key,
      parts: [],
      totalSize: input.fileSize,
      contentType: input.contentType,
      createdAt: new Date(),
    });

    return { uploadId, presignedUrl, key };
  }

  /**
   * Complete an upload and return the CDN URL
   */
  async completeUpload(uploadId: string): Promise<{ url: string; key: string }> {
    const upload = this.uploads.get(uploadId);
    if (!upload) {
      throw new ResourceError(ResourceErrorCodes.NOT_FOUND, 'Upload not found');
    }

    const url = this.storage.getCdnUrl(upload.key);
    this.uploads.delete(uploadId);

    return { url, key: upload.key };
  }
}
