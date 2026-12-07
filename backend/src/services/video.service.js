
import {
  GetCommand,
  PutCommand,
  ScanCommand,
} from '@aws-sdk/lib-dynamodb';

import { dynamoDB, TABLE_NAME } from './dynamodb.service.js';

export class VideoService {
  static async listVideos(filters = {}) {
    // Read actual course records from DynamoDB.
    const result = await dynamoDB.send(
      new ScanCommand({
        TableName: TABLE_NAME,
      })
    );

    let videos = result.Items || [];

    // Keep the existing search and category filters.
    if (filters.category && filters.category !== 'All') {
      videos = videos.filter(
        (video) => video.category === filters.category
      );
    }

    if (filters.search) {
      const keyword = filters.search.toLowerCase();

      videos = videos.filter((video) =>
        [
          video.title,
          video.description,
          video.instructor,
          ...(video.tags || []),
        ]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(keyword))
      );
    }

    if (filters.status) {
      videos = videos.filter(
        (video) => video.status === filters.status
      );
    }

    return videos;
  }

  static async getVideoById(id) {
    const result = await dynamoDB.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: { videoId: id },
      })
    );

    return result.Item || null;
  }

  static async createVideo(payload, creatorInfo = {}) {
    const timestamp = new Date().toISOString();

    const generatedId = `course-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .substring(2, 7)}`;

    const newVideo = {
      videoId: generatedId,
      id: generatedId,

      title: payload.title.trim(),
      description: (payload.description || '').trim(),
      category: payload.category.trim(),

      instructor:
        payload.instructor?.trim() ||
        creatorInfo.name ||
        'Instructor',

      instructorRole:
        payload.instructorRole?.trim() || 'Course Instructor',

      duration: payload.duration?.trim() || '0h 00m',
      lessonsCount: Number(payload.lessonsCount) || 1,
      level: payload.level?.trim() || 'Beginner',

      rating: 5,
      reviewsCount: 0,
      studentsCount: '0',

      status: payload.status || 'draft',

      tags: Array.isArray(payload.tags)
        ? payload.tags
        : [payload.category.trim()],

      // S3 key of the uploaded source video.
      // Example: uploads/unique-id-test.mp4
      rawS3Key:
        typeof payload.rawS3Key === 'string'
          ? payload.rawS3Key.trim()
          : '',

      // Reserved for the processed HLS manifest URL/path.
      targetHlsManifest: '',

      createdBy: creatorInfo.id || 'usr_dev_teacher',
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await dynamoDB.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: newVideo,
        ConditionExpression: 'attribute_not_exists(videoId)',
      })
    );

    return newVideo;
  }
}
