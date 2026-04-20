import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function Welcome({ onSeedExample, onOpenCreateSubject }) {
    const navigate = useNavigate();
    const [isSeeding, setIsSeeding] = useState(false);

    const handleSeed = async () => {
        setIsSeeding(true);
        await onSeedExample();
        setIsSeeding(false);
        // App.jsx will handle the reload/state update
    };

    return (
        <div className="flex-1 flex flex-col items-center justify-center p-6 bg-slate-50 dark:bg-slate-950 text-center overflow-y-auto">
            <div className="max-w-3xl mx-auto space-y-12 py-10">
                
                {/* Hero Section */}
                <div className="space-y-4 animate-in fade-in slide-in-from-bottom-5 duration-700">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-xs font-bold uppercase tracking-widest border border-indigo-100 dark:border-indigo-800/50 mb-4">
                        <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
                        </span>
                        Beta Release 1.0
                    </div>
                    <h1 className="text-5xl md:text-7xl font-black tracking-tight text-slate-900 dark:text-white leading-[1.1]">
                        Master Anything with <br />
                        <span className="bg-gradient-to-r from-indigo-500 via-purple-500 to-violet-600 bg-clip-text text-transparent">
                            StudySidekick
                        </span>
                    </h1>
                    <p className="text-xl md:text-2xl text-slate-500 dark:text-slate-400 max-w-2xl mx-auto font-medium leading-relaxed">
                        A local-first, AI-assisted spaced repetition platform designed for life-long learners.
                    </p>
                </div>

                {/* Main Actions */}
                <div className="flex flex-col md:flex-row gap-4 justify-center items-center animate-in fade-in slide-in-from-bottom-8 duration-700 delay-200">
                    <button
                        onClick={handleSeed}
                        disabled={isSeeding}
                        className="group relative w-full md:w-auto px-8 py-4 bg-slate-900 dark:bg-white text-white dark:text-slate-950 rounded-2xl font-bold text-lg shadow-2xl transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 overflow-hidden"
                    >
                        <div className="absolute inset-0 bg-gradient-to-r from-indigo-500 to-purple-500 opacity-0 group-hover:opacity-10 transition-opacity"></div>
                        <div className="flex items-center justify-center gap-3">
                            {isSeeding ? (
                                <div className="w-5 h-5 border-3 border-current border-t-transparent rounded-full animate-spin"></div>
                            ) : (
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                                </svg>
                            )}
                            {isSeeding ? 'Preparing Desk...' : 'Explore Sample Subject'}
                        </div>
                    </button>

                    <button
                        onClick={onOpenCreateSubject}
                        className="w-full md:w-auto px-8 py-4 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-2 border-slate-200 dark:border-slate-800 rounded-2xl font-bold text-lg transition-all hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-700 active:scale-[0.98]"
                    >
                        Create My First Subject
                    </button>
                </div>

                {/* Features Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-8 animate-in fade-in slide-in-from-bottom-10 duration-700 delay-500">
                    <FeatureCard
                        icon={
                            <svg className="w-8 h-8 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                            </svg>
                        }
                        title="Private by Design"
                        description="All your data and API keys stay in your browser. No accounts, no tracking."
                    />
                    <FeatureCard
                        icon={
                            <svg className="w-8 h-8 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.989-2.386l-.548-.547z" />
                            </svg>
                        }
                        title="AI committee"
                        description="Get Committee-level hints and follow-up questions powered by Gemini 1.5."
                    />
                    <FeatureCard
                        icon={
                            <svg className="w-8 h-8 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                            </svg>
                        }
                        title="Scientifically Proven"
                        description="SM-2 Spaced Repetition ensures you learn more in less time."
                    />
                </div>

                {/* Footer Disclaimer */}
                <div className="pt-12 text-slate-400 dark:text-slate-600 text-sm animate-in fade-in duration-700 delay-[1000ms]">
                    Designed for students, researchers, and professional dreamers.
                </div>
            </div>
        </div>
    );
}

function FeatureCard({ icon, title, description }) {
    return (
        <div className="p-8 bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 text-left">
            <div className="w-14 h-14 bg-slate-50 dark:bg-slate-800/50 rounded-2xl flex items-center justify-center mb-6 border border-slate-100 dark:border-slate-800">
                {icon}
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-3 tracking-tight">{title}</h3>
            <p className="text-slate-500 dark:text-slate-400 leading-relaxed font-medium">
                {description}
            </p>
        </div>
    );
}
