import { openDB } from 'idb';

const DB_NAME = 'studysidekick-db';
const DB_VERSION = 2;

let dbPromise;

export function getDB() {
    if (!dbPromise) {
        dbPromise = openDB(DB_NAME, DB_VERSION, {
            upgrade(db, oldVersion, newVersion) {
                if (!db.objectStoreNames.contains('cardStates')) {
                    const store = db.createObjectStore('cardStates', { keyPath: 'cardId' });
                    store.createIndex('datasetId', 'datasetId', { unique: false });
                } else {
                    // Ensure index exists if store already exists from previous version
                    const store = db.transaction.objectStore('cardStates');
                    if (!store.indexNames.contains('datasetId')) {
                        store.createIndex('datasetId', 'datasetId', { unique: false });
                    }
                }

                if (!db.objectStoreNames.contains('settings')) {
                    db.createObjectStore('settings', { keyPath: 'key' });
                }

                if (!db.objectStoreNames.contains('sessions')) {
                    db.createObjectStore('sessions', { keyPath: 'date' });
                }

                if (!db.objectStoreNames.contains('datasets')) {
                    db.createObjectStore('datasets', { keyPath: 'id' });
                }
            }
        });
    }
    return dbPromise;
}

// ── Card States ──

export async function getAllCardStates() {
    const db = await getDB();
    return db.getAll('cardStates');
}

export async function getCardState(cardId) {
    const db = await getDB();
    return db.get('cardStates', cardId);
}

export async function putCardState(state) {
    const db = await getDB();
    return db.put('cardStates', state);
}

export async function putAllCardStates(states) {
    const db = await getDB();
    const tx = db.transaction('cardStates', 'readwrite');
    for (const s of states) {
        tx.store.put(s);
    }
    await tx.done;
}

export async function clearCardStates() {
    const db = await getDB();
    return db.clear('cardStates');
}

export function makeDefaultCardState(cardId, datasetId) {
    return {
        cardId: `${datasetId}-${cardId}`,
        datasetId,
        innerId: cardId,
        ease: 2.5,
        interval: 0,
        repetitions: 0,
        dueDate: null, // null = new card, never scheduled
        status: 'new',
        lastReviewed: null,
        history: []
    };
}

// ── Settings ──

const DEFAULT_SETTINGS = {
    newCardsPerDay: 20,
    dailyLimit: 0, // 0 = unlimited
    cardOrder: 'overdue', // 'overdue' | 'random' | 'category'
    showHintAuto: false,
    darkMode: 'system', // 'system' | 'dark' | 'light'
    examDate: '2026-04-27',
    activeDatasetId: 'default',
    geminiApiKey: ''
};

export async function getSettings() {
    const db = await getDB();
    const row = await db.get('settings', 'app');
    return row ? row.value : { ...DEFAULT_SETTINGS };
}

export async function saveSettings(settings) {
    const db = await getDB();
    return db.put('settings', { key: 'app', value: settings });
}

// ── Sessions ──

export async function getAllSessions() {
    const db = await getDB();
    return db.getAll('sessions');
}

export async function getSession(date) {
    const db = await getDB();
    return db.get('sessions', date);
}

export async function putSession(session) {
    const db = await getDB();
    return db.put('sessions', session);
}

export async function clearSessions() {
    const db = await getDB();
    return db.clear('sessions');
}

// ── Datasets ──

export async function getAllDatasets() {
    const db = await getDB();
    return db.getAll('datasets');
}

export async function getDataset(id) {
    const db = await getDB();
    return db.get('datasets', id);
}

export async function putDataset(dataset) {
    const db = await getDB();
    return db.put('datasets', dataset);
}

export async function deleteDataset(id) {
    const db = await getDB();
    const tx = db.transaction(['datasets', 'cardStates', 'sessions'], 'readwrite');
    
    // Delete the dataset
    await tx.objectStore('datasets').delete(id);
    
    // Delete all associated card states
    const index = tx.objectStore('cardStates').index('datasetId');
    let cursor = await index.openCursor(id);
    while (cursor) {
        await cursor.delete();
        cursor = await cursor.continue();
    }
    
    // Note: session history is currently global/date-based, might want to refine this
    
    await tx.done;
}

// ── Init ──

export async function initializeCardStates(questions, datasetId = 'default') {
    const db = await getDB();
    const tx = db.transaction('cardStates', 'readwrite');
    const index = tx.store.index('datasetId');
    const count = await index.count(datasetId);
    
    if (count === 0) {
        for (const q of questions) {
            tx.store.put(makeDefaultCardState(q.id, datasetId));
        }
        await tx.done;
    }
}

export async function seedDefaultDataset(questions, metadata, answers) {
    const db = await getDB();
    const existing = await db.get('datasets', 'default');
    if (!existing) {
        const metaMap = new Map(metadata.map(m => [m.id, m]));
        const answerMap = new Map(answers.map(a => [a.id, a]));

        // Categories from metadata
        const categories = [...new Set(metadata.map(m => m.category))].filter(Boolean);
        
        const merged = questions.map(q => ({
            ...q,
            category: metaMap.get(q.id)?.category || '',
            hint: metaMap.get(q.id)?.hint || '',
            difficulty: metaMap.get(q.id)?.difficulty || 1,
            favorite: metaMap.get(q.id)?.favorite || false,
            expected_answer: answerMap.get(q.id)?.expected_answer || ''
        }));

        await db.put('datasets', {
            id: 'default',
            name: 'Default Dataset',
            questions: merged,
            categories,
            categoryColors: null // Will use defaults or derive
        });
        
        await initializeCardStates(merged, 'default');
    }
}

// ── Export / Import ──

export async function exportAllData() {
    const [cardStates, settings, sessions] = await Promise.all([
        getAllCardStates(),
        getSettings(),
        getAllSessions()
    ]);
    return { cardStates, settings, sessions, exportDate: new Date().toISOString() };
}

export async function importAllData(data) {
    const db = await getDB();

    if (data.cardStates) {
        const tx = db.transaction('cardStates', 'readwrite');
        await tx.store.clear();
        for (const s of data.cardStates) tx.store.put(s);
        await tx.done;
    }

    if (data.settings) {
        await db.put('settings', { key: 'app', value: data.settings });
    }

    if (data.sessions) {
        const tx = db.transaction('sessions', 'readwrite');
        await tx.store.clear();
        for (const s of data.sessions) tx.store.put(s);
        await tx.done;
    }
}

export async function resetAllProgress(questions) {
    const db = await getDB();
    const tx1 = db.transaction('cardStates', 'readwrite');
    await tx1.store.clear();
    for (const q of questions) {
        tx1.store.put(makeDefaultCardState(q.id));
    }
    await tx1.done;
    await db.clear('sessions');
}
