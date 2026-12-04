import { useEffect } from 'react';
import { Quiz } from '../components/Quiz';
import { go } from '../hooks';
import { LESSONS, lessonById } from '../lessons';
import { isComplete, markVisited, useProgress } from '../progress';

export function LessonPage({ id }: { id: string }) {
  const lesson = lessonById(id);
  const progress = useProgress();
  useEffect(() => {
    if (lesson) markVisited(lesson.id);
  }, [lesson]);

  if (!lesson) {
    return (
      <div className="card">
        Lesson not found. <button className="btn sm" onClick={() => go('/')}>Go home</button>
      </div>
    );
  }
  const idx = LESSONS.indexOf(lesson);
  const prev = LESSONS[idx - 1];
  const next = LESSONS[idx + 1];
  const { Component } = lesson;

  return (
    <div className="lesson-layout">
      <aside className="sidebar">
        <div className="eyebrow">Lessons</div>
        <nav>
          {LESSONS.map((l, i) => (
            <a key={l.id} href={`#/lesson/${l.id}`} className={`side-link ${l.id === id ? 'active' : ''}`}>
              <span className={`side-num accent-${l.accent}`}>{isComplete(progress[l.id]) ? '✓' : i + 1}</span>
              {l.title}
            </a>
          ))}
          <a href="#/interview" className="side-link">
            <span className="side-num accent-red">★</span>Interview prep
          </a>
        </nav>
      </aside>
      <article className="lesson" key={lesson.id}>
        <div className="lesson-head">
          <div className="eyebrow">
            Lesson {idx + 1} of {LESSONS.length} · {lesson.tag} · ~{lesson.minutes} min
          </div>
          <h1>{lesson.title}</h1>
          <p className="lead">{lesson.summary}</p>
          <div className="progress-bar">
            <span style={{ width: `${((idx + 1) / LESSONS.length) * 100}%` }} />
          </div>
        </div>
        <Component />
        <Quiz key={lesson.id} id={lesson.id} questions={lesson.quiz} />
        <div className="lesson-nav">
          {prev ? (
            <button className="btn ghost" onClick={() => go(`/lesson/${prev.id}`)}>
              ← {prev.title}
            </button>
          ) : (
            <span />
          )}
          {next ? (
            <button className="btn" onClick={() => go(`/lesson/${next.id}`)}>
              Next: {next.title} →
            </button>
          ) : (
            <button className="btn" onClick={() => go('/interview')}>
              Finish: interview prep →
            </button>
          )}
        </div>
      </article>
    </div>
  );
}
