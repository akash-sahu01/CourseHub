import React, { useEffect, useMemo, useState } from 'react';
import Hero from '../components/Hero.jsx';
import CategoryFilters from '../components/CategoryFilters.jsx';
import CourseGrid from '../components/CourseGrid.jsx';
import CourseModal from '../components/CourseModal.jsx';
import { SAMPLE_CATEGORIES } from '../data/sampleCourses.js';
import { fetchVideos } from '../services/videoApi.js';

export default function HomePage() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Courses');
  const [sortBy, setSortBy] = useState('popular');
  const [previewCourse, setPreviewCourse] = useState(null);

  useEffect(() => {
    let active = true;

    async function loadCourses() {
      try {
        setLoading(true);
        setError('');

        const result = await fetchVideos();

        if (!active) return;

        const normalizedCourses = (result.data || []).map((course) => ({
          ...course,
          id: course.id || course.videoId,
          rating: Number(course.rating) || 0,
          lessonsCount: Number(course.lessonsCount) || 0,
          studentsCount: String(course.studentsCount ?? '0'),
          description: course.description || 'Course description not provided.',
          instructor: course.instructor || 'CourseHub Instructor',
          duration: course.duration || 'Not specified',
          level: course.level || 'Beginner',
          tags: Array.isArray(course.tags) ? course.tags : [],
        }));

        setCourses(normalizedCourses);
      } catch (err) {
        if (active) {
          setError('Could not load courses. Check that the backend is running on port 5001.');
          console.error('Course catalog error:', err);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadCourses();

    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => {
    const available = new Set(courses.map((course) => course.category).filter(Boolean));
    const ordered = SAMPLE_CATEGORIES.filter(
      (category) => category !== 'All Courses' && available.has(category)
    );

    available.forEach((category) => {
      if (!ordered.includes(category)) ordered.push(category);
    });

    return ['All Courses', ...ordered];
  }, [courses]);

  const categoryCounts = useMemo(() => {
    const counts = { 'All Courses': courses.length };

    categories.forEach((category) => {
      if (category !== 'All Courses') {
        counts[category] = courses.filter(
          (course) => course.category === category
        ).length;
      }
    });

    return counts;
  }, [courses, categories]);

  const filteredAndSortedCourses = useMemo(() => {
    let result = [...courses];

    if (selectedCategory !== 'All Courses') {
      result = result.filter(
        (course) => course.category === selectedCategory
      );
    }

    if (searchQuery.trim()) {
      const query = searchQuery.trim().toLowerCase();

      result = result.filter((course) => {
        const searchableText = [
          course.title,
          course.instructor,
          course.description,
          course.category,
          ...(course.tags || []),
        ].join(' ').toLowerCase();

        return searchableText.includes(query);
      });
    }

    result.sort((a, b) => {
      if (sortBy === 'highest-rated') return b.rating - a.rating;
      if (sortBy === 'lessons') return b.lessonsCount - a.lessonsCount;
      if (sortBy === 'title') return a.title.localeCompare(b.title);

      const studentsA = Number(String(a.studentsCount).replace(/,/g, '')) || 0;
      const studentsB = Number(String(b.studentsCount).replace(/,/g, '')) || 0;

      return studentsB - studentsA;
    });

    return result;
  }, [courses, searchQuery, selectedCategory, sortBy]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All Courses');
    setSortBy('popular');
  };

  return (
    <div className="homepage-view">
      <Hero
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSearchClear={() => setSearchQuery('')}
        totalCoursesCount={courses.length}
      />

      <div className="catalog-wrapper">
        <CategoryFilters
          categories={categories}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          categoryCounts={categoryCounts}
        />

        <CourseGrid
          courses={filteredAndSortedCourses}
          selectedCategory={selectedCategory}
          searchQuery={searchQuery}
          sortBy={sortBy}
          onSortChange={setSortBy}
          onResetFilters={handleResetFilters}
          onSelectCourse={setPreviewCourse}
          isLoading={loading}
          errorMessage={error}
        />
      </div>

      <CourseModal
        course={previewCourse}
        onClose={() => setPreviewCourse(null)}
      />
    </div>
  );
}
