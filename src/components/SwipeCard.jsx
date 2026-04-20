import { useState, useRef, useCallback } from 'react';
import { useSpring, animated } from '@react-spring/web';
import { useDrag } from '@use-gesture/react';
import { getCategoryColor } from '../lib/constants';
import { renderPhysicsNotation } from '../lib/physics-notation';
import { generateGeminiFollowUp } from '../lib/gemini';

const SWIPE_THRESHOLD = 100;

export default function SwipeCard({ question, onKnow, onDontKnow, onEdit, showHintAuto, difficultyMode = 'easy', activeDataset }) {
    const [flipped, setFlipped] = useState(false);
    const [gone, setGone] = useState(false);
    const [showAnswer, setShowAnswer] = useState(false);
    const [showFollowup, setShowFollowup] = useState(false);
    const [followupText, setFollowupText] = useState('');
    const [isLoadingFollowup, setIsLoadingFollowup] = useState(false);
    const [followupError, setFollowupError] = useState('');
    const containerRef = useRef(null);

    const [{ x, rotate, scale, opacity }, api] = useSpring(() => ({
        x: 0, rotate: 0, scale: 1, opacity: 1,
        config: { tension: 300, friction: 25 }
    }));

    const [{ ry }, flipApi] = useSpring(() => ({
        ry: 0,
        config: { tension: 400, friction: 30 }
    }));

    const reset = useCallback(() => {
        setFlipped(false);
        setGone(false);
        setShowAnswer(false);
        setShowFollowup(false);
        setFollowupText('');
        setFollowupError('');
        api.start({ x: 0, rotate: 0, scale: 1, opacity: 1, immediate: false });
        flipApi.start({ ry: 0 });
    }, [api, flipApi]);

    const flyOut = useCallback((direction) => {
        if (gone) return;
        setGone(true);
        const flyX = direction * 500;
        api.start({
            x: flyX,
            rotate: direction * 15,
            opacity: 0,
            config: { tension: 200, friction: 25 },
            onRest: () => {
                if (direction > 0) onKnow?.();
                else onDontKnow?.();
                setTimeout(() => reset(), 50);
            }
        });
    }, [gone, api, onKnow, onDontKnow, reset]);

    const bind = useDrag(({ active, movement: [mx], direction: [dx], velocity: [vx], cancel }) => {
        if (gone || showAnswer || showFollowup) return;

        if (active) {
            api.start({
                x: mx,
                rotate: mx / 15,
                scale: 1.02,
                immediate: true
            });
        } else {
            if (Math.abs(mx) > SWIPE_THRESHOLD || vx > 0.5) {
                flyOut(mx > 0 ? 1 : -1);
            } else {
                api.start({ x: 0, rotate: 0, scale: 1 });
            }
        }
    }, {
        axis: 'x',
        filterTaps: true,
        pointer: { touch: true }
    });

    const handleFlip = (e) => {
        // Prevent flip when clicking action buttons
        if (e.target.closest('button')) return;

        if (!gone && !showAnswer && !showFollowup && difficultyMode !== 'hard') {
            setFlipped(f => !f);
            flipApi.start({ ry: flipped ? 0 : 180 });
        }
    };

    const handleGenerateFollowup = async (e) => {
        e.stopPropagation();
        setShowFollowup(true);
        if (followupText || isLoadingFollowup) return;
        
        setIsLoadingFollowup(true);
        setFollowupError('');
        
        try {
            const text = await generateGeminiFollowUp(question?.question, question?.expected_answer);
            setFollowupText(text);
        } catch (err) {
            setFollowupError(err.message || 'Failed to generate follow-up');
        } finally {
            setIsLoadingFollowup(false);
        }
    };

    // Color overlay based on drag
    const greenOpacity = x.to(v => Math.max(0, Math.min(1, v / 200)));
    const redOpacity = x.to(v => Math.max(0, Math.min(1, -v / 200)));

    const catColor = getCategoryColor(question?.category, activeDataset);
    const questionText = renderPhysicsNotation(question?.question || '');
    const hintText = renderPhysicsNotation(question?.hint || '');
    const answerText = renderPhysicsNotation(question?.expected_answer || '');

    return (
        <div ref={containerRef} className="relative w-full h-full max-h-[60vh] flex justify-center items-center" style={{ touchAction: 'pan-y' }}>
            <animated.div
                {...bind()}
                onClick={handleFlip}
                style={{
                    x,
                    rotate: rotate.to(r => `${r}deg`),
                    scale,
                    opacity,
                    perspective: '1200px',
                    cursor: showAnswer ? 'default' : 'grab',
                    touchAction: 'none'
                }}
                className="w-full max-w-lg select-none flex items-center"
            >
                <div className="flex-1 relative">
                    <animated.div
                        style={{
                            transform: ry.to(v => `rotateY(${v}deg)`),
                            transformStyle: 'preserve-3d'
                        }}
                        className="relative"
                    >
                        {/* Front */}
                        <div
                            className="relative rounded-2xl shadow-2xl p-6 min-h-[340px] flex flex-col backface-hidden
                  bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                            style={{ backfaceVisibility: 'hidden' }}
                        >
                            {/* Green overlay */}
                            <animated.div
                                style={{ opacity: greenOpacity }}
                                className="absolute inset-0 rounded-2xl bg-emerald-500/20 pointer-events-none z-10"
                            />
                            <animated.div
                                style={{ opacity: greenOpacity }}
                                className="absolute top-6 right-6 z-20 text-emerald-500 font-bold text-2xl border-4 border-emerald-500 rounded-xl px-4 py-1 rotate-12 pointer-events-none"
                            >
                                KNOW IT
                            </animated.div>

                            {/* Red overlay */}
                            <animated.div
                                style={{ opacity: redOpacity }}
                                className="absolute inset-0 rounded-2xl bg-red-500/20 pointer-events-none z-10"
                            />
                            <animated.div
                                style={{ opacity: redOpacity }}
                                className="absolute top-6 left-6 z-20 text-red-500 font-bold text-2xl border-4 border-red-500 rounded-xl px-4 py-1 -rotate-12 pointer-events-none"
                            >
                                NOPE
                            </animated.div>

                            {/* Category badge */}
                            <div className="mb-4 flex items-center gap-2">
                                <span
                                    className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold text-white"
                                    style={{ backgroundColor: catColor }}
                                >
                                    {question?.category}
                                </span>
                                <span className="text-xs text-slate-400 dark:text-slate-500">#{question?.id}</span>
                            </div>

                            {/* Tags */}
                            {question?.tags?.length > 0 && (
                                <div className="mb-4 flex flex-wrap gap-1.5 -mt-2">
                                    {question.tags.map(tag => (
                                        <span key={tag} className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-medium text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                                            #{tag}
                                        </span>
                                    ))}
                                </div>
                            )}

                            {/* Question */}
                            <div className="flex-1 flex items-center justify-center overflow-y-auto">
                                <p className="text-lg md:text-xl text-center font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
                                    {questionText}
                                </p>
                            </div>

                            {/* Tap prompt */}
                            <div className="mt-4 text-center">
                                {difficultyMode === 'hard' ? (
                                    <span className="text-xs text-red-400 dark:text-red-500 flex items-center justify-center gap-1 font-semibold uppercase tracking-wider">
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                        </svg>
                                        Hints Locked (Hard Mode)
                                    </span>
                                ) : (
                                    <span className="text-xs text-slate-400 dark:text-slate-500 flex items-center justify-center gap-1">
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                                d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
                                        </svg>
                                        tap to reveal hint
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Back (hint) */}
                        <div
                            className="absolute inset-0 rounded-2xl shadow-2xl p-6 min-h-[340px] flex flex-col
                  bg-gradient-to-br from-indigo-50 to-violet-50 dark:from-slate-800 dark:to-slate-900
                  border border-indigo-200 dark:border-indigo-800"
                            style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
                        >
                            {/* Category badge */}
                            <div className="mb-4 flex items-center gap-2">
                                <span
                                    className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold text-white"
                                    style={{ backgroundColor: catColor }}
                                >
                                    {question?.category}
                                </span>
                                <span className="text-xs text-indigo-400">HINT</span>
                            </div>

                            {/* Hint content */}
                            <div className="flex-1 flex items-center justify-center overflow-y-auto">
                                {hintText ? (
                                    <p className="text-lg md:text-xl text-center text-indigo-800 dark:text-indigo-200 leading-relaxed">
                                        {hintText}
                                    </p>
                                ) : (
                                    <div className="text-center">
                                        <p className="text-slate-500 dark:text-slate-400 italic">
                                            No hint available — you're on your own!
                                        </p>
                                    </div>
                                )}
                            </div>

                            <div className="mt-4 text-center">
                                <span className="text-xs text-indigo-400 dark:text-indigo-500">
                                    tap again to see question
                                </span>
                            </div>
                        </div>
                    </animated.div>

                    {/* Expected Answer Overlay */}
                    {showAnswer && (
                        <div className="absolute inset-0 z-50 rounded-2xl bg-white dark:bg-slate-800 p-6 flex flex-col shadow-inner animate-in fade-in zoom-in duration-200">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-xs font-bold text-violet-500 uppercase tracking-widest">Expected Answer</h3>
                                <button
                                    onClick={(e) => { e.stopPropagation(); setShowAnswer(false); }}
                                    className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-colors"
                                >
                                    <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>
                            </div>
                            <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
                                <p className="text-base text-slate-700 dark:text-slate-200 leading-relaxed font-physics">
                                    {answerText}
                                </p>
                            </div>
                            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700 text-center">
                                <p className="text-[10px] text-slate-400 italic">
                                    Use this only to verify your logic. Honest self-grading is key!
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Follow-up Overlay */}
                    {showFollowup && (
                        <div className="absolute inset-0 z-50 rounded-2xl bg-white dark:bg-slate-800 p-6 flex flex-col shadow-inner animate-in fade-in zoom-in duration-200">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-xs font-bold text-indigo-500 uppercase tracking-widest flex items-center gap-2">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                                    </svg>
                                    Committee Follow-up
                                </h3>
                                <button
                                    onClick={(e) => { e.stopPropagation(); setShowFollowup(false); }}
                                    className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-colors"
                                >
                                    <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>
                            </div>
                            <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar flex flex-col items-center justify-center">
                                {isLoadingFollowup ? (
                                    <div className="flex flex-col items-center text-indigo-500">
                                        <svg className="animate-spin w-8 h-8 mb-4" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                        </svg>
                                        <p className="text-sm font-medium animate-pulse">Consulting the committee...</p>
                                    </div>
                                ) : followupError ? (
                                    <div className="text-center w-full">
                                        <p className="text-red-500 mb-2 font-bold uppercase text-xs tracking-widest">Error</p>
                                        <p className="text-sm text-slate-600 dark:text-slate-300 bg-red-50 dark:bg-red-900/20 p-3 rounded-lg border border-red-100 dark:border-red-900/50">
                                            {followupError}
                                        </p>
                                    </div>
                                ) : (
                                    <p className="text-base text-slate-700 dark:text-slate-200 leading-relaxed font-physics self-start">
                                        {renderPhysicsNotation(followupText)}
                                    </p>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Right side action buttons */}
                <div className="flex flex-col gap-3 ml-3 sm:ml-4 z-20">
                    {question?.expected_answer && (
                        <button
                            onClick={(e) => { e.stopPropagation(); setShowAnswer(true); }}
                            className={`w-10 h-10 rounded-full flex items-center justify-center transition-all shadow-md
                                ${showAnswer ? 'bg-violet-500 text-white' : 'bg-white dark:bg-slate-800 text-violet-500 hover:scale-110 active:scale-95 border border-violet-100 dark:border-violet-900/30'}`}
                            title="Show Expected Answer"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                        </button>
                    )}
                    <button
                        onClick={handleGenerateFollowup}
                        className={`w-10 h-10 rounded-full flex items-center justify-center transition-all shadow-md
                            ${showFollowup ? 'bg-indigo-500 text-white' : 'bg-white dark:bg-slate-800 text-indigo-500 hover:scale-110 active:scale-95 border border-indigo-100 dark:border-indigo-900/30'}`}
                        title="Committee Follow-Up"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                        </svg>
                    </button>
                    <button
                        onClick={(e) => { e.stopPropagation(); onEdit?.(question.id); }}
                        className="w-10 h-10 rounded-full bg-white dark:bg-slate-800 text-slate-400 dark:text-slate-500 
                            flex items-center justify-center hover:scale-110 active:scale-95 transition-all shadow-md
                            border border-slate-100 dark:border-slate-700"
                        title="Edit Question"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                        </svg>
                    </button>
                </div>
            </animated.div>
        </div>
    );
}
