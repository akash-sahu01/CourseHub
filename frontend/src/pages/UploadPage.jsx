
import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { SAMPLE_CATEGORIES } from '../data/sampleCourses.js';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001/api';

const MAX_FILE_SIZE_MB = 500;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

export default function UploadPage() {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'Cloud Computing',
  });

  const [selectedFile, setSelectedFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [isDragOver, setIsDragOver] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [result, setResult] = useState(null);
  const fileInputRef = useRef(null);

  const categories = SAMPLE_CATEGORIES.filter(
    (category) => category !== 'All Courses'
  );

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const units = ['Bytes', 'KB', 'MB', 'GB'];
    const index = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, index)).toFixed(2)} ${units[index]}`;
  };

  const validateFile = (file) => {
    if (!file) {
      setFileError('Please select a video file.');
      return false;
    }

    if (
      !file.name.toLowerCase().endsWith('.mp4') ||
      (file.type && file.type !== 'video/mp4')
    ) {
      setFileError('Only MP4 video files are supported.');
      return false;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setFileError(`File must be smaller than ${MAX_FILE_SIZE_MB} MB.`);
      return false;
    }

    setFileError('');
    return true;
  };

  const chooseFile = (file) => {
    setResult(null);
    setSubmitError('');
    if (file) {
      setSelectedFile(file);
      validateFile(file);
    }
  };

  const handleInputChange = (event) => {
    const { name, value } = event.target;
    setFormData((previous) => ({ ...previous, [name]: value }));
    setFieldErrors((previous) => ({ ...previous, [name]: '' }));
    setResult(null);
    setSubmitError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError('');
    setResult(null);

    const errors = {};

    if (formData.title.trim().length < 5) {
      errors.title = 'Enter a title with at least 5 characters.';
    }

    if (formData.description.trim().length < 15) {
      errors.description = 'Enter a description with at least 15 characters.';
    }

    if (!formData.category) {
      errors.category = 'Please select a category.';
    }

    const validFile = validateFile(selectedFile);

    if (!validFile) {
      errors.file = 'Please select a valid MP4 file.';
    }

    setFieldErrors(errors);

    if (Object.keys(errors).length || !selectedFile || !validFile) {
      return;
    }

    setIsSubmitting(true);

    try {
      // 1. Request a presigned S3 upload URL from the backend.
      const urlResponse = await fetch(`${API_BASE_URL}/videos/upload-url`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'x-mock-role': 'Teacher',
        },
        body: JSON.stringify({
          fileName: selectedFile.name,
          contentType: 'video/mp4',
        }),
      });

      const urlJson = await urlResponse.json();

      if (!urlResponse.ok) {
        throw new Error(
          urlJson.message || 'Could not generate an S3 upload URL.'
        );
      }

      const uploadUrl = urlJson.data?.uploadUrl ?? urlJson.uploadUrl;
      const rawS3Key = urlJson.data?.key ?? urlJson.key;

      if (!uploadUrl || !rawS3Key) {
        throw new Error(
          'The backend did not return the expected upload URL and S3 key.'
        );
      }

      // 2. Upload the file directly to the private S3 bucket.
      const uploadResponse = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'video/mp4' },
        body: selectedFile,
      });

      if (!uploadResponse.ok) {
        throw new Error(
          `S3 upload failed (${uploadResponse.status}). Check S3 CORS and IAM permissions.`
        );
      }

      // 3. Save course metadata and the S3 key through the backend.
      const metadataResponse = await fetch(`${API_BASE_URL}/videos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'x-mock-role': 'Teacher',
        },
        body: JSON.stringify({
          title: formData.title.trim(),
          description: formData.description.trim(),
          category: formData.category,
          rawS3Key,
        }),
      });

      const metadataJson = await metadataResponse.json();

      if (!metadataResponse.ok) {
        throw new Error(
          metadataJson.message ||
            'The video reached S3, but saving course metadata failed. Check the backend before retrying.'
        );
      }

      const savedVideo = metadataJson.data?.video ?? metadataJson.data ?? {};

      setResult({
        title: formData.title.trim(),
        category: formData.category,
        fileName: selectedFile.name,
        fileSize: formatFileSize(selectedFile.size),
        rawS3Key,
        videoId: savedVideo.videoId || savedVideo.id || '',
      });
    } catch (error) {
      setSubmitError(
        error.message || 'Upload failed. Check that the backend is running.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      category: 'Cloud Computing',
    });
    setSelectedFile(null);
    setFileError('');
    setFieldErrors({});
    setSubmitError('');
    setResult(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="upload-page-wrapper">
      <div className="page-breadcrumb">
        <Link to="/" className="breadcrumb-link">Home</Link>
        <span className="breadcrumb-separator"> › </span>
        <span className="breadcrumb-current">Upload Course Video</span>
      </div>

      <div className="upload-page-content">
        <header className="page-header">
          <div className="header-badge-row">
            <span className="badge badge-primary">Course Ingestion Portal</span>
            <span className="badge badge-neutral">AWS S3 Upload</span>
          </div>
          <h1 className="page-title">Upload Video Material</h1>
          <p className="page-subtitle">
            Upload course videos to private S3 storage and save course
            information through the CourseHub backend.
          </p>
        </header>

        {/* <div className="aws-notice-card">
          <div className="notice-content">
            <h4 className="notice-heading">AWS Upload Pipeline</h4>
            <p className="notice-text">
              The backend generates a temporary presigned URL. Your browser
              uploads the MP4 directly to S3, then asks the backend to save
              course metadata. MediaConvert transcoding is not enabled.
            </p>
          </div>
        </div> */}

        <div className="upload-grid-layout">
          <div className="form-card">
            <form onSubmit={handleSubmit} noValidate>
              <div className="form-group">
                <label htmlFor="course-title" className="form-label">
                  Video / Course Title <span className="required-star">*</span>
                </label>
                <input
                  id="course-title"
                  name="title"
                  type="text"
                  className={`form-input ${fieldErrors.title ? 'input-error' : ''}`}
                  placeholder="e.g. Introduction to AWS"
                  value={formData.title}
                  onChange={handleInputChange}
                  required
                />
                {fieldErrors.title && (
                  <span className="field-error-msg">{fieldErrors.title}</span>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="course-category" className="form-label">
                  Category / Domain <span className="required-star">*</span>
                </label>
                <select
                  id="course-category"
                  name="category"
                  className={`form-select ${fieldErrors.category ? 'input-error' : ''}`}
                  value={formData.category}
                  onChange={handleInputChange}
                  required
                >
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
                {fieldErrors.category && (
                  <span className="field-error-msg">{fieldErrors.category}</span>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="course-desc" className="form-label">
                  Course Description & Learning Outcomes{' '}
                  <span className="required-star">*</span>
                </label>
                <textarea
                  id="course-desc"
                  name="description"
                  rows={4}
                  className={`form-textarea ${fieldErrors.description ? 'input-error' : ''}`}
                  placeholder="Describe the course and what students will learn..."
                  value={formData.description}
                  onChange={handleInputChange}
                  required
                />
                {fieldErrors.description && (
                  <span className="field-error-msg">
                    {fieldErrors.description}
                  </span>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">
                  Video File (MP4 Only) <span className="required-star">*</span>
                </label>

                <div
                  className={`file-dropzone ${isDragOver ? 'drag-over' : ''} ${fileError ? 'dropzone-error' : ''}`}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setIsDragOver(true);
                  }}
                  onDragLeave={() => setIsDragOver(false)}
                  onDrop={(event) => {
                    event.preventDefault();
                    setIsDragOver(false);
                    chooseFile(event.dataTransfer.files?.[0]);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".mp4,video/mp4"
                    className="hidden-file-input"
                    onChange={(event) => chooseFile(event.target.files?.[0])}
                    onClick={(event) => event.stopPropagation()}
                  />
                  <div className="dropzone-icon">▶</div>
                  <p className="dropzone-prompt">
                    <strong>Click to browse</strong> or drag and drop your video
                  </p>
                  <p className="dropzone-limits">
                    MP4 only · Maximum {MAX_FILE_SIZE_MB} MB
                  </p>
                </div>

                {fileError && (
                  <span className="field-error-msg">{fileError}</span>
                )}

                {selectedFile && !fileError && (
                  <div className="selected-file-card">
                    <div className="file-info-col">
                      <div className="file-text-details">
                        <strong className="file-name">{selectedFile.name}</strong>
                        <span className="file-meta">
                          {formatFileSize(selectedFile.size)} · MP4 · Ready to upload
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="file-remove-btn"
                      onClick={() => {
                        setSelectedFile(null);
                        setFileError('');
                        if (fileInputRef.current) {
                          fileInputRef.current.value = '';
                        }
                      }}
                      title="Remove file"
                    >
                      ×
                    </button>
                  </div>
                )}
              </div>

              {submitError && (
                <p className="field-error-msg" role="alert">
                  {submitError}
                </p>
              )}

              <div className="form-action-row">
                <button
                  type="submit"
                  className="btn-primary-action"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Uploading and saving...' : 'Upload Video & Save Course'}
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={resetForm}
                  disabled={isSubmitting}
                >
                  Reset
                </button>
              </div>
            </form>
          </div>

          <aside className="upload-sidebar">
            {result ? (
              <div className="validation-result-card" role="status">
                <div className="result-header">
                  <span className="result-status-dot" />
                  <h3 className="result-title">Upload Successful</h3>
                </div>
                <p className="result-desc">
                  S3 accepted the video and the backend saved the course metadata.
                </p>
                <div className="result-summary-box">
                  <div className="summary-row">
                    <span>Title:</span><strong>{result.title}</strong>
                  </div>
                  <div className="summary-row">
                    <span>Category:</span><strong>{result.category}</strong>
                  </div>
                  <div className="summary-row">
                    <span>File:</span><strong>{result.fileName}</strong>
                  </div>
                  <div className="summary-row">
                    <span>Size:</span><strong>{result.fileSize}</strong>
                  </div>
                  <div className="summary-row">
                    <span>S3 key:</span><strong>{result.rawS3Key}</strong>
                  </div>
                  {result.videoId && (
                    <div className="summary-row">
                      <span>Course ID:</span><strong>{result.videoId}</strong>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="btn-secondary full-width"
                  onClick={resetForm}
                >
                  Upload Another Video
                </button>
              </div>
            ) : (
              <div className="roadmap-card">
                <h3 className="roadmap-title">Upload Pipeline</h3>
                <p className="roadmap-subtitle">What happens when you submit:</p>
                <ul className="pipeline-steps-list">
                  <li>
                    <span className="step-num">1</span>
                    <div>
                      <strong>Presigned S3 URL</strong>
                      <p>Backend creates a temporary upload URL.</p>
                    </div>
                  </li>
                  <li>
                    <span className="step-num">2</span>
                    <div>
                      <strong>Direct S3 Upload</strong>
                      <p>The browser sends the MP4 to private S3 storage.</p>
                    </div>
                  </li>
                  <li>
                    <span className="step-num">3</span>
                    <div>
                      <strong>DynamoDB Metadata</strong>
                      <p>The backend saves the course and S3 object key.</p>
                    </div>
                  </li>
                </ul>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
