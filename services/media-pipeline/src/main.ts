import { StorageService } from './pipeline/storage.service';
import { UploadService } from './pipeline/upload.service';
import { ImageProcessor } from './pipeline/image.processor';
import { VideoProcessor } from './pipeline/video.processor';

const PORT = Number(process.env.PORT ?? 3013);

async function bootstrap(): Promise<void> {
  const storageService = new StorageService({
    endpoint: process.env.STORAGE_ENDPOINT || 'http://localhost:9000',
    bucket: process.env.STORAGE_BUCKET || 'social-media',
    accessKey: process.env.STORAGE_ACCESS_KEY || 'minioadmin',
    secretKey: process.env.STORAGE_SECRET_KEY || 'minioadmin',
    cdnBaseUrl: process.env.CDN_BASE_URL || 'http://localhost:9000/social-media',
  });

  const uploadService = new UploadService(storageService);
  const imageProcessor = new ImageProcessor(storageService);
  const videoProcessor = new VideoProcessor(storageService);

  console.log(`media-pipeline ready on port ${PORT}`);
  console.log('Services initialized: upload, image-processor, video-processor');
}

if (require.main === module) {
  void bootstrap();
}
