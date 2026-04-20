import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import SwipeCard from './SwipeCard';
import { getCategories, getCategoryColor, STUDY_MODES } from '../lib/constants';
import { buildSessionQueue, getDueCounts } from '../lib/session';
import { getAllCardStates, putCardState, getSettings, getSession, putSession } from '../lib/db';
import { processKnow, processDontKnow } from '../lib/sr-algorithm';
import confetti from 'canvas-confetti';

function todayStr() {
    return new Date().toISOString().slice(0, 10);
}

export default function ReviewScreen({ questions, setQuestions, activeDataset }) {
    const navigate = useNavigate();
    const [queue, setQueue] = useState([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [cardStates, setCardStates] = useState([]);
    const [settings, setSettings] = useState({});
    const [selectedCategories, setSelectedCategories] = useState([]);
    const [studyMode, setStudyMode] = useState('due');
    const [undoStack, setUndoStack] = useState([]);
    const [relearnQueue, setRelearnQueue] = useState([]);
    const [sessionStats, setSessionStats] = useState({ reviewed: 0, correct: 0, wrong: 0 });
    const [loading, setLoading] = useState(true);
    const [showModeDropdown, setShowModeDropdown] = useState(false);
    const [showOnboarding, setShowOnboarding] = useState(false);
    const relearnCounterRef = useRef(0);
    const pillsRef = useRef(null);

    const handleEdit = useCallback((id) => {
        navigate(`/editor?id=${id}`);
    }, [navigate]);

    // Load data
    const loadData = useCallback(async () => {
        setLoading(true);
        const [states, setts] = await Promise.all([getAllCardStates(), getSettings()]);
        setCardStates(states);
        setSettings(setts);

        // Check first visit
        const allNew = states.every(s => s.status === 'new');
        if (allNew && states.length > 0) setShowOnboarding(true);

        const q = buildSessionQueue(questions, states, setts, studyMode, selectedCategories, activeDataset?.id);
        setQueue(q);
        setCurrentIndex(0);
        setUndoStack([]);
        setRelearnQueue([]);
        relearnCounterRef.current = 0;

        // Load today's session stats
        const today = todayStr();
        const sess = await getSession(today);
        if (sess) {
            setSessionStats({ reviewed: sess.cardsReviewed, correct: sess.correctCount, wrong: sess.wrongCount });
        } else {
            setSessionStats({ reviewed: 0, correct: 0, wrong: 0 });
        }

        setLoading(false);
    }, [questions, studyMode, selectedCategories]);

    useEffect(() => { loadData(); }, [loadData]);

    // Due counts for pills
    const dueCounts = useMemo(() => {
        const categories = getCategories(activeDataset);
        return getDueCounts(questions, cardStates, categories, activeDataset?.id);
    }, [questions, cardStates, activeDataset]);

    // Current question
    const currentQuestion = queue[currentIndex];

    // Handle review result
    const handleReview = useCallback(async (result) => {
        if (!currentQuestion) return;
        const stateMap = new Map(cardStates.map(s => [s.cardId, s]));
        const fullId = `${activeDataset?.id || 'default'}-${currentQuestion.id}`;
        const oldState = stateMap.get(fullId);
        if (!oldState) return;

        const newState = result === 'know' ? processKnow(oldState) : processDontKnow(oldState);
        await putCardState(newState);

        // Update session
        const today = todayStr();
        let session = await getSession(today);
        if (!session) {
            session = { date: today, cardsReviewed: 0, correctCount: 0, wrongCount: 0, newCardsSeen: 0 };
        }
        session.cardsReviewed++;
        if (result === 'know') session.correctCount++;
        else session.wrongCount++;
        if (oldState.status === 'new') session.newCardsSeen++;
        await putSession(session);

        // Update local state
        setCardStates(prev => prev.map(s => s.cardId === newState.cardId ? newState : s));
        setSessionStats(prev => ({
            reviewed: prev.reviewed + 1,
            correct: prev.correct + (result === 'know' ? 1 : 0),
            wrong: prev.wrong + (result === 'know' ? 0 : 1)
        }));

        // Undo stack
        setUndoStack(prev => [...prev.slice(-9), { question: currentQuestion, oldState, index: currentIndex }]);

        // Dopamine Confetti!
        if (result === 'know') {
            confetti({
                particleCount: 80,
                spread: 70,
                origin: { y: 0.6 },
                colors: ['#34d399', '#10b981', '#059669'] // Emerald shades
            });
        }

        // Relearn queue for wrong answers
        if (result !== 'know') {
            setRelearnQueue(prev => [...prev, { question: currentQuestion, insertAfter: relearnCounterRef.current + 5 }]);
        }

        relearnCounterRef.current++;

        // Check if relearn item should be inserted
        setQueue(prev => {
            const newQueue = [...prev];
            const pendingRelearns = [];
            setRelearnQueue(rq => {
                for (const item of rq) {
                    if (relearnCounterRef.current >= item.insertAfter) {
                        // Don't add if already in queue
                        if (!newQueue.slice(currentIndex + 1).some(q => q.id === item.question.id)) {
                            pendingRelearns.push(item.question);
                        }
                    }
                }
                return rq.filter(item => relearnCounterRef.current < item.insertAfter);
            });
            if (pendingRelearns.length > 0) {
                newQueue.splice(currentIndex + 2, 0, ...pendingRelearns);
            }
            return newQueue;
        });

        setCurrentIndex(prev => prev + 1);
    }, [currentQuestion, cardStates, currentIndex]);

    const handleKnow = useCallback(() => handleReview('know'), [handleReview]);
    const handleDontKnow = useCallback(() => handleReview('dontKnow'), [handleReview]);

    // Undo
    const handleUndo = useCallback(async () => {
        if (undoStack.length === 0) return;
        const last = undoStack[undoStack.length - 1];
        await putCardState(last.oldState);
        setCardStates(prev => prev.map(s => s.cardId === last.oldState.cardId ? last.oldState : s));
        setUndoStack(prev => prev.slice(0, -1));
        setCurrentIndex(prev => Math.max(0, prev - 1));
        setSessionStats(prev => ({
            ...prev,
            reviewed: Math.max(0, prev.reviewed - 1)
        }));
    }, [undoStack]);

    // Category toggle
    const toggleCategory = (cat) => {
        setSelectedCategories(prev => {
            if (prev.includes(cat)) return prev.filter(c => c !== cat);
            return [...prev, cat];
        });
    };

    // Keyboard shortcuts
    useEffect(() => {
        const handleKey = (e) => {
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
            switch (e.key) {
                case 'ArrowRight':
                case 'k':
                    e.preventDefault();
                    handleKnow();
                    break;
                case 'ArrowLeft':
                case 'j':
                    e.preventDefault();
                    handleDontKnow();
                    break;
                case ' ':
                    e.preventDefault();
                    // Flip handled by card
                    document.querySelector('[data-card]')?.click();
                    break;
                case 'u':
                    e.preventDefault();
                    handleUndo();
                    break;
            }
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [handleKnow, handleDontKnow, handleUndo]);

    const isDone = currentIndex >= queue.length;
    const allMastered = cardStates.length > 0 && cardStates.every(s => s.status === 'mastered');
    const currentMode = STUDY_MODES.find(m => m.id === studyMode);

    const updateQuestionField = useCallback((field, value) => {
        if (!currentQuestion) return;
        
        const newQuestions = questions.map(q => 
            q.id === currentQuestion.id ? { ...q, [field]: value } : q
        );
        
        setQuestions(newQuestions);
        setQueue(prev => prev.map(q => 
            q.id === currentQuestion.id ? { ...q, [field]: value } : q
        ));

        // Persist to IndexedDB
        import('../lib/db').then(({ putDataset }) => {
            getSettings().then(async s => {
                const activeId = s.activeDatasetId || 'default';
                const dataset = await import('../lib/db').then(m => m.getDataset(activeId));
                if (dataset) {
                    dataset.questions = newQuestions;
                    await import('../lib/db').then(m => m.putDataset(dataset));
                }
            });
        });

    }, [currentQuestion, questions, setQuestions]);

    const handleNextUnanswered = useCallback(() => {
        if (!currentQuestion) return;
        const currentQIndex = questions.findIndex(q => q.id === currentQuestion.id);
        const nextQIndex = questions.findIndex((q, i) => i > currentQIndex && (!q.expected_answer || !q.expected_answer.trim()));
        
        if (nextQIndex !== -1) {
            const nextUnanswered = questions[nextQIndex];
            setQueue(prev => {
                const newQueue = [...prev];
                const existIdx = newQueue.findIndex((q, i) => i > currentIndex && q.id === nextUnanswered.id);
                if (existIdx !== -1) {
                    setTimeout(() => setCurrentIndex(existIdx), 0);
                    return newQueue;
                } else {
                    newQueue.splice(currentIndex + 1, 0, nextUnanswered);
                    setTimeout(() => setCurrentIndex(currentIndex + 1), 0);
                    return newQueue;
                }
            });
        } else {
            alert("No more unanswered questions ahead in the database!");
        }
    }, [currentQuestion, questions, currentIndex]);

    if (loading) {
        return (
            <div className="flex-1 flex items-center justify-center">
                <div className="animate-pulse text-slate-400 dark:text-slate-500">Loading questions...</div>
            </div>
        );
    }

    return (
        <div className="flex-1 flex flex-col overflow-hidden">
            {/* Onboarding overlay */}
            {showOnboarding && (
                <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setShowOnboarding(false)}>
                    <div className="bg-white dark:bg-slate-800 rounded-2xl p-8 max-w-sm text-center shadow-2xl" onClick={e => e.stopPropagation()}>
                        <h2 className="text-xl font-bold text-slate-800 dark:text-white mb-3">Welcome to your Subject!</h2>
                        <p className="text-slate-600 dark:text-slate-300 mb-2">Swipe <span className="text-emerald-500 font-semibold">right</span> if you know it</p>
                        <p className="text-slate-600 dark:text-slate-300 mb-2">Swipe <span className="text-red-500 font-semibold">left</span> if you don't</p>
                        <p className="text-slate-600 dark:text-slate-300 mb-6">Tap the card to reveal the hint</p>
                        <button
                            onClick={() => setShowOnboarding(false)}
                            className="w-full py-3 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition-colors"
                        >
                            Let's go!
                        </button>
                    </div>
                </div>
            )}

            {/* Study mode & filter pills */}
            <div className="px-4 pt-3 pb-2 space-y-2">
                {/* Mode selector */}
                <div className="relative">
                    <button
                        onClick={() => setShowModeDropdown(!showModeDropdown)}
                        className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                    >
                        <span>{currentMode?.icon}</span>
                        <span>{currentMode?.label}</span>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                    </button>

                    {showModeDropdown && (
                        <>
                            <div className="fixed inset-0 z-10" onClick={() => setShowModeDropdown(false)} />
                            <div className="absolute left-0 top-full mt-1 z-20 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden min-w-[200px]">
                                {STUDY_MODES.map(mode => (
                                    <button
                                        key={mode.id}
                                        onClick={() => { setStudyMode(mode.id); setShowModeDropdown(false); }}
                                        className={`w-full text-left px-4 py-2.5 flex items-center gap-3 text-sm transition-colors
                      ${mode.id === studyMode
                                                ? 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300'
                                                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                                    >
                                        <span>{mode.icon}</span>
                                        <span>{mode.label}</span>
                                    </button>
                                ))}
                            </div>
                        </>
                    )}
                </div>

                {/* Category filter pills */}
                <div ref={pillsRef} className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                    <button
                        onClick={() => setSelectedCategories([])}
                        className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium transition-all
              ${selectedCategories.length === 0
                                ? 'bg-slate-800 dark:bg-white text-white dark:text-slate-800'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'}`}
                    >
                        All ({dueCounts.All || 0})
                    </button>
                    {getCategories(activeDataset).map(cat => (
                        <button
                            key={cat}
                            onClick={() => toggleCategory(cat)}
                            className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium transition-all whitespace-nowrap
                ${selectedCategories.includes(cat)
                                    ? 'text-white shadow-lg'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'}`}
                            style={selectedCategories.includes(cat) ? { backgroundColor: getCategoryColor(cat, activeDataset) } : {}}
                        >
                            {cat.length > 16 ? cat.slice(0, 14) + '…' : cat} ({dueCounts[cat] || 0})
                        </button>
                    ))}
                </div>
            </div>

            {/* Card area + action buttons as one unit */}
            <div className="flex-1 flex flex-col items-center justify-start pt-2 px-4 min-h-0 overflow-hidden">
                {questions.length === 0 ? (
                    <div className="text-center p-8 mt-10">
                        <div className="w-20 h-20 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-6 text-slate-400">
                            <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18 18.247 18.477 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                            </svg>
                        </div>
                        <h2 className="text-2xl font-bold text-slate-800 dark:text-white mb-2">No cards here yet</h2>
                        <p className="text-slate-500 dark:text-slate-400 mb-8 max-w-sm mx-auto">
                            Add some questions to start studying this subject.
                        </p>
                        <button
                            onClick={() => navigate('/editor')}
                            className="px-8 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-500/25 active:scale-95"
                        >
                            Create First Card
                        </button>
                    </div>
                ) : allMastered ? (
                    <div className="text-center p-8 mt-10">
                        <h2 className="text-2xl font-bold text-slate-800 dark:text-white mb-2">All {questions?.length} questions mastered!</h2>
                        <p className="text-slate-500 dark:text-slate-400 text-lg">You're ready. Go crush that exam.</p>
                    </div>
                ) : isDone ? (
                    <div className="text-center p-8 mt-10">
                        <h2 className="text-2xl font-bold text-slate-800 dark:text-white mb-2">You're all caught up!</h2>
                        <p className="text-slate-500 dark:text-slate-400 mb-1">
                            Reviewed <strong>{sessionStats.reviewed}</strong> cards today
                        </p>
                        <p className="text-slate-500 dark:text-slate-400 mb-6">
                            Correct: {sessionStats.correct} &nbsp; Wrong: {sessionStats.wrong}
                        </p>
                        <p className="text-sm text-slate-400 dark:text-slate-500 mb-6">Come back tomorrow, or try a Category Drill!</p>
                        <button
                            onClick={() => { setStudyMode('category'); }}
                            className="px-6 py-3 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition-colors"
                        >
                            Start Category Drill
                        </button>
                    </div>
                ) : currentQuestion ? (
                    <>
                        <div className="w-full flex-1 flex flex-row items-center justify-center gap-4 min-h-0 max-h-[75%] px-2">
                            {/* Left Sidebar Controls */}
                            <div className="flex flex-col gap-3 bg-slate-50 dark:bg-slate-900/50 p-2 rounded-2xl border border-slate-100 dark:border-slate-800 shrink-0 shadow-sm h-fit my-auto">
                                <div className="flex flex-col items-center gap-1.5">
                                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Diff</span>
                                    {[1, 2, 3, 4, 5].map(level => {
                                        const isActive = currentQuestion.difficulty === level || (level === 1 && !currentQuestion.difficulty);
                                        return (
                                            <button
                                                key={level}
                                                onClick={() => updateQuestionField('difficulty', level)}
                                                className={`w-7 h-7 rounded-lg font-bold text-[10px] transition-all flex items-center justify-center
                                                    ${isActive 
                                                        ? 'bg-indigo-600 text-white shadow-md' 
                                                        : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-300 dark:hover:bg-slate-700'
                                                    }`}
                                            >
                                                {level}
                                            </button>
                                        )
                                    })}
                                </div>
                                <div className="h-px bg-slate-200 dark:bg-slate-800 w-full"></div>
                                <button
                                    onClick={() => updateQuestionField('favorite', !currentQuestion.favorite)}
                                    className={`w-8 h-8 flex items-center justify-center rounded-xl transition-colors border shadow-sm mx-auto
                                        ${currentQuestion.favorite 
                                            ? 'bg-amber-100 text-amber-600 border-amber-200 dark:bg-amber-900/40 dark:border-amber-800 dark:text-amber-400' 
                                            : 'bg-slate-100 text-slate-400 border-slate-200 dark:bg-slate-800 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
                                        }`}
                                    title="Favorite"
                                >
                                    <svg className={`w-4 h-4 ${currentQuestion.favorite ? 'fill-current' : 'fill-none stroke-current stroke-2'}`} viewBox="0 0 24 24">
                                        <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" strokeLinecap="round" strokeLinejoin="round" />
                                    </svg>
                                </button>
                                
                                <button
                                    onClick={handleNextUnanswered}
                                    className="w-8 h-8 flex items-center justify-center bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 rounded-xl transition-colors hover:bg-indigo-200 dark:hover:bg-indigo-900/60 shadow-sm mx-auto"
                                    title="Next Unanswered"
                                >
                                    <svg className="w-4 h-4 fill-none stroke-current stroke-[2.5]" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M13 5l7 7-7 7M5 5l7 7-7 7" />
                                    </svg>
                                </button>
                            </div>

                            {/* Main Card */}
                            <div className="w-full max-w-[360px] h-full flex flex-col justify-center min-h-0">
                                <SwipeCard
                                    key={currentQuestion.id + '-' + currentIndex}
                                    question={currentQuestion}
                                    onKnow={handleKnow}
                                    onDontKnow={handleDontKnow}
                                    onEdit={handleEdit}
                                    showHintAuto={settings.showHintAuto}
                                    difficultyMode={settings.difficultyMode}
                                    activeDataset={activeDataset}
                                />
                            </div>
                        </div>

                        {/* Progress + session stats - moved higher and made more compact */}
                        <div className="mt-2 mb-1 text-center">
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                                {currentIndex + 1} / {queue.length} {studyMode === 'due' ? 'due today' : 'cards'}
                            </span>
                            {sessionStats.reviewed > 0 && (
                                <span className="text-[10px] text-slate-400 dark:text-slate-500 ml-3">
                                    Correct: {sessionStats.correct} &nbsp; Wrong: {sessionStats.wrong}
                                </span>
                            )}
                        </div>

                        {/* Action buttons — inline, right below the card */}
                        <div className="mt-4 mb-2 flex items-center justify-center gap-6">
                            <button
                                onClick={handleDontKnow}
                                className="w-14 h-14 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-full flex items-center justify-center transition-all hover:scale-110 active:scale-90 border border-red-200 dark:border-red-800 shadow-lg shadow-red-500/10"
                                title="Don't know (← or j)"
                            >
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>

                            {undoStack.length > 0 && (
                                <button
                                    onClick={handleUndo}
                                    className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500
                      flex items-center justify-center text-sm shadow
                      hover:bg-slate-200 dark:hover:bg-slate-700 hover:scale-110
                      active:scale-95 transition-all"
                                    title="Undo (u)"
                                >
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                                    </svg>
                                </button>
                            )}

                            <button
                                onClick={handleKnow}
                                className="w-14 h-14 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center transition-all hover:scale-110 active:scale-90 border border-emerald-200 dark:border-emerald-800 shadow-lg shadow-emerald-500/10"
                                title="Know it (→ or k)"
                            >
                                <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                </svg>
                            </button>
                        </div>
                    </>
                ) : null}
            </div>
        </div>
    );
}
