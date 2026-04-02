import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";

const STYLE_ELEMENT_ID = "quiz-app-fonts-and-animations";
const QUESTION_TIME_SECONDS = {
  easy: 30,
  medium: 20,
  hard: 10
};
const POINTS_PER_CORRECT = 10;
const TIME_BONUS_MAX = 5;
const REVEAL_DELAY_MS = 1500;
const TIMER_TICK_MS = 100;
const MAX_POINTS_PER_QUESTION = POINTS_PER_CORRECT + TIME_BONUS_MAX;
const QUIZ_STATES = {
  IDLE: "IDLE",
  PLAYING: "PLAYING",
  ANSWER_REVEAL: "ANSWER_REVEAL",
  NEXT_QUESTION: "NEXT_QUESTION",
  COMPLETE: "COMPLETE"
};

const QUESTIONS = [
  {
    id: "render-pipeline",
    prompt: "Which browser stage turns the computed styles and layout tree into actual pixels on screen?",
    choices: ["Painting", "Parsing", "Hydration", "Bundling"],
    correctAnswerIndex: 0,
    difficulty: "easy",
    category: "Frontend"
  },
  {
    id: "http-cache",
    prompt: "What HTTP cache directive tells intermediaries and browsers that a response must not be stored at all?",
    choices: ["immutable", "no-store", "stale-while-revalidate", "public"],
    correctAnswerIndex: 1,
    difficulty: "medium",
    category: "Web"
  },
  {
    id: "sql-index",
    prompt: "Which database index type is typically best for equality lookups and ordered range scans in relational systems?",
    choices: ["B-tree", "Bitmap", "Hash chain", "Trie"],
    correctAnswerIndex: 0,
    difficulty: "easy",
    category: "Databases"
  },
  {
    id: "react-key",
    prompt: "Why should React list items have stable keys?",
    choices: [
      "To improve reconciliation accuracy across reorders",
      "To enable CSS transitions automatically",
      "To reduce bundle size at compile time",
      "To disable unnecessary renders globally"
    ],
    correctAnswerIndex: 0,
    difficulty: "easy",
    category: "React"
  },
  {
    id: "event-loop",
    prompt: "Which queue is processed before the next macrotask in the JavaScript event loop?",
    choices: ["Microtask queue", "Render queue", "Animation queue", "Network queue"],
    correctAnswerIndex: 0,
    difficulty: "medium",
    category: "JavaScript"
  },
  {
    id: "tcp-handshake",
    prompt: "How many messages are exchanged in the standard TCP connection handshake before application data flows?",
    choices: ["2", "3", "4", "5"],
    correctAnswerIndex: 1,
    difficulty: "easy",
    category: "Networking"
  },
  {
    id: "normalization",
    prompt: "Which normal form eliminates transitive dependencies on a primary key in a relational schema?",
    choices: ["First Normal Form", "Second Normal Form", "Third Normal Form", "Boyce-Codd Normal Form"],
    correctAnswerIndex: 2,
    difficulty: "hard",
    category: "Databases"
  },
  {
    id: "big-o",
    prompt: "What is the time complexity of binary search on a sorted array?",
    choices: ["O(n)", "O(log n)", "O(n log n)", "O(1)"],
    correctAnswerIndex: 1,
    difficulty: "easy",
    category: "Algorithms"
  },
  {
    id: "csrf",
    prompt: "Which defense is specifically designed to stop cross-site request forgery on state-changing requests?",
    choices: ["Subresource Integrity", "CSP report-only", "CSRF token validation", "Password hashing"],
    correctAnswerIndex: 2,
    difficulty: "medium",
    category: "Security"
  },
  {
    id: "compiler-pass",
    prompt: "Which compiler phase usually converts source code into an abstract syntax tree?",
    choices: ["Lexing", "Parsing", "Register allocation", "Linking"],
    correctAnswerIndex: 1,
    difficulty: "medium",
    category: "Compilers"
  },
  {
    id: "consensus",
    prompt: "In Raft, what is the primary purpose of the leader heartbeat?",
    choices: [
      "Compress the replicated log",
      "Prevent followers from starting new elections",
      "Acknowledge every client read",
      "Rotate encryption keys"
    ],
    correctAnswerIndex: 1,
    difficulty: "hard",
    category: "Distributed Systems"
  },
  {
    id: "css-containment",
    prompt: "Which CSS property can help isolate layout, paint, or size calculations for a component subtree?",
    choices: ["contain", "accent-color", "mix-blend-mode", "object-fit"],
    correctAnswerIndex: 0,
    difficulty: "hard",
    category: "CSS"
  }
];

function shuffleArray(items) {
  const shuffledItems = [...items];

  for (let idx = shuffledItems.length - 1; idx > 0; idx -= 1) {
    const randomIndex = Math.floor(Math.random() * (idx + 1));
    [shuffledItems[idx], shuffledItems[randomIndex]] = [shuffledItems[randomIndex], shuffledItems[idx]];
  }

  return shuffledItems;
}

function calculateScore(isCorrect, timeRemaining, maxTime) {
  if (!isCorrect) {
    return 0;
  }

  const clampedRemainingTime = Math.max(0, Math.min(timeRemaining, maxTime));
  const bonusPoints = Math.floor((clampedRemainingTime / maxTime) * TIME_BONUS_MAX);
  return POINTS_PER_CORRECT + bonusPoints;
}

function prepareQuestions(questionBank) {
  return shuffleArray(questionBank).map((question) => {
    const shuffledChoices = question.choices.map((choice, originalIndex) => ({
      choice,
      originalIndex
    }));
    const randomizedChoices = shuffleArray(shuffledChoices);
    const remappedCorrectAnswerIndex = randomizedChoices.findIndex(
      (choiceEntry) => choiceEntry.originalIndex === question.correctAnswerIndex
    );

    return {
      ...question,
      choices: randomizedChoices.map((choiceEntry) => choiceEntry.choice),
      correctAnswerIndex: remappedCorrectAnswerIndex
    };
  });
}

function getQuestionDurationSeconds(question) {
  return QUESTION_TIME_SECONDS[question.difficulty];
}

function getProgressBarColor(progressRatio) {
  const clampedProgress = Math.max(0, Math.min(progressRatio, 1));
  const hue = Math.round(clampedProgress * 120);
  return `hsl(${hue}, 82%, 56%)`;
}

function getLetterGrade(percentage) {
  if (percentage >= 90) {
    return "A";
  }
  if (percentage >= 80) {
    return "B";
  }
  if (percentage >= 70) {
    return "C";
  }
  if (percentage >= 60) {
    return "D";
  }
  return "F";
}

function getPerformanceMessage(letterGrade) {
  switch (letterGrade) {
    case "A":
      return "Excellent control. You answered quickly and kept the streak alive.";
    case "B":
      return "Strong run. A few slower reads kept this from the top band.";
    case "C":
      return "Solid baseline. The fundamentals are there, but the harder rounds cost points.";
    case "D":
      return "You finished the set, but timing and accuracy both need tightening.";
    default:
      return "Rough pass. Reset, slow down, and take a cleaner second shot.";
  }
}

function createInitialState() {
  return {
    status: QUIZ_STATES.IDLE,
    questions: [],
    currentQuestionIndex: 0,
    selectedAnswerIndex: null,
    answerOutcome: null,
    revealMessage: "",
    score: 0,
    answeredCount: 0,
    correctCount: 0,
    incorrectCount: 0,
    timedOutCount: 0,
    currentStreak: 0,
    bestStreak: 0,
    questionResults: [],
    roundId: 0
  };
}

function useQuestionTimer(durationSeconds, onExpire, isActive, timerKey) {
  const [timeRemainingMs, setTimeRemainingMs] = useState(durationSeconds * 1000);
  const intervalRef = useRef(null);
  const expireCallbackRef = useRef(onExpire);

  useEffect(() => {
    expireCallbackRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    setTimeRemainingMs(durationSeconds * 1000);

    if (!isActive) {
      return undefined;
    }

    const deadline = Date.now() + durationSeconds * 1000;

    const tick = () => {
      const nextRemainingMs = Math.max(0, deadline - Date.now());
      setTimeRemainingMs(nextRemainingMs);

      if (nextRemainingMs <= 0) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
        expireCallbackRef.current();
      }
    };

    tick();
    intervalRef.current = setInterval(tick, TIMER_TICK_MS);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [durationSeconds, isActive, timerKey]);

  const timeRemainingSeconds = Math.ceil(timeRemainingMs / 1000);
  const progressRatio = durationSeconds === 0 ? 0 : timeRemainingMs / (durationSeconds * 1000);

  return {
    timeRemainingMs,
    timeRemainingSeconds,
    progressRatio
  };
}

function quizReducer(state, action) {
  switch (action.type) {
    case "START_GAME":
      return {
        ...createInitialState(),
        status: QUIZ_STATES.PLAYING,
        questions: action.payload.questions,
        roundId: state.roundId + 1
      };

    case "SELECT_ANSWER": {
      if (state.status !== QUIZ_STATES.PLAYING) {
        return state;
      }

      const currentQuestion = state.questions[state.currentQuestionIndex];
      const isCorrect = action.payload.answerIndex === currentQuestion.correctAnswerIndex;
      const scoreDelta = calculateScore(
        isCorrect,
        action.payload.timeRemainingSeconds,
        action.payload.maxTimeSeconds
      );
      const nextStreak = isCorrect ? state.currentStreak + 1 : 0;
      const correctAnswerText = currentQuestion.choices[currentQuestion.correctAnswerIndex];
      const resultEntry = {
        questionId: currentQuestion.id,
        prompt: currentQuestion.prompt,
        category: currentQuestion.category,
        difficulty: currentQuestion.difficulty,
        choices: currentQuestion.choices,
        userAnswerIndex: action.payload.answerIndex,
        correctAnswerIndex: currentQuestion.correctAnswerIndex,
        isCorrect,
        timedOut: false,
        timeTakenSeconds: action.payload.maxTimeSeconds - action.payload.timeRemainingSeconds,
        maxTimeSeconds: action.payload.maxTimeSeconds
      };

      return {
        ...state,
        status: QUIZ_STATES.ANSWER_REVEAL,
        selectedAnswerIndex: action.payload.answerIndex,
        answerOutcome: isCorrect ? "correct" : "incorrect",
        revealMessage: isCorrect ? "Correct! ✓" : `Wrong — the answer was ${correctAnswerText}`,
        score: state.score + scoreDelta,
        answeredCount: state.answeredCount + 1,
        correctCount: state.correctCount + (isCorrect ? 1 : 0),
        incorrectCount: state.incorrectCount + (isCorrect ? 0 : 1),
        currentStreak: nextStreak,
        bestStreak: Math.max(state.bestStreak, nextStreak),
        questionResults: [...state.questionResults, resultEntry]
      };
    }

    case "TIMER_EXPIRED": {
      if (state.status !== QUIZ_STATES.PLAYING) {
        return state;
      }

      const currentQuestion = state.questions[state.currentQuestionIndex];
      const correctAnswerText = currentQuestion.choices[currentQuestion.correctAnswerIndex];
      const resultEntry = {
        questionId: currentQuestion.id,
        prompt: currentQuestion.prompt,
        category: currentQuestion.category,
        difficulty: currentQuestion.difficulty,
        choices: currentQuestion.choices,
        userAnswerIndex: null,
        correctAnswerIndex: currentQuestion.correctAnswerIndex,
        isCorrect: false,
        timedOut: true,
        timeTakenSeconds: action.payload.maxTimeSeconds,
        maxTimeSeconds: action.payload.maxTimeSeconds
      };

      return {
        ...state,
        status: QUIZ_STATES.ANSWER_REVEAL,
        selectedAnswerIndex: null,
        answerOutcome: "timeout",
        revealMessage: `Time's up — the answer was ${correctAnswerText}`,
        answeredCount: state.answeredCount + 1,
        incorrectCount: state.incorrectCount + 1,
        timedOutCount: state.timedOutCount + 1,
        currentStreak: 0,
        questionResults: [...state.questionResults, resultEntry]
      };
    }

    case "PREPARE_NEXT_QUESTION":
      if (state.status !== QUIZ_STATES.ANSWER_REVEAL) {
        return state;
      }

      return {
        ...state,
        status: QUIZ_STATES.NEXT_QUESTION
      };

    case "ADVANCE_QUESTION": {
      if (state.status !== QUIZ_STATES.NEXT_QUESTION) {
        return state;
      }

      const isLastQuestion = state.currentQuestionIndex >= state.questions.length - 1;

      if (isLastQuestion) {
        return {
          ...state,
          status: QUIZ_STATES.COMPLETE,
          selectedAnswerIndex: null,
          answerOutcome: null,
          revealMessage: ""
        };
      }

      return {
        ...state,
        status: QUIZ_STATES.PLAYING,
        currentQuestionIndex: state.currentQuestionIndex + 1,
        selectedAnswerIndex: null,
        answerOutcome: null,
        revealMessage: ""
      };
    }

    default:
      return state;
  }
}

function ProgressBar({ progressRatio, timeRemainingSeconds, maxTimeSeconds }) {
  return (
    <div className="mb-5">
      <div className="mb-2 flex items-center justify-between text-xs uppercase tracking-[0.24em] text-zinc-400">
        <span>Time Remaining</span>
        <span className="font-mono text-sm text-zinc-100">
          {timeRemainingSeconds}s / {maxTimeSeconds}s
        </span>
      </div>
      <div className="h-3 w-full overflow-hidden rounded-none border border-zinc-800 bg-zinc-950/80">
        <div
          className="h-full transition-[width,background-color] duration-100 ease-linear"
          style={{
            width: `${Math.max(0, Math.min(progressRatio, 1)) * 100}%`,
            backgroundColor: getProgressBarColor(progressRatio)
          }}
        />
      </div>
    </div>
  );
}

function AnswerButton({
  answerText,
  answerIndex,
  isLocked,
  isSelected,
  isCorrect,
  showCorrectAnswer,
  onSelect
}) {
  let stateClasses =
    "border-zinc-800 bg-zinc-950/70 text-zinc-100 hover:-translate-y-0.5 hover:border-violet-400/70 hover:bg-zinc-900";

  if (showCorrectAnswer && isCorrect) {
    stateClasses = "border-emerald-400 bg-emerald-500/15 text-emerald-100";
  } else if (showCorrectAnswer && isSelected && !isCorrect) {
    stateClasses = "border-rose-400 bg-rose-500/15 text-rose-100";
  } else if (isSelected) {
    stateClasses = "border-violet-400 bg-violet-500/15 text-violet-100";
  }

  return (
    <button
      type="button"
      onClick={() => onSelect(answerIndex)}
      disabled={isLocked}
      className={`w-full border px-4 py-4 text-left font-mono text-sm transition-all duration-150 sm:text-base ${stateClasses} ${
        isLocked ? "cursor-default" : "cursor-pointer"
      }`}
    >
      <span className="mr-3 text-zinc-500">{String.fromCharCode(65 + answerIndex)}.</span>
      {answerText}
    </button>
  );
}

function ScoreHUD({ score, answeredCount, totalQuestions, accuracyPercentage, currentStreak }) {
  return (
    <div className="fixed inset-x-0 top-0 z-20 border-b border-zinc-800 bg-zinc-950/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="font-mono text-sm uppercase tracking-[0.24em] text-zinc-300">
          Score: <span className="text-zinc-50">{score}</span>
          <span className="text-zinc-500"> / {answeredCount}</span>
        </div>
        <div className="flex flex-wrap items-center gap-4 font-mono text-sm text-zinc-300">
          <span>
            Accuracy <span className="text-zinc-50">{accuracyPercentage}%</span>
          </span>
          <span>
            Answered <span className="text-zinc-50">{answeredCount}</span> / {totalQuestions}
          </span>
          <span className={currentStreak > 0 ? "text-amber-300" : "text-zinc-500"}>
            🔥 {currentStreak} streak
          </span>
        </div>
      </div>
    </div>
  );
}

function ResultScreen({
  score,
  totalQuestions,
  correctCount,
  incorrectCount,
  timedOutCount,
  questionResults,
  onPlayAgain
}) {
  const maxPossibleScore = totalQuestions * MAX_POINTS_PER_QUESTION;
  const percentageScore = maxPossibleScore === 0 ? 0 : Math.round((score / maxPossibleScore) * 100);
  const letterGrade = getLetterGrade(percentageScore);
  const performanceMessage = getPerformanceMessage(letterGrade);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <div className="mb-8 border border-zinc-800 bg-zinc-950/80 p-6 shadow-[0_18px_50px_rgba(0,0,0,0.35)]">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="mb-2 font-mono text-xs uppercase tracking-[0.3em] text-violet-300">Quiz Complete</p>
            <h2 className="font-mono text-4xl text-zinc-50 sm:text-5xl">{letterGrade}</h2>
          </div>
          <button
            type="button"
            onClick={onPlayAgain}
            className="border border-violet-400/60 px-4 py-3 font-mono text-sm uppercase tracking-[0.18em] text-violet-100 transition hover:-translate-y-0.5 hover:bg-violet-500/10"
          >
            Play Again
          </button>
        </div>

        <p className="mb-6 max-w-2xl text-sm leading-7 text-zinc-300 sm:text-base">{performanceMessage}</p>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="border border-zinc-800 p-4">
            <p className="font-mono text-xs uppercase tracking-[0.24em] text-zinc-500">Final Score</p>
            <p className="mt-2 font-mono text-2xl text-zinc-50">
              {score} <span className="text-zinc-500">/ {maxPossibleScore}</span>
            </p>
          </div>
          <div className="border border-zinc-800 p-4">
            <p className="font-mono text-xs uppercase tracking-[0.24em] text-zinc-500">Correct</p>
            <p className="mt-2 font-mono text-2xl text-emerald-300">{correctCount}</p>
          </div>
          <div className="border border-zinc-800 p-4">
            <p className="font-mono text-xs uppercase tracking-[0.24em] text-zinc-500">Incorrect</p>
            <p className="mt-2 font-mono text-2xl text-rose-300">{incorrectCount}</p>
          </div>
          <div className="border border-zinc-800 p-4">
            <p className="font-mono text-xs uppercase tracking-[0.24em] text-zinc-500">Timed Out</p>
            <p className="mt-2 font-mono text-2xl text-amber-300">{timedOutCount}</p>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {questionResults.map((result, resultIndex) => {
          const userAnswer =
            result.userAnswerIndex === null ? "No answer" : result.choices[result.userAnswerIndex];
          const correctAnswer = result.choices[result.correctAnswerIndex];

          return (
            <div key={result.questionId} className="border border-zinc-800 bg-zinc-950/70 p-5">
              <div className="mb-3 flex flex-wrap items-center gap-2 text-xs uppercase tracking-[0.24em] text-zinc-500">
                <span>#{resultIndex + 1}</span>
                <span>{result.category}</span>
                <span>{result.difficulty}</span>
                <span className={result.isCorrect ? "text-emerald-300" : result.timedOut ? "text-amber-300" : "text-rose-300"}>
                  {result.isCorrect ? "Correct" : result.timedOut ? "Timed Out" : "Wrong"}
                </span>
              </div>
              <h3 className="mb-4 text-base leading-7 text-zinc-100 sm:text-lg">{result.prompt}</h3>
              <div className="grid gap-3 text-sm text-zinc-300 sm:grid-cols-3">
                <div className="border border-zinc-800 p-3">
                  <p className="mb-1 font-mono text-xs uppercase tracking-[0.18em] text-zinc-500">Your Answer</p>
                  <p>{userAnswer}</p>
                </div>
                <div className="border border-zinc-800 p-3">
                  <p className="mb-1 font-mono text-xs uppercase tracking-[0.18em] text-zinc-500">Correct Answer</p>
                  <p className="text-emerald-200">{correctAnswer}</p>
                </div>
                <div className="border border-zinc-800 p-3">
                  <p className="mb-1 font-mono text-xs uppercase tracking-[0.18em] text-zinc-500">Time Taken</p>
                  <p>
                    {result.timeTakenSeconds}s <span className="text-zinc-500">/ {result.maxTimeSeconds}s</span>
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function QuizApp() {
  const [state, dispatch] = useReducer(quizReducer, undefined, createInitialState);

  useEffect(() => {
    if (document.getElementById(STYLE_ELEMENT_ID)) {
      return undefined;
    }

    const styleElement = document.createElement("style");
    styleElement.id = STYLE_ELEMENT_ID;
    styleElement.textContent = `
      @import url("https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap");

      .quiz-app-root {
        font-family: "IBM Plex Sans", sans-serif;
      }

      .quiz-app-root .font-mono {
        font-family: "IBM Plex Mono", monospace;
      }

      @keyframes quiz-card-enter {
        0% {
          opacity: 0;
          transform: translateY(16px);
        }
        100% {
          opacity: 1;
          transform: translateY(0);
        }
      }

      .quiz-card-enter {
        animation: quiz-card-enter 280ms ease-out;
      }
    `;

    document.head.appendChild(styleElement);

    return () => {
      if (styleElement.parentNode) {
        styleElement.parentNode.removeChild(styleElement);
      }
    };
  }, []);

  const currentQuestion = state.questions[state.currentQuestionIndex] ?? null;
  const currentQuestionDurationSeconds = currentQuestion ? getQuestionDurationSeconds(currentQuestion) : 0;

  const handleTimerExpire = useCallback(() => {
    if (!currentQuestion) {
      return;
    }

    dispatch({
      type: "TIMER_EXPIRED",
      payload: {
        maxTimeSeconds: getQuestionDurationSeconds(currentQuestion)
      }
    });
  }, [currentQuestion]);

  const { timeRemainingSeconds, progressRatio } = useQuestionTimer(
    currentQuestionDurationSeconds,
    handleTimerExpire,
    state.status === QUIZ_STATES.PLAYING && Boolean(currentQuestion),
    `${state.roundId}-${state.currentQuestionIndex}-${state.status}`
  );

  useEffect(() => {
    if (state.status !== QUIZ_STATES.ANSWER_REVEAL) {
      return undefined;
    }

    const revealTimerId = setTimeout(() => {
      dispatch({ type: "PREPARE_NEXT_QUESTION" });
    }, REVEAL_DELAY_MS);

    return () => {
      clearTimeout(revealTimerId);
    };
  }, [state.status, state.currentQuestionIndex]);

  useEffect(() => {
    if (state.status !== QUIZ_STATES.NEXT_QUESTION) {
      return undefined;
    }

    dispatch({ type: "ADVANCE_QUESTION" });
    return undefined;
  }, [state.status]);

  const handleStartGame = useCallback(() => {
    dispatch({
      type: "START_GAME",
      payload: {
        questions: prepareQuestions(QUESTIONS)
      }
    });
  }, []);

  const handleAnswerSelect = useCallback(
    (answerIndex) => {
      if (!currentQuestion || state.status !== QUIZ_STATES.PLAYING) {
        return;
      }

      dispatch({
        type: "SELECT_ANSWER",
        payload: {
          answerIndex,
          timeRemainingSeconds,
          maxTimeSeconds: getQuestionDurationSeconds(currentQuestion)
        }
      });
    },
    [currentQuestion, state.status, timeRemainingSeconds]
  );

  const handleNextQuestion = useCallback(() => {
    dispatch({ type: "PREPARE_NEXT_QUESTION" });
  }, []);

  const accuracyPercentage = useMemo(() => {
    if (state.answeredCount === 0) {
      return 0;
    }

    return Math.round((state.correctCount / state.answeredCount) * 100);
  }, [state.answeredCount, state.correctCount]);

  const progressPercentage = useMemo(() => {
    if (state.questions.length === 0) {
      return 0;
    }

    return Math.round(((state.currentQuestionIndex + 1) / state.questions.length) * 100);
  }, [state.currentQuestionIndex, state.questions.length]);

  const shouldShowHud =
    state.status === QUIZ_STATES.PLAYING || state.status === QUIZ_STATES.ANSWER_REVEAL;

  return (
    <div className="quiz-app-root min-h-screen bg-[#121217] text-zinc-100">
      {shouldShowHud ? (
        <ScoreHUD
          score={state.score}
          answeredCount={state.answeredCount}
          totalQuestions={state.questions.length}
          accuracyPercentage={accuracyPercentage}
          currentStreak={state.currentStreak}
        />
      ) : null}

      {state.status === QUIZ_STATES.IDLE ? (
        <div className="mx-auto flex min-h-screen w-full max-w-5xl items-center px-4 py-16 sm:px-6">
          <div className="w-full border border-zinc-800 bg-zinc-950/80 p-6 shadow-[0_18px_50px_rgba(0,0,0,0.35)] sm:p-10">
            <p className="mb-3 font-mono text-xs uppercase tracking-[0.3em] text-violet-300">Timed Editorial Quiz</p>
            <h1 className="mb-5 max-w-3xl font-mono text-4xl leading-tight text-zinc-50 sm:text-6xl">
              Ten questions. Tight timers. No wasted state.
            </h1>
            <p className="mb-8 max-w-2xl text-base leading-8 text-zinc-300 sm:text-lg">
              Each round shuffles questions and answers, scores speed with a time bonus, and reveals the right answer
              before moving on. Easy gives you 30 seconds, medium 20, hard 10.
            </p>

            <div className="mb-8 grid gap-3 sm:grid-cols-3">
              <div className="border border-zinc-800 p-4">
                <p className="font-mono text-xs uppercase tracking-[0.24em] text-zinc-500">Question Set</p>
                <p className="mt-2 text-zinc-100">{QUESTIONS.length} randomized prompts</p>
              </div>
              <div className="border border-zinc-800 p-4">
                <p className="font-mono text-xs uppercase tracking-[0.24em] text-zinc-500">Scoring</p>
                <p className="mt-2 text-zinc-100">10 points + up to 5 bonus for speed</p>
              </div>
              <div className="border border-zinc-800 p-4">
                <p className="font-mono text-xs uppercase tracking-[0.24em] text-zinc-500">State Model</p>
                <p className="mt-2 text-zinc-100">IDLE → PLAYING → ANSWER_REVEAL → NEXT_QUESTION → COMPLETE</p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleStartGame}
              className="border border-violet-400/70 px-5 py-4 font-mono text-sm uppercase tracking-[0.2em] text-violet-100 transition hover:-translate-y-0.5 hover:bg-violet-500/10"
            >
              Start Quiz
            </button>
          </div>
        </div>
      ) : null}

      {(state.status === QUIZ_STATES.PLAYING || state.status === QUIZ_STATES.ANSWER_REVEAL) && currentQuestion ? (
        <div className="mx-auto min-h-screen w-full max-w-5xl px-4 pb-14 pt-28 sm:px-6 sm:pt-32">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 font-mono text-xs uppercase tracking-[0.22em] text-zinc-500">
            <div className="flex flex-wrap items-center gap-3">
              <span>
                Question {state.currentQuestionIndex + 1} / {state.questions.length}
              </span>
              <span>{currentQuestion.category}</span>
              <span className="text-violet-300">{currentQuestion.difficulty}</span>
            </div>
            <span>{progressPercentage}% through set</span>
          </div>

          <ProgressBar
            progressRatio={progressRatio}
            timeRemainingSeconds={timeRemainingSeconds}
            maxTimeSeconds={currentQuestionDurationSeconds}
          />

          <section
            key={`${state.roundId}-${currentQuestion.id}-${state.currentQuestionIndex}`}
            className="quiz-card-enter border border-zinc-800 bg-zinc-950/80 p-5 shadow-[0_18px_50px_rgba(0,0,0,0.35)] sm:p-8"
          >
            <h2 className="mb-6 text-2xl leading-tight text-zinc-50 sm:text-4xl">{currentQuestion.prompt}</h2>

            <div className="space-y-3">
              {currentQuestion.choices.map((choice, answerIndex) => (
                <AnswerButton
                  key={`${currentQuestion.id}-${choice}`}
                  answerText={choice}
                  answerIndex={answerIndex}
                  isLocked={state.status !== QUIZ_STATES.PLAYING}
                  isSelected={state.selectedAnswerIndex === answerIndex}
                  isCorrect={currentQuestion.correctAnswerIndex === answerIndex}
                  showCorrectAnswer={state.status === QUIZ_STATES.ANSWER_REVEAL}
                  onSelect={handleAnswerSelect}
                />
              ))}
            </div>

            {state.status === QUIZ_STATES.ANSWER_REVEAL ? (
              <div className="mt-6 flex flex-col items-start justify-between gap-4 border-t border-zinc-800 pt-5 sm:flex-row sm:items-center">
                <p
                  className={`text-sm leading-7 sm:text-base ${
                    state.answerOutcome === "correct"
                      ? "text-emerald-300"
                      : state.answerOutcome === "timeout"
                        ? "text-amber-300"
                        : "text-rose-300"
                  }`}
                >
                  {state.revealMessage}
                </p>
                <button
                  type="button"
                  onClick={handleNextQuestion}
                  className="border border-zinc-700 px-4 py-3 font-mono text-xs uppercase tracking-[0.18em] text-zinc-200 transition hover:-translate-y-0.5 hover:border-violet-400/70 hover:text-violet-100"
                >
                  Next →
                </button>
              </div>
            ) : null}
          </section>
        </div>
      ) : null}

      {state.status === QUIZ_STATES.COMPLETE ? (
        <ResultScreen
          score={state.score}
          totalQuestions={state.questions.length}
          correctCount={state.correctCount}
          incorrectCount={state.incorrectCount}
          timedOutCount={state.timedOutCount}
          questionResults={state.questionResults}
          onPlayAgain={handleStartGame}
        />
      ) : null}
    </div>
  );
}
