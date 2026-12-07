import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Hls from 'hls.js';

import {
  fetchVideoById,
  fetchVideoPlaybackUrl,
} from '../services/videoApi.js';



// const HLS_DEMO_URL = '/hls-multi/master.m3u8';
const HLS_DEMO_URL = '/hls-final-lecture/master.m3u8';

export default function PlayerPage() {
  const { courseId } = useParams();

  const videoRef = useRef(null);
  const hlsRef = useRef(null);

  const [course, setCourse] = useState(null);
  const [playbackUrl, setPlaybackUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [useHlsDemo, setUseHlsDemo] = useState(false);

  const [hlsLevels, setHlsLevels] = useState([]);
  const [selectedQuality, setSelectedQuality] = useState(-1);

  // Load course information and the existing S3 playback URL.
  useEffect(() => {
    let cancelled = false;

    async function loadVideo() {
      setLoading(true);
      setError('');
      setCourse(null);
      setPlaybackUrl('');
      setUseHlsDemo(false);
      setHlsLevels([]);
      setSelectedQuality(-1);

      try {
        const video = await fetchVideoById(courseId);

        if (!video) {
          throw new Error('Course not found.');
        }

        if (cancelled) return;

        setCourse(video);

        // Support common API field names for the uploaded S3 object.
        const rawS3Key =
          video.__rawS3Key__ ||
          video.rawS3Key ||
          video.rawS3Key ||
          video.s3Key ||
          video.videoKey ||
          video.fileKey;

        if (!rawS3Key) {
          setError('No uploaded MP4 is linked to this course yet.');
          return;
        }

        const videoId =
          video.__videoId ||
          video.videoId ||
          video.__id ||
          video.id ||
          courseId;

        const url = await fetchVideoPlaybackUrl(videoId);

        if (cancelled) return;

        if (!url || typeof url !== 'string') {
          throw new Error('The server did not return a valid MP4 playback URL.');
        }

        setPlaybackUrl(url);
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || 'Unable to load this video.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    if (courseId) {
      loadVideo();
    } else {
      setLoading(false);
      setError('No course was selected.');
    }

    return () => {
      cancelled = true;
    };
  }, [courseId]);

  // Switch cleanly between the S3 MP4 and local HLS demo.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let activeHls = null;
    let cancelled = false;

    setError('');
    setHlsLevels([]);
    setSelectedQuality(-1);

    // Destroy the previous HLS instance before changing source.
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    video.pause();
    video.removeAttribute('src');
    video.load();

    const onVideoError = () => {
      if (cancelled) return;

      const mediaError = video.error;

      if (mediaError) {
        setError(
          `Video playback failed (media error ${mediaError.code}). Check the playback URL and video format.`
        );
      }
    };

    video.addEventListener('error', onVideoError);

    async function startPlayback() {
      if (useHlsDemo) {
        if (Hls.isSupported()) {
          const hls = new Hls({
            enableWorker: true,
            capLevelToPlayerSize: false,
          });

          activeHls = hls;
          hlsRef.current = hls;

          hls.on(Hls.Events.MANIFEST_PARSED, () => {
            if (cancelled) return;

            const levels = hls.levels
              .map((level, index) => ({
                index,
                height: level.height,
                width: level.width,
                bitrate: level.bitrate,
              }))
              .sort((a, b) => a.height - b.height);

            setHlsLevels(levels);
            setSelectedQuality(-1);
            hls.currentLevel = -1;
          });

          hls.on(Hls.Events.ERROR, (_event, data) => {
            if (cancelled || !data.fatal) return;

            setError(
              'HLS playback failed. Check that master.m3u8 and all quality playlists and segments exist.'
            );

            hls.destroy();

            if (hlsRef.current === hls) {
              hlsRef.current = null;
            }
          });

          hls.loadSource(HLS_DEMO_URL);
          hls.attachMedia(video);
          return;
        }

        // Safari supports native HLS in compatible versions.
        if (video.canPlayType('application/vnd.apple.mpegurl')) {
          video.src = HLS_DEMO_URL;
          video.load();
          return;
        }

        setError('This browser does not support HLS playback.');
        return;
      }

      // Restore the actual course MP4 when switching back.
      if (!playbackUrl) {
        setError('No valid S3 MP4 playback URL is available for this course.');
        return;
      }

      video.src = playbackUrl;
      video.load();
    }

    startPlayback();

    return () => {
      cancelled = true;
      video.removeEventListener('error', onVideoError);

      if (activeHls) {
        activeHls.destroy();
      }

      if (hlsRef.current === activeHls) {
        hlsRef.current = null;
      }

      video.pause();
      video.removeAttribute('src');
      video.load();
    };
  }, [playbackUrl, useHlsDemo]);

  // Change HLS quality. -1 means automatic quality selection.
  const handleQualityChange = (event) => {
    const level = Number(event.target.value);

    setSelectedQuality(level);

    if (hlsRef.current) {
      hlsRef.current.currentLevel = level;
    }
  };

  if (loading) {
    return (
      <main className="player-page-wrapper">
        <p role="status">Loading course and video...</p>
      </main>
    );
  }

  if (!course && error) {
    return (
      <main className="player-page-wrapper">
        <div className="page-breadcrumb">
          <Link to="/" className="breadcrumb-link">
            Home
          </Link>
          <span className="breadcrumb-separator"> › </span>
          <span className="breadcrumb-current">Video Player</span>
        </div>

        <section
          className="video-player-frame"
          style={{ padding: 24 }}
        >
          <h2>Video unavailable</h2>
          <p role="alert">{error}</p>
          <Link to="/" className="btn-primary-action">
            Browse Courses
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="player-page-wrapper">
      <div className="page-breadcrumb">
        <Link to="/" className="breadcrumb-link">
          Home
        </Link>

        <span className="breadcrumb-separator"> › </span>

        <Link to="/" className="breadcrumb-link">
          Courses
        </Link>

        <span className="breadcrumb-separator"> › </span>

        <span className="breadcrumb-current">
          {course?.title || 'Video Player'}
        </span>
      </div>

      <div className="player-page-content">
        <div className="player-layout-grid">
          <section className="player-main-column">
            <div className="video-player-frame">
              <video
                ref={videoRef}
                controls
                playsInline
                preload="metadata"
                style={{
                  display: 'block',
                  width: '100%',
                  maxHeight: '70vh',
                  backgroundColor: '#000',
                  borderRadius: 8,
                }}
              >
                Your browser does not support HTML video playback.
              </video>
            </div>

            {error && (
              <p
                role="alert"
                style={{ color: '#b91c1c', marginTop: 12 }}
              >
                {error}
              </p>
            )}

            <div
              style={{
                marginTop: 12,
                marginBottom: 16,
              }}
            >
              <button
                type="button"
                className="btn-primary-action"
                onClick={() => {
                  setError('');
                  setUseHlsDemo((current) => !current);
                }}
              >
                {useHlsDemo
                  ? 'Switch back to course MP4'
                  : 'Test HLS streaming'}
              </button>

              {useHlsDemo && hlsLevels.length > 0 && (
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    marginLeft: 12,
                    marginTop: 8,
                  }}
                >
                  <span>Video quality:</span>

                  <select
                    value={selectedQuality}
                    onChange={handleQualityChange}
                    aria-label="Select video quality"
                    style={{
                      padding: '8px 10px',
                      borderRadius: 6,
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#fff',
                      color: '#111827',
                    }}
                  >
                    <option value={-1}>Auto</option>

                    {hlsLevels.map((level) => (
                      <option
                        key={level.index}
                        value={level.index}
                      >
                        {level.height
                          ? `${level.height}p`
                          : `${Math.round(level.bitrate / 1000)} kbps`}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <p
                style={{
                  fontSize: 13,
                  marginTop: 8,
                }}
              >
                {useHlsDemo
                  ? 'Playing the locally generated HLS demo video.'
                  : 'Playing the uploaded course MP4 from S3.'}
              </p>
            </div>

            <div className="player-course-details">
              <div className="player-meta-badges">
                {course?.category && (
                  <span className="category-badge">
                    {course.category}
                  </span>
                )}

                {course?.level && (
                  <span className="badge badge-neutral">
                    {course.level}
                  </span>
                )}

                {course?.duration && (
                  <span className="badge badge-neutral">
                    {course.duration}
                  </span>
                )}

                {course?.status && (
                  <span className="badge badge-neutral">
                    Status: {course.status}
                  </span>
                )}
              </div>

              <h1 className="player-course-title">
                {course?.title || 'Course video'}
              </h1>

              <div className="player-instructor-card">
                <div className="instructor-avatar large-avatar">
                  {(course?.instructor || 'Instructor')
                    .split(' ')
                    .map((part) => part[0])
                    .slice(0, 2)
                    .join('')}
                </div>

                <div>
                  <strong className="instructor-title-name">
                    {course?.instructor || 'Instructor'}
                  </strong>

                  <p className="instructor-subtitle">
                    {course?.instructorRole || 'Course Instructor'}
                  </p>
                </div>
              </div>

              <section className="course-overview-section">
                <h3 className="section-title">Course Overview</h3>

                <p className="overview-text">
                  {course?.description || 'No description available.'}
                </p>
              </section>

              {Array.isArray(course?.tags) &&
                course.tags.length > 0 && (
                  <section className="course-topics-section">
                    <h4 className="topics-heading">Topics Covered</h4>

                    <div className="tag-list">
                      {course.tags.map((tag) => (
                        <span key={tag} className="tag">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </section>
                )}
            </div>
          </section>

          <aside className="player-sidebar-column">
            <div className="sidebar-card">
              <div className="sidebar-card-header">
                <h3 className="sidebar-card-title">
                  Course Information
                </h3>
              </div>

              <div style={{ padding: 16 }}>
                <p>
                  <strong>Instructor:</strong>{' '}
                  {course?.instructor || 'Instructor'}
                </p>

                <p>
                  <strong>Category:</strong>{' '}
                  {course?.category || 'Uncategorized'}
                </p>

                <p>
                  <strong>Duration:</strong>{' '}
                  {course?.duration || 'Not specified'}
                </p>

                <p>
                  <strong>Lessons:</strong>{' '}
                  {course?.lessonsCount || 1}
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}