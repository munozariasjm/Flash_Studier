import { useState, useEffect, useCallback } from 'react';
import { BrowserRouter, Routes, Route, useNavigate } from 'react-router-dom';
import ReviewScreen from './components/ReviewScreen';
import Dashboard from './components/Dashboard';
import Settings from './components/Settings';
import Navigation from './components/Navigation';
import KnowledgeGraph from './components/KnowledgeGraph';
import Editor from './components/Editor';
import DatasetManager from './components/DatasetManager';
import Welcome from './components/Welcome';
import { initializeCardStates, getSettings, getDataset, seedDefaultDataset } from './lib/db';

function AppContent({ questions, setQuestions, activeDataset }) {
    const [darkMode, setDarkMode] = useState('system');
    const navigate = useNavigate();

    // Load dark mode setting on mount
    useEffect(() => {
        getSettings().then(s => setDarkMode(s.darkMode || 'system'));
    }, []);

    // Apply dark mode
    useEffect(() => {
        const root = document.documentElement;
        if (darkMode === 'dark') {
            root.classList.add('dark');
        } else if (darkMode === 'light') {
            root.classList.remove('dark');
        } else {
            // System preference
            const mq = window.matchMedia('(prefers-color-scheme: dark)');
            const handler = (e) => {
                root.classList.toggle('dark', e.matches);
            };
            handler(mq);
            mq.addEventListener('change', handler);
            return () => mq.removeEventListener('change', handler);
        }
    }, [darkMode]);

    // Global keyboard shortcuts for navigation
    useEffect(() => {
        const handleKey = (e) => {
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
            switch (e.key) {
                case 'd':
                    e.preventDefault();
                    navigate('/dashboard');
                    break;
                case 's':
                    e.preventDefault();
                    navigate('/');
                    break;
                case 'g':
                    e.preventDefault();
                    navigate('/graph');
                    break;
            }
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [navigate]);

    const handleSeedExample = async () => {
        try {
            const [qData, mData, aData] = await Promise.all([
                fetch('/default_questions.json').then(r => r.json()),
                fetch('/default_metadata.json').then(r => r.json()),
                fetch('/default_answers.json').then(r => r.json())
            ]);
            await seedDefaultDataset(qData, mData, aData);
            window.location.reload();
        } catch (err) {
            console.error("Failed to seed example", err);
            alert("Failed to load sample data. Please check your internet connection.");
        }
    };

    if (!activeDataset && location.pathname === '/') {
        return <Welcome onSeedExample={handleSeedExample} onOpenCreateSubject={() => navigate('/subjects?create=true')} />;
    }

    return (
        <div className="flex flex-col h-[100dvh] bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white transition-colors">
            {/* Header */}
            <header className="shrink-0 px-4 py-3 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl">
                <div className="flex items-center gap-2">
                    <span className="text-lg font-bold bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                        StudySidekick
                    </span>
                    <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">Study</span>
                </div>
                <button
                    onClick={() => navigate('/dashboard')}
                    className="text-xs bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 px-3 py-1 rounded-full font-medium hover:bg-indigo-200 dark:hover:bg-indigo-900/50 transition-colors"
                >
                    Dashboard
                </button>
            </header>

            {/* Main content */}
            <Routes>
                <Route path="/" element={<ReviewScreen questions={questions} setQuestions={setQuestions} activeDataset={activeDataset} />} />
                <Route path="/dashboard" element={<Dashboard questions={questions} activeDataset={activeDataset} />} />
                <Route path="/graph" element={<KnowledgeGraph questions={questions} activeDataset={activeDataset} />} />
                <Route path="/settings" element={<Settings questions={questions} onDarkModeChange={setDarkMode} />} />
                <Route path="/editor" element={<Editor questions={questions} setQuestions={setQuestions} activeDataset={activeDataset} />} />
                <Route path="/subjects" element={<DatasetManager onDatasetChange={() => window.location.reload()} />} />
            </Routes>

            {/* Bottom nav */}
            <Navigation activeDataset={activeDataset} />
        </div>
    );
}

export default function App() {
    const [questions, setQuestions] = useState([]);
    const [datasetInfo, setDatasetInfo] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const loadInitialData = async () => {
            try {
                const settings = await getSettings();
                const activeId = settings.activeDatasetId || 'default';
                
                let dataset = await getDataset(activeId);
                
                if (dataset) {
                    setQuestions(dataset.questions);
                    setDatasetInfo(dataset);
                    await initializeCardStates(dataset.questions, dataset.id);
                } else {
                    setQuestions([]);
                    setDatasetInfo(null);
                }
                
                setLoading(false);
            } catch (err) {
                console.error("Failed to load app data", err);
                setError(err.message);
                setLoading(false);
            }
        };

        loadInitialData();
    }, []);

    if (loading) {
        return (
            <div className="h-screen flex items-center justify-center bg-slate-950">
                <div className="text-center">
                    <p className="text-lg font-bold bg-gradient-to-r from-indigo-400 to-violet-400 bg-clip-text text-transparent">
                        StudySidekick
                    </p>
                    <p className="text-sm text-slate-500 mt-1">Initializing your study desk...</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="h-screen flex items-center justify-center bg-slate-950 p-4">
                <div className="text-center max-w-md">
                    <p className="text-lg font-bold text-white mb-2">Failed to load questions</p>
                    <p className="text-sm text-slate-400 mb-4">{error}</p>
                    <button
                        onClick={() => window.location.reload()}
                        className="px-6 py-2 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 transition-colors"
                    >
                        Retry
                    </button>
                </div>
            </div>
        );
    }

    return (
        <BrowserRouter>
            <AppContent questions={questions} setQuestions={setQuestions} activeDataset={datasetInfo} />
        </BrowserRouter>
    );
}
