
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} from '@aws-sdk/client-s3';

import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'node:crypto';

const s3 = new S3Client({
  region: process.env.AWS_REGION || 'ap-south-1',
});

const RAW_BUCKET =
  process.env.S3_VIDEO_UPLOAD_BUCKET ||
  'coursehub-raw-videos-2026-mca';

// Generate a temporary URL for uploading a video.
export async function createVideoUploadUrl({ fileName, contentType }) {
  if (!RAW_BUCKET) {
    throw new Error('S3_VIDEO_UPLOAD_BUCKET is not configured');
  }

  const allowedTypes = [
    'video/mp4',
    'video/webm',
    'video/quicktime',
  ];

  if (!allowedTypes.includes(contentType)) {
    throw new Error(
      'Unsupported video type. Use MP4, WebM, or MOV.'
    );
  }

  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const key = `uploads/${randomUUID()}-${safeName}`;

  const command = new PutObjectCommand({
    Bucket: RAW_BUCKET,
    Key: key,
    ContentType: contentType,
  });

  const uploadUrl = await getSignedUrl(s3, command, {
    expiresIn: 300,
  });

  return {
    uploadUrl,
    key,
    bucket: RAW_BUCKET,
    expiresInSeconds: 300,
    contentType,
  };
}

// Generate a temporary playback URL for a private S3 video.
export async function createVideoPlaybackUrl({ key }) {
  if (typeof key !== 'string' || !key.startsWith('uploads/')) {
    throw new Error('A valid uploaded video key is required.');
  }

  const command = new GetObjectCommand({
    Bucket: RAW_BUCKET,
    Key: key,
  });

  const playbackUrl = await getSignedUrl(s3, command, {
    expiresIn: 300,
  });

  return {
    playbackUrl,
    expiresInSeconds: 300,
  };
}
