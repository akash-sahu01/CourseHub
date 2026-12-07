import React from 'react';

export default function Hero({ searchQuery, onSearchChange, onSearchClear, totalCoursesCount }) {
  return (
    <section className="hero-section">
      <div className="hero-inner">
        {/* Top Badges */}
        <div className="hero-badge-group">
          <span className="badge badge-primary">Learning Festival</span>
          <span className="badge badge-neutral">VOD Architecture</span>
        </div>

        {/* Main Headline */}
        <h1 className="hero-heading">
          Master Modern Tech with <span className="highlight-text">Skill-Driven</span> Learning
        </h1>

        <p className="hero-description">
          Explore high-quality online courses in Web Development, Cloud Computing, Data Science, and Programming. Learn at your own pace with expert-led lessons designed to build practical skills and prepare you for a successful future.
        </p>

        {/* Search Bar Container */}
        <div className="hero-search-wrapper">
          <div className="search-box">
            <span className="search-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </span>
            <input
              type="text"
              className="search-input"
              placeholder="Search by course title, instructor, skill, or keyword..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              aria-label="Search courses"
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={onSearchClear}
                aria-label="Clear search query"
              >
                &times;
              </button>
            )}
          </div>
        </div>

        {/* Quick Highlights */}
        <div className="hero-stats">
          <div className="stat-pill">
            <span className="stat-bullet"></span>
            <strong>{totalCoursesCount}</strong> Sample Courses
          </div>
          <div className="stat-pill">
            <span className="stat-bullet"></span>
            <strong>4</strong> Core Disciplines
          </div>
          <div className="stat-pill">
            <span className="stat-bullet"></span>
            <strong>Client-Side</strong> Live Filtering
          </div>
        </div>
      </div>
    </section>
  );
}
