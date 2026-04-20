import { useState, useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { renderPhysicsNotation as renderMath } from '../lib/physics-notation';
import { putDataset } from '../lib/db';
import { generateGeminiHint } from '../lib/gemini';

export default function Editor({ questions, setQuestions, activeDataset }) {
    const location = useLocation();
    const queryId = useMemo(() => new URLSearchParams(location.search).get('id'), [location.search]);

    const [currentIndex, setCurrentIndex] = useState(0);

    // Initial index from URL
    useEffect(() => {
        if (queryId && questions.length > 0) {
            const index = questions.findIndex(q => q.id === parseInt(queryId));
            if (index !== -1) setCurrentIndex(index);
        }
    }, [queryId, questions]);

    const [isSaving, setIsSaving] = useState(false);
    const [saveSuccess, setSaveSuccess] = useState(false);
    const [isGeneratingHint, setIsGeneratingHint] = useState(false);

    const question = questions[currentIndex] || null;

    // Local state for the current question's edits
    const [localQuestion, setLocalQuestion] = useState('');
    const [localCategory, setLocalCategory] = useState('');
    const [localHint, setLocalHint] = useState('');
    const [localExpectedAnswer, setLocalExpectedAnswer] = useState('');
    const [localDifficulty, setLocalDifficulty] = useState(1);
    const [localFavorite, setLocalFavorite] = useState(false);
    const [localTags, setLocalTags] = useState([]);
    const [tagInput, setTagInput] = useState('');

    useEffect(() => {
        if (question) {
            setLocalQuestion(question.question || '');
            setLocalCategory(question.category || 'General');
            setLocalHint(question.hint || '');
            setLocalExpectedAnswer(question.expected_answer || '');
            setLocalDifficulty(question.difficulty || 1);
            setLocalFavorite(question.favorite || false);
            setLocalTags(question.tags || []);
        }
    }, [currentIndex, question]);

    const handleSave = async () => {
        if (!question || !activeDataset) return;
        setIsSaving(true);
        setSaveSuccess(false);

        // Update the global questions array
        const updatedQuestions = [...questions];
        updatedQuestions[currentIndex] = {
            ...question,
            question: localQuestion,
            category: localCategory,
            hint: localHint,
            expected_answer: localExpectedAnswer,
            difficulty: localDifficulty,
            favorite: localFavorite,
            tags: localTags
        };

        try {
            // Save to IndexedDB
            const updatedDataset = {
                ...activeDataset,
                questions: updatedQuestions
            };
            await putDataset(updatedDataset);

            // Update parent state
            setQuestions(updatedQuestions);

            setSaveSuccess(true);
            setTimeout(() => setSaveSuccess(false), 2000);
        } catch (error) {
            console.error(error);
            alert(`Failed to save to local storage: ${error.message}`);
        } finally {
            setIsSaving(false);
        }
    };

    const handleGenerateHint = async () => {
        if (!localQuestion.trim()) return;
        setIsGeneratingHint(true);
        try {
            const hint = await generateGeminiHint(localQuestion);
            if (hint) {
                setLocalHint(hint);
            }
        } catch (error) {
            console.error(error);
            alert(`AI Error: ${error.message}`);
        } finally {
            setIsGeneratingHint(false);
        }
    };

    const handleNext = () => {
        if (currentIndex < questions.length - 1) setCurrentIndex(prev => prev + 1);
    };

    const handlePrev = () => {
        if (currentIndex > 0) setCurrentIndex(prev => prev - 1);
    };

    const handleNextUnanswered = () => {
        const nextIndex = questions.findIndex((q, i) => i > currentIndex && (!q.expected_answer || !q.expected_answer.trim()));
        if (nextIndex !== -1) {
            setCurrentIndex(nextIndex);
        } else {
            alert("No more unanswered questions ahead!");
        }
    };

    if (!questions.length) {
        return (
            <div className="flex-1 flex flex-col items-center justify-center p-4 mt-20">
                <div className="w-20 h-20 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-6 text-slate-400">
                    <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                    </svg>
                </div>
                <h2 className="text-xl font-bold text-slate-800 dark:text-white mb-2">Editor is empty</h2>
                <p className="text-slate-500 dark:text-slate-400 mb-8 max-w-sm text-center">
                    This subject doesn't have any cards yet. Be the first to add one!
                </p>
                <button
                    onClick={() => {
                        const newId = 1;
                        const newQ = { id: newId, question: '', hint: '', category: 'General', expected_answer: '', difficulty: 1, favorite: false };
                        setQuestions([newQ]);
                        setCurrentIndex(0);
                    }}
                    className="px-8 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-500/25 active:scale-95"
                >
                    Create First Card
                </button>
            </div>
        );
    }

    return (
        <div className="flex-1 overflow-y-auto pb-24 pt-4 px-4 bg-slate-50 dark:bg-slate-950">
            <div className="max-w-2xl mx-auto space-y-6">

                {/* Header / Navigation Controls */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <button
                        onClick={handlePrev}
                        disabled={currentIndex === 0}
                        className="px-4 py-2 bg-slate-100 dark:bg-slate-800 rounded-xl disabled:opacity-50 font-medium text-slate-700 dark:text-slate-300 transition-colors hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95"
                    >
                        &larr; Prev
                    </button>

                    <div className="flex flex-col items-center">
                        <span className="text-xs text-slate-500 font-medium uppercase tracking-wider mb-1">Question</span>
                        <div className="flex items-center gap-2">
                            <input
                                type="number"
                                value={currentIndex + 1}
                                onChange={(e) => {
                                    let val = parseInt(e.target.value) - 1;
                                    if (val >= 0 && val < questions.length) setCurrentIndex(val);
                                }}
                                className="w-16 text-center bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg py-1 px-2 font-mono text-sm border-none focus:ring-2 focus:ring-indigo-500"
                            />
                            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">/ {questions.length}</span>
                        </div>
                        <div className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-1 font-semibold">
                            {questions.filter(q => q.expected_answer?.trim()).length} answered
                        </div>
                    </div>

                    <div className="flex gap-2">
                        <button
                            onClick={handleNextUnanswered}
                            className="px-3 py-2 bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 rounded-xl font-medium transition-colors hover:bg-amber-200 dark:hover:bg-amber-900/50 active:scale-95 text-sm"
                            title="Jump to next unanswered"
                        >
                            Next Unanswered &rarr;
                        </button>
                        <button
                            onClick={() => {
                                const newId = Math.max(0, ...questions.map(q => q.id)) + 1;
                                const newQ = { id: newId, question: '', hint: '', category: 'Custom', expected_answer: '', difficulty: 1, favorite: false };
                                const updatedQs = [...questions, newQ];
                                setQuestions(updatedQs);
                                setTimeout(() => setCurrentIndex(updatedQs.length - 1), 0);
                            }}
                            className="px-3 py-2 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 rounded-xl font-medium transition-colors hover:bg-indigo-200 dark:hover:bg-indigo-900/50 active:scale-95 text-sm"
                            title="Add New Question"
                        >
                            + New
                        </button>
                        <button
                            onClick={handleNext}
                            disabled={currentIndex === questions.length - 1}
                            className="px-4 py-2 bg-slate-100 dark:bg-slate-800 rounded-xl disabled:opacity-50 font-medium text-slate-700 dark:text-slate-300 transition-colors hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95"
                        >
                            Next &rarr;
                        </button>
                    </div>
                </div>

                {/* Content Area */}
                <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-xl shadow-indigo-500/5 dark:shadow-none border border-slate-200 dark:border-slate-800 space-y-6">

                    {/* ID and Category Badge */}
                    <div className="flex flex-col gap-4 mb-4">
                        <div className="flex justify-between items-center bg-slate-50 dark:bg-slate-900/50 p-2 rounded-xl border border-slate-100 dark:border-slate-800">
                            <div className="flex flex-col gap-2 w-full">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Category</label>
                                <input
                                    type="text"
                                    value={localCategory}
                                    onChange={(e) => setLocalCategory(e.target.value)}
                                    className="bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 text-sm font-bold px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-indigo-500 w-full"
                                />
                            </div>
                        </div>
                        
                        <div className="flex justify-between items-center bg-slate-50 dark:bg-slate-900/50 p-2 rounded-xl border border-slate-100 dark:border-slate-800">
                            <div className="flex items-center gap-3">
                                <span className="text-xs font-bold text-slate-400 uppercase tracking-wide">Difficulty</span>
                                <div className="flex gap-1">
                                    {[1, 2, 3, 4, 5].map(level => (
                                        <button
                                            key={level}
                                            onClick={() => setLocalDifficulty(level)}
                                            className={`w-8 h-8 rounded-lg font-bold text-sm transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500
                                                ${localDifficulty === level 
                                                    ? 'bg-indigo-600 text-white shadow-md' 
                                                    : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-300 dark:hover:bg-slate-700'
                                                }`}
                                        >
                                            {level}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <button
                                onClick={() => setLocalFavorite(!localFavorite)}
                                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors border
                                    ${localFavorite 
                                        ? 'bg-amber-100 text-amber-600 border-amber-200 dark:bg-amber-900/30 dark:border-amber-800 dark:text-amber-400' 
                                        : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                                    }`}
                            >
                                <svg className={`w-5 h-5 ${localFavorite ? 'fill-current' : 'fill-none stroke-current stroke-2'}`} viewBox="0 0 24 24">
                                    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                                {localFavorite ? 'Favorited' : 'Add to Favorites'}
                            </button>
                        </div>

                        {/* Tag Editor */}
                        <div>
                            <h3 className="text-sm font-bold text-slate-400 mb-2 uppercase tracking-wide">Topic Tags</h3>
                            <div className="flex flex-wrap gap-2 mb-2">
                                {localTags.map(tag => (
                                    <span key={tag} className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 text-xs font-semibold border border-indigo-100 dark:border-indigo-800 transition-all hover:pr-1 group">
                                        #{tag}
                                        <button 
                                            onClick={() => setLocalTags(prev => prev.filter(t => t !== tag))}
                                            className="hover:text-red-500 transition-colors"
                                        >
                                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
                                            </svg>
                                        </button>
                                    </span>
                                ))}
                            </div>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    value={tagInput}
                                    onChange={(e) => setTagInput(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' && tagInput.trim()) {
                                            e.preventDefault();
                                            if (!localTags.includes(tagInput.trim())) {
                                                setLocalTags(prev => [...prev, tagInput.trim()]);
                                            }
                                            setTagInput('');
                                        }
                                    }}
                                    placeholder="Add a tag and press Enter..."
                                    className="flex-1 px-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                                />
                                <button
                                    onClick={() => {
                                        if (tagInput.trim() && !localTags.includes(tagInput.trim())) {
                                            setLocalTags(prev => [...prev, tagInput.trim()]);
                                            setTagInput('');
                                        }
                                    }}
                                    className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-xl text-sm font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition-all"
                                >
                                    Add
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Question Display */}
                    <div>
                        <h3 className="text-sm font-bold text-slate-400 mb-2 uppercase tracking-wide flex justify-between">
                            <span>Question</span>
                        </h3>
                        <textarea
                            value={localQuestion}
                            onChange={(e) => setLocalQuestion(e.target.value)}
                            placeholder="Type the question content here..."
                            className="w-full h-24 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none resize-y"
                        />
                        {localQuestion && (
                            <div className="mt-2 p-3 bg-slate-50 dark:bg-slate-950/30 rounded-lg text-sm border border-slate-100 dark:border-slate-800/50">
                                <span className="text-xs text-slate-400 block mb-1">Preview:</span>
                                <div className="text-slate-800 dark:text-slate-200 prose dark:prose-invert max-w-none font-medium text-lg">
                                    {renderMath(localQuestion)}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Hint Editor */}
                    <div>
                        <div className="flex justify-between items-center mb-2">
                            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wide">Hint</h3>
                            <button
                                onClick={handleGenerateHint}
                                disabled={isGeneratingHint || !localQuestion.trim()}
                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white transition-all shadow-sm
                                    ${isGeneratingHint || !localQuestion.trim()
                                        ? 'bg-slate-400 cursor-not-allowed'
                                        : 'bg-gradient-to-r from-fuchsia-500 to-purple-600 hover:from-fuchsia-600 hover:to-purple-700 hover:shadow-md'
                                    }`}
                            >
                                {isGeneratingHint ? 'Generating...' : 'Generate Hint'}
                            </button>
                        </div>
                        <textarea
                            value={localHint}
                            onChange={(e) => setLocalHint(e.target.value)}
                            placeholder="Enter a brief hint here..."
                            className="w-full h-24 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none resize-y transition-shadow"
                        />
                        {localHint && (
                            <div className="mt-2 p-3 bg-slate-50 dark:bg-slate-950/30 rounded-lg text-sm border border-slate-100 dark:border-slate-800/50">
                                <span className="text-xs text-slate-400 block mb-1">Preview:</span>
                                <div className="text-slate-600 dark:text-slate-400 prose dark:prose-invert max-w-none">
                                    {renderMath(localHint)}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Expected Answer Editor */}
                    <div>
                        <h3 className="text-sm font-bold text-violet-500 dark:text-violet-400 mb-2 uppercase tracking-wide">
                            Expected Answer
                        </h3>
                        <textarea
                            value={localExpectedAnswer}
                            onChange={(e) => setLocalExpectedAnswer(e.target.value)}
                            placeholder="Type the comprehensive expected answer here. This will be used by the LLM later..."
                            className="w-full h-32 p-4 rounded-xl bg-violet-50/50 dark:bg-violet-950/20 border border-violet-100 dark:border-violet-900/30 text-slate-700 dark:text-slate-300 focus:ring-2 focus:ring-violet-500 focus:border-violet-500 outline-none resize-y transition-shadow"
                        />
                        {localExpectedAnswer && (
                            <div className="mt-2 p-3 bg-slate-50 dark:bg-slate-950/30 rounded-lg text-sm border border-slate-100 dark:border-slate-800/50">
                                <span className="text-xs text-slate-400 block mb-1">Preview:</span>
                                <div className="text-slate-600 dark:text-slate-400 prose dark:prose-invert max-w-none">
                                    {renderMath(localExpectedAnswer)}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Save Action */}
                    <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end items-center gap-4">
                        {saveSuccess && (
                            <span className="text-emerald-500 dark:text-emerald-400 text-sm font-medium flex items-center gap-1 animate-pulse">
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                                Saved to local database!
                            </span>
                        )}
                        <button
                            onClick={handleSave}
                            disabled={isSaving}
                            className={`px-8 py-3 rounded-xl font-bold text-white shadow-lg transition-all active:scale-95
                                ${isSaving
                                    ? 'bg-indigo-400 cursor-not-allowed'
                                    : 'bg-indigo-600 hover:bg-indigo-700 hover:shadow-indigo-500/25 dark:hover:shadow-indigo-500/10'
                                }`}
                        >
                            {isSaving ? 'Saving...' : 'Save Changes'}
                        </button>
                    </div>

                </div>
            </div>
        </div>
    );
}
