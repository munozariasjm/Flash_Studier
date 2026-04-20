import { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { getAllDatasets, saveSettings, getSettings, deleteDataset } from '../lib/db';
import { importDataset } from '../lib/importer';

export default function DatasetManager({ onDatasetChange }) {
    const [datasets, setDatasets] = useState([]);
    const [activeId, setActiveId] = useState('');
    const [isImporting, setIsImporting] = useState(false);
    const [message, setMessage] = useState('');
    const [isCreating, setIsCreating] = useState(false);
    const [newName, setNewName] = useState('');
    const fileInputRef = useRef(null);

    const location = useLocation();
 
    useEffect(() => {
        loadData();
        const params = new URLSearchParams(location.search);
        if (params.get('create') === 'true') {
            setIsCreating(true);
        }
    }, [location.search]);

    const loadData = async () => {
        const [all, settings] = await Promise.all([getAllDatasets(), getSettings()]);
        setDatasets(all);
        setActiveId(settings.activeDatasetId || 'default');
    };

    const handleSwitch = async (id) => {
        const settings = await getSettings();
        const updated = { ...settings, activeDatasetId: id };
        await saveSettings(updated);
        setActiveId(id);
        onDatasetChange?.();
        showMsg("Switched subject successfully");
    };

    const handleImport = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsImporting(true);
        try {
            const newId = await importDataset(file);
            await handleSwitch(newId);
            await loadData();
            showMsg("Subject imported successfully");
        } catch (err) {
            console.error(err);
            showMsg("Failed to import: " + err.message);
        } finally {
            setIsImporting(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleDelete = async (id, e) => {
        e.stopPropagation();
        if (id === 'default') {
            showMsg("Cannot delete the default subject");
            return;
        }
        if (!confirm("Are you sure? This will delete all progress for this subject.")) return;

        await deleteDataset(id);
        if (activeId === id) {
            await handleSwitch('default');
        }
        await loadData();
        showMsg("Subject deleted");
    };

    const handleCreate = async () => {
        if (!newName.trim()) return;
        setIsImporting(true);
        try {
            const id = Date.now().toString();
            const dataset = {
                id,
                name: newName.trim(),
                questions: [],
                categories: [],
                categoryColors: null
            };
            const { putDataset } = await import('../lib/db');
            await putDataset(dataset);
            await handleSwitch(id);
            await loadData();
            setIsCreating(false);
            setNewName('');
            showMsg("Subject created successfully");
        } catch (err) {
            console.error(err);
            showMsg("Failed to create: " + err.message);
        } finally {
            setIsImporting(false);
        }
    };

    const showMsg = (text) => {
        setMessage(text);
        setTimeout(() => setMessage(''), 3000);
    };

    return (
        <div className="flex-1 overflow-y-auto px-4 pt-3 pb-24">
            <div className="max-w-2xl mx-auto">
                <header className="mb-8">
                    <h1 className="text-2xl font-bold text-slate-800 dark:text-white mb-2">My Subjects</h1>
                    <p className="text-slate-500 dark:text-slate-400 text-sm">
                        Manage your study materials. Switch between subjects or add new ones.
                    </p>
                </header>

                {message && (
                    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-slate-800 dark:bg-white text-white dark:text-slate-800 px-4 py-2 rounded-xl shadow-lg text-sm font-medium animate-in fade-in slide-in-from-top-4">
                        {message}
                    </div>
                )}

                {/* Dataset list */}
                <div className="space-y-4 mb-8">
                    {datasets.map(ds => (
                        <div 
                            key={ds.id}
                            onClick={() => handleSwitch(ds.id)}
                            className={`group relative flex items-center justify-between p-5 rounded-2xl border cursor-pointer transition-all active:scale-[0.98]
                                ${activeId === ds.id 
                                    ? 'bg-white dark:bg-slate-800 border-indigo-500 dark:border-indigo-500 shadow-lg shadow-indigo-500/10' 
                                    : 'bg-white/50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 hover:bg-white dark:hover:bg-slate-800'}`}
                        >
                            <div className="flex items-center gap-4">
                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl
                                    ${activeId === ds.id ? 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>
                                    S
                                </div>
                                <div>
                                    <h3 className={`font-bold ${activeId === ds.id ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'}`}>
                                        {ds.name}
                                    </h3>
                                    <p className="text-xs text-slate-400">
                                        {ds.questions?.length || 0} cards · {ds.categories?.length || 0} categories
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-3">
                                {activeId === ds.id && (
                                    <span className="bg-indigo-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                                        Active
                                    </span>
                                )}
                                {ds.id !== 'default' && (
                                    <button 
                                        onClick={(e) => handleDelete(ds.id, e)}
                                        className="opacity-0 group-hover:opacity-100 p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all"
                                        title="Delete subject"
                                    >
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                        </svg>
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>

                {/* Import/Add Section */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <button
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isImporting}
                        className="flex flex-col items-center justify-center p-8 rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-600 hover:bg-indigo-50/30 dark:hover:bg-indigo-900/10 transition-all group"
                    >
                        <div className="w-12 h-12 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                            {isImporting ? (
                                <svg className="animate-spin h-6 w-6" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                </svg>
                            ) : '^'}
                        </div>
                        <span className="font-bold text-slate-800 dark:text-white">Import Data</span>
                        <span className="text-xs text-slate-400 mt-1">Upload JSON or CSV file</span>
                        <input 
                            ref={fileInputRef}
                            type="file" 
                            accept=".json,.csv"
                            onChange={handleImport}
                            className="hidden"
                        />
                    </button>

                    {isCreating ? (
                        <div className="flex flex-col p-8 rounded-3xl border-2 border-indigo-400 bg-indigo-50/10 dark:bg-indigo-900/5 animate-in zoom-in duration-200">
                            <span className="font-bold text-slate-800 dark:text-white mb-4 text-center">New Subject Name</span>
                            <input
                                autoFocus
                                type="text"
                                value={newName}
                                onChange={(e) => setNewName(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleCreate();
                                    if (e.key === 'Escape') setIsCreating(false);
                                }}
                                placeholder="e.g. Biology 101"
                                className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 mb-4 focus:ring-2 focus:ring-indigo-500 outline-none"
                            />
                            <div className="flex gap-2">
                                <button
                                    onClick={() => setIsCreating(false)}
                                    className="flex-1 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-bold hover:bg-slate-200"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleCreate}
                                    className="flex-1 py-2 rounded-xl bg-indigo-600 text-white font-bold hover:bg-indigo-700"
                                >
                                    Create
                                </button>
                            </div>
                        </div>
                    ) : (
                        <button
                            onClick={() => setIsCreating(true)}
                            className="flex flex-col items-center justify-center p-8 rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-600 hover:bg-emerald-50/30 dark:hover:bg-emerald-900/10 transition-all group"
                        >
                            <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                </svg>
                            </div>
                            <span className="font-bold text-slate-800 dark:text-white">Create New</span>
                            <span className="text-xs text-slate-400 mt-1">Start from a blank slate</span>
                        </button>
                    )}
                </div>

                {/* Format Guidance */}
                <div className="mt-12 bg-slate-100 dark:bg-slate-900/80 rounded-2xl p-6">
                    <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-3 uppercase tracking-wider">Accepted Formats</h4>
                    <ul className="space-y-4">
                        <li className="flex gap-4">
                            <span className="shrink-0 w-8 h-8 bg-white dark:bg-slate-800 rounded-lg flex items-center justify-center text-sm shadow-sm">CSV</span>
                            <div>
                                <p className="text-sm font-bold text-slate-700 dark:text-slate-200">CSV Spreadsheet</p>
                                <p className="text-xs text-slate-500 dark:text-slate-400">Columns: <code className="bg-slate-200 dark:bg-slate-800 px-1 rounded">question</code>, <code className="bg-slate-200 dark:bg-slate-800 px-1 rounded">answer</code>, <code className="bg-slate-200 dark:bg-slate-800 px-1 rounded">hint</code>, <code className="bg-slate-200 dark:bg-slate-800 px-1 rounded">category</code></p>
                            </div>
                        </li>
                        <li className="flex gap-4">
                            <span className="shrink-0 w-8 h-8 bg-white dark:bg-slate-800 rounded-lg flex items-center justify-center text-sm shadow-sm">{}</span>
                            <div>
                                <p className="text-sm font-bold text-slate-700 dark:text-slate-200">JSON Bundle</p>
                                <p className="text-xs text-slate-500 dark:text-slate-400">A unified JSON array containing your questions and metadata objects.</p>
                            </div>
                        </li>
                    </ul>
                </div>
            </div>
        </div>
    );
}
