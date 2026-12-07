/**
 * CourseHub — Video Controller
 * 
 * Handles HTTP requests for video and course metadata operations.
 */
import {
  createVideoUploadUrl,
  createVideoPlaybackUrl,
} from '../services/s3.services.js';
import { VideoService } from '../services/video.service.js';

export class VideoController {
  /**
   * GET /api/videos
   * Query parameters: category, search, status
   */
  static async getAllVideos(req, res, next) {
    try {
      const { category, search, status } = req.query;
      const videos = await VideoService.listVideos({ category, search, status });

      res.status(200).json({
        success: true,
        count: videos.length,
        filters: {
          category: category || 'All',
          search: search || null,
        },
        data: videos,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /api/videos/:id
   */
  static async getVideoById(req, res, next) {
    try {
      const { id } = req.params;
      const video = await VideoService.getVideoById(id);

      if (!video) {
        return res.status(404).json({
          success: false,
          error: 'Not Found',
          message: `Video or course with ID '${id}' was not found.`,
        });
      }

      res.status(200).json({
        success: true,
        data: video,
      });
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /api/videos
   * Requires Teacher role authentication
   */

  static async createVideo(req, res, next) {
    try {
      const payload = req.body || {};
      const creatorInfo = req.user || {
        name: 'Instructor',
        role: 'Teacher',
      };

      // Pass the uploaded video's S3 key to the service.
      const createdVideo = await VideoService.createVideo(
        {
          ...payload,
          rawS3Key:
            typeof payload.rawS3Key === 'string'
              ? payload.rawS3Key.trim()
              : '',
        },
        creatorInfo
      );

      return res.status(201).json({
        success: true,
        message: 'Video metadata saved to DynamoDB successfully',
        data: createdVideo,
      });
    } catch (err) {
      next(err);
    }
  }


  static async getUploadUrl(req, res, next) {
    try {
      const { fileName, contentType } = req.body || {};

      if (
        typeof fileName !== 'string' ||
        !fileName.trim() ||
        typeof contentType !== 'string'
      ) {
        return res.status(400).json({
          success: false,
          message: 'fileName and contentType are required.',
        });
      }

      const result = await createVideoUploadUrl({
        fileName: fileName.trim(),
        contentType,
      });

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  static async getPlaybackUrl(req, res, next) {
    try {
      const { id } = req.params;

      const video = await VideoService.getVideoById(id);

      if (!video) {
        return res.status(404).json({
          success: false,
          message: 'Video or course not found.',
        });
      }

      if (!video.rawS3Key) {
        return res.status(404).json({
          success: false,
          message: 'No uploaded source video is linked to this course.',
        });
      }

      const result = await createVideoPlaybackUrl({
        key: video.rawS3Key,
      });

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
}
