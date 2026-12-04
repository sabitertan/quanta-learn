import { useState } from 'react';
import { recordQuiz } from '../progress';

export interface QuizQuestion {
  q: string;
  options: string[];
  answer: number;
  explain: string;
}

export function Quiz({ id, questions }: { id: string; questions: QuizQuestion[] }) {
  const [picked, setPicked] = useState<(number | null)[]>(() => questions.map(() => null));
  const answered = picked.filter((p) => p !== null).length;
  const score = picked.filter((p, i) => p === questions[i].answer).length;
  const finished = answered === questions.length;

  const choose = (qi: number, oi: number) => {
    if (picked[qi] !== null) return;
    const next = picked.slice();
    next[qi] = oi;
    setPicked(next);
    if (next.every((p) => p !== null)) {
      recordQuiz(id, next.filter((p, i) => p === questions[i].answer).length, questions.length);
    }
  };

  return (
    <section className="quiz card accent-purple">
      <div className="eyebrow">Quick check · {questions.length} questions</div>
      <h2>Test yourself</h2>
      {questions.map((qq, qi) => {
        const p = picked[qi];
        return (
          <div key={qi} className="quiz-q">
            <div className="quiz-prompt">
              <span className="quiz-num">{String(qi + 1).padStart(2, '0')}</span> {qq.q}
            </div>
            <div className="quiz-options">
              {qq.options.map((o, oi) => {
                let cls = '';
                if (p !== null) {
                  if (oi === qq.answer) cls = 'correct';
                  else if (oi === p) cls = 'wrong';
                  else cls = 'faded';
                }
                return (
                  <button key={oi} className={`quiz-opt ${cls}`} onClick={() => choose(qi, oi)} disabled={p !== null}>
                    {o}
                  </button>
                );
              })}
            </div>
            {p !== null && (
              <div className={`quiz-explain ${p === qq.answer ? 'ok' : 'bad'}`}>
                {p === qq.answer ? '✓ Correct. ' : '✗ Not quite. '}
                {qq.explain}
              </div>
            )}
          </div>
        );
      })}
      {finished && (
        <div className="quiz-result">
          <b>
            {score}/{questions.length}
          </b>{' '}
          {score === questions.length ? '— lesson complete! 🎉' : '— review the explanations and try again.'}
          {score < questions.length && (
            <button className="btn ghost sm" onClick={() => setPicked(questions.map(() => null))}>
              Retry quiz
            </button>
          )}
        </div>
      )}
    </section>
  );
}
