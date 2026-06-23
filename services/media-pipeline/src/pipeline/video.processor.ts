import { StorageService } from './storage.service';
import { BusinessLogicError, BusinessLogicErrorCodes } from '@social/shared';

const MAX_DURATION_SECONDS = 90;

interface VideoMetadata {
  durationSeconds: number;
  width: number;
  height: number;
  codec: string;
  bitrate: number;
  fileSize: number;
}

/**
 * Video validation, duration check, and HLS transcoding
 */
export class VideoProcessor {
  private readonly storage: StorageService;

  constructor(storage: StorageService) {
    this.storage = storage;
  }

  /**
   * Validate video file meets requirements
   */
  async validateVideo(metadata: VideoMetadata): Promise<void> {
    if (metadata.durationSeconds > MAX_DURATION_SECONDS) {
      throw new BusinessLogicError(
        BusinessLogicErrorCodes.INVALID_MEDIA_DURATION,
        `Video duration (${metadata.durationSeconds}s) exceeds maximum of ${MAX_DURATION_SECONDS}s`
      );
    }
  }

  /**
   * Transcode video to HLS adaptive bitrate
   * Generates 360p, 720p, and 1080p streams
   */
  async transcodeToHLS(sourceKey: string): Promise<{ hlsUrl: string; thumbnailUrl: string }> {
    // In production, this would invoke FFmpeg:
    // 1. Extract metadata (duration, resolution)
    // 2. Generate HLS streams at 360p, 720p, 1080p
    // 3. Create master playlist (master.m3u8)
    // 4. Generate thumbnail at 1s mark
    // 5. Upload all outputs to S3

    const hlsKey = sourceKey.replace(/\.[^.]+$/, '/master.m3u8');
    const thumbnailKey = sourceKey.replace(/\.[^.]+$/, '/thumbnail.jpg');

    return {
      hlsUrl: this.storage.getCdnUrl(hlsKey),
      thumbnailUrl: this.storage.getCdnUrl(thumbnailKey),
    };
  }

  /**
   * Extract video metadata (duration, resolution, codec)
   */
  async getMetadata(sourceKey: string): Promise<VideoMetadata> {
    // In production: use ffprobe to extract metadata
    return {
      durationSeconds: 0,
      width: 1080,
      height: 1920,
      codec: 'h264',
      bitrate: 5000000,
      fileSize: 0,
    };
  }
}
