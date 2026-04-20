import { putDataset, initializeCardStates } from './db';

const PRESET_COLORS = [
    '#8b5cf6', '#06b6d4', '#6366f1', '#ef4444', '#f59e0b', 
    '#22c55e', '#a855f7', '#3b82f6', '#f97316', '#14b8a6', 
    '#ec4899', '#84cc16', '#e11d48', '#0ea5e9', '#f43f5e'
];

export async function importDataset(file, nameOverride) {
    const text = await file.text();
    let data;

    if (file.name.endsWith('.csv')) {
        data = parseCSV(text);
    } else {
        data = JSON.parse(text);
    }

    // Validate and merge
    const questions = data.questions || (Array.isArray(data) ? data : []);
    if (!questions.length) throw new Error("No questions found in file");

    // Clean up questions
    const processedQuestions = questions.map((q, i) => ({
        id: q.id || i + 1,
        question: q.question || '',
        hint: q.hint || '',
        expected_answer: q.expected_answer || '',
        category: q.category || 'General',
        tags: Array.isArray(q.tags) ? q.tags : (q.tags ? String(q.tags).split(',').map(t => t.trim()).filter(Boolean) : []),
        difficulty: q.difficulty || 1,
        favorite: !!q.favorite
    }));

    // Derive categories and colors
    const uniqueCategories = [...new Set(processedQuestions.map(q => q.category))].filter(Boolean);
    const categoryColors = {};
    uniqueCategories.forEach((cat, i) => {
        categoryColors[cat] = PRESET_COLORS[i % PRESET_COLORS.length];
    });

    const datasetId = crypto.randomUUID();
    const dataset = {
        id: datasetId,
        name: nameOverride || file.name.replace(/\.[^/.]+$/, ""),
        questions: processedQuestions,
        categories: uniqueCategories,
        categoryColors,
        createdAt: new Date().toISOString()
    };

    await putDataset(dataset);
    await initializeCardStates(processedQuestions, datasetId);
    
    return datasetId;
}

function parseCSV(text) {
    const lines = text.split(/\r?\n/).filter(line => line.trim());
    if (lines.length < 2) throw new Error("CSV is empty or missing headers");

    const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
    const questions = [];

    for (let i = 1; i < lines.length; i++) {
        const values = parseCSVLine(lines[i]);
        const q = {};
        headers.forEach((h, index) => {
            if (h === 'question') q.question = values[index];
            if (h === 'hint') q.hint = values[index];
            if (h === 'answer' || h === 'expected_answer') q.expected_answer = values[index];
            if (h === 'category') q.category = values[index];
            if (h === 'tags' || h === 'topics') q.tags = values[index];
            if (h === 'difficulty') q.difficulty = parseInt(values[index]) || 1;
        });
        if (q.question) questions.push(q);
    }

    return { questions };
}

// Simple CSV line parser that handles quoted strings
function parseCSVLine(line) {
    const result = [];
    let cur = "";
    let inQuote = false;
    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
            inQuote = !inQuote;
        } else if (char === ',' && !inQuote) {
            result.push(cur.trim());
            cur = "";
        } else {
            cur += char;
        }
    }
    result.push(cur.trim());
    return result;
}
