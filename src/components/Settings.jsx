import { useState, useEffect, useRef } from 'react';
import { getSettings, saveSettings, exportAllData, importAllData, resetAllProgress } from '../lib/db';

export default function Settings({ questions, onDarkModeChange }) {
    const [settings, setSettings] = useState(null);
    const [showReset, setShowReset] = useState(false);
    const [message, setMessage] = useState('');
    const fileInputRef = useRef(null);

    useEffect(() => {
        getSettings().then(setSettings);
    }, []);

    const updateSetting = async (key, value) => {
        const updated = { ...settings, [key]: value };
        setSettings(updated);
        await saveSettings(updated);
        if (key === 'darkMode') onDarkModeChange?.(value);
    };

    const handleExport = async () => {
        const data = await exportAllData();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `studysidekick-backup-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showMsg('Data exported successfully');
    };

    const handleImport = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const text = await file.text();
            const data = JSON.parse(text);
            await importAllData(data);
            showMsg('Data imported successfully. Refreshing...');
            setTimeout(() => window.location.reload(), 1500);
        } catch {
            showMsg('Failed to import — invalid file format');
        }
    };

    const handleReset = async () => {
        await resetAllProgress(questions);
        setShowReset(false);
        showMsg('All progress reset. Refreshing...');
        setTimeout(() => window.location.reload(), 1500);
    };

    const showMsg = (text) => {
        setMessage(text);
        setTimeout(() => setMessage(''), 4000);
    };

    if (!settings) {
        return (
            <div className="flex-1 flex items-center justify-center">
                <div className="animate-pulse text-slate-400">Loading settings...</div>
            </div>
        );
    }

    return (
        <div className="flex-1 overflow-y-auto px-4 pt-3 pb-24">
            <h1 className="text-xl font-bold text-slate-800 dark:text-white mb-5">Settings</h1>

            {/* Toast message */}
            {message && (
                <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-slate-800 dark:bg-white text-white dark:text-slate-800 px-4 py-2 rounded-xl shadow-lg text-sm font-medium">
                    {message}
                </div>
            )}

            {/* Study Settings */}
            <Section title="STUDY">
                <SliderSetting
                    label="New cards per day"
                    value={settings.newCardsPerDay}
                    min={5} max={50} step={5}
                    onChange={v => updateSetting('newCardsPerDay', v)}
                />
                <SliderSetting
                    label="Daily review limit"
                    value={settings.dailyLimit || 0}
                    min={0} max={500} step={25}
                    displayValue={settings.dailyLimit || 'Unlimited'}
                    onChange={v => updateSetting('dailyLimit', v)}
                />
                <SelectSetting
                    label="Card order"
                    value={settings.cardOrder}
                    options={[
                        { value: 'overdue', label: 'Most overdue first' },
                        { value: 'random', label: 'Random' },
                        { value: 'category', label: 'Category grouped' }
                    ]}
                    onChange={v => updateSetting('cardOrder', v)}
                />
                <SelectSetting
                    label="Difficulty Mode"
                    value={settings.difficultyMode || 'easy'}
                    options={[
                        { value: 'easy', label: 'Easy (Hints enabled)' },
                        { value: 'hard', label: 'Hard (Hints disabled)' }
                    ]}
                    onChange={v => updateSetting('difficultyMode', v)}
                />
                <ToggleSetting
                    label="Show hint automatically"
                    description="Reveal hint without tap (Easy mode only)"
                    value={settings.showHintAuto}
                    onChange={v => updateSetting('showHintAuto', v)}
                />
            </Section>

            {/* Appearance */}
            <Section title="APPEARANCE">
                <SelectSetting
                    label="Theme"
                    value={settings.darkMode}
                    options={[
                        { value: 'system', label: 'System default' },
                        { value: 'dark', label: 'Dark mode' },
                        { value: 'light', label: 'Light mode' }
                    ]}
                    onChange={v => updateSetting('darkMode', v)}
                />
            </Section>
            
            {/* AI Settings */}
            <Section title="AI FEATURES">
                <div className="py-2">
                    <label className="block text-xs font-bold text-slate-400 mb-2 uppercase tracking-tight">Gemini API Key</label>
                    <input
                        type="password"
                        value={settings.geminiApiKey || ''}
                        onChange={e => updateSetting('geminiApiKey', e.target.value)}
                        placeholder="Enter your API key..."
                        className="w-full bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg px-3 py-2 text-sm border-0 outline-none font-mono"
                    />
                    <p className="mt-2 text-[10px] text-slate-500 leading-relaxed">
                        Stored locally. Get a free key at <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="text-indigo-500 hover:underline">Google AI Studio</a>.
                    </p>
                </div>
            </Section>

            {/* Exam */}
            <Section title="EXAM DATE">
                <div className="flex items-center justify-between py-3">
                    <span className="text-sm text-slate-700 dark:text-slate-300">Exam date</span>
                    <input
                        type="date"
                        value={settings.examDate || '2026-05-01'}
                        onChange={e => updateSetting('examDate', e.target.value)}
                        className="bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg px-3 py-1.5 text-sm border-0 outline-none"
                    />
                </div>
            </Section>

            {/* Data */}
            <Section title="DATA">
                <button
                    onClick={handleExport}
                    className="w-full text-left py-3 flex items-center justify-between text-sm text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                >
                    <span>Export backup</span>
                    <span className="text-slate-400">^</span>
                </button>

                <div className="border-t border-slate-100 dark:border-slate-700" />

                <button
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full text-left py-3 flex items-center justify-between text-sm text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                >
                    <span>Import backup</span>
                    <span className="text-slate-400">^</span>
                </button>
                <input ref={fileInputRef} type="file" accept=".json" onChange={handleImport} className="hidden" />

                <div className="border-t border-slate-100 dark:border-slate-700" />

                <button
                    onClick={() => setShowReset(true)}
                    className="w-full text-left py-3 flex items-center justify-between text-sm text-red-500 hover:text-red-600 transition-colors"
                >
                    <span>Reset all progress</span>
                    <span>!</span>
                </button>
            </Section>

            {/* Keyboard Shortcuts */}
            <Section title="KEYBOARD SHORTCUTS">
                <div className="space-y-2 py-2">
                    {[
                        ['→ or k', 'Know it (right swipe)'],
                        ['← or j', "Don't know (left swipe)"],
                        ['Space', 'Flip card (reveal hint)'],
                        ['u', 'Undo last action'],
                        ['d', 'Go to dashboard'],
                        ['s', 'Go to study'],
                    ].map(([key, desc]) => (
                        <div key={key} className="flex items-center justify-between">
                            <kbd className="px-2 py-0.5 bg-slate-100 dark:bg-slate-700 rounded text-xs font-mono text-slate-600 dark:text-slate-300">{key}</kbd>
                            <span className="text-xs text-slate-500 dark:text-slate-400">{desc}</span>
                        </div>
                    ))}
                </div>
            </Section>

            {/* Reset confirmation dialog */}
            {showReset && (
                <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setShowReset(false)}>
                    <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 max-w-sm w-full shadow-2xl" onClick={e => e.stopPropagation()}>
                        <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-2">Reset all progress?</h3>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
                            This will reset cards to "new" and clear your review history. This cannot be undone.
                        </p>
                        <div className="flex gap-3">
                            <button
                                onClick={() => setShowReset(false)}
                                className="flex-1 py-2.5 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-medium"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleReset}
                                className="flex-1 py-2.5 bg-red-600 text-white rounded-xl font-medium hover:bg-red-700 transition-colors"
                            >
                                Reset
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Footer */}
            <div className="text-center mt-8 mb-4">
                <p className="text-xs text-slate-400 dark:text-slate-500">StudySidekick v1.0</p>
                <p className="text-xs text-slate-400 dark:text-slate-500">Mastery through spaced repetition</p>
            </div>
        </div>
    );
}

function Section({ title, children }) {
    return (
        <div className="mb-5">
            <h3 className="text-xs font-semibold text-slate-400 dark:text-slate-500 mb-2 tracking-wide">{title}</h3>
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 px-4">
                {children}
            </div>
        </div>
    );
}

function SliderSetting({ label, value, min, max, step, displayValue, onChange }) {
    return (
        <div className="py-3 border-b border-slate-100 dark:border-slate-700 last:border-0">
            <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-slate-700 dark:text-slate-300">{label}</span>
                <span className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">
                    {displayValue !== undefined ? displayValue : value}
                </span>
            </div>
            <input
                type="range"
                min={min} max={max} step={step}
                value={value}
                onChange={e => onChange(Number(e.target.value))}
                className="w-full accent-indigo-600"
            />
        </div>
    );
}

function SelectSetting({ label, value, options, onChange }) {
    return (
        <div className="flex items-center justify-between py-3 border-b border-slate-100 dark:border-slate-700 last:border-0">
            <span className="text-sm text-slate-700 dark:text-slate-300">{label}</span>
            <select
                value={value}
                onChange={e => onChange(e.target.value)}
                className="bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg px-3 py-1.5 text-sm border-0 outline-none"
            >
                {options.map(o => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                ))}
            </select>
        </div>
    );
}

function ToggleSetting({ label, description, value, onChange }) {
    return (
        <div className="flex items-center justify-between py-3 border-b border-slate-100 dark:border-slate-700 last:border-0">
            <div>
                <span className="text-sm text-slate-700 dark:text-slate-300">{label}</span>
                {description && <p className="text-xs text-slate-400 mt-0.5">{description}</p>}
            </div>
            <button
                onClick={() => onChange(!value)}
                className={`w-11 h-6 rounded-full relative transition-colors ${value ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600'}`}
            >
                <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow-sm transition-transform ${value ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
            </button>
        </div>
    );
}
