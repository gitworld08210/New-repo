import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { SystemError, SystemErrorCodes } from '@social/shared';

export interface StorageConfig {
  endpoint: string;
  bucket: string;
  accessKey: string;
  secretKey: string;
  region?: string;
  cdnBaseUrl?: string;
}

/**
 * S3/MinIO client wrapper with CDN URL generation
 */
export class StorageService {
  private readonly s3: S3Client;
  private readonly bucket: string;
  private readonly cdnBaseUrl: string;

  constructor(config: StorageConfig) {
    this.bucket = config.bucket;
    this.cdnBaseUrl = config.cdnBaseUrl || config.endpoint;

    this.s3 = new S3Client({
      endpoint: config.endpoint,
      region: config.region || 'us-east-1',
      credentials: {
        accessKeyId: config.accessKey,
        secretAccessKey: config.secretKey,
      },
      forcePathStyle: true, // Required for MinIO
    });
  }

  /**
   * Upload a file to S3/MinIO
   */
  async upload(key: string, body: Buffer, contentType: string): Promise<string> {
    try {
      await this.s3.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Body: body,
          ContentType: contentType,
        })
      );
      return this.getCdnUrl(key);
    } catch (error: any) {
      throw new SystemError(SystemErrorCodes.EXTERNAL_SERVICE_ERROR, `Upload failed: ${error.message}`);
    }
  }

  /**
   * Generate a presigned URL for direct upload
   */
  async getPresignedUploadUrl(key: string, contentType: string, expiresIn: number = 3600): Promise<string> {
    try {
      const command = new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ContentType: contentType,
      });
      return await getSignedUrl(this.s3, command, { expiresIn });
    } catch (error: any) {
      throw new SystemError(SystemErrorCodes.EXTERNAL_SERVICE_ERROR, `Presigned URL generation failed: ${error.message}`);
    }
  }

  /**
   * Generate a presigned URL for download
   */
  async getPresignedDownloadUrl(key: string, expiresIn: number = 3600): Promise<string> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });
      return await getSignedUrl(this.s3, command, { expiresIn });
    } catch (error: any) {
      throw new SystemError(SystemErrorCodes.EXTERNAL_SERVICE_ERROR, `Presigned URL generation failed: ${error.message}`);
    }
  }

  /**
   * Delete a file from storage
   */
  async delete(key: string): Promise<void> {
    try {
      await this.s3.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: key,
        })
      );
    } catch (error: any) {
      throw new SystemError(SystemErrorCodes.EXTERNAL_SERVICE_ERROR, `Delete failed: ${error.message}`);
    }
  }

  /**
   * Generate CDN URL for a stored file
   */
  getCdnUrl(key: string): string {
    return `${this.cdnBaseUrl}/${key}`;
  }
}
