import { getAllCardStates, getAllSessions, getSettings } from './db.js';

function todayStr() {
    return new Date().toISOString().slice(0, 10);
}

/**
 * Get overall stats.
 */
export async function getOverallStats(questions, datasetId = 'default') {
    const cardStates = (await getAllCardStates()).filter(cs => cs.datasetId === datasetId);
    const sessions = await getAllSessions();
    const settings = await getSettings();

    const total = questions.length;
    let seen = 0, mastered = 0, review = 0, learning = 0, newCount = 0;
    let answeredCount = 0;
    const difficultyDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, unrated: 0 };

    for (const q of questions) {
        if (q.expected_answer && q.expected_answer.trim()) answeredCount++;
        const diff = Number(q.difficulty);
        if (diff >= 1 && diff <= 5) difficultyDistribution[diff]++;
        else difficultyDistribution['unrated']++;
    }

    for (const cs of cardStates) {
        switch (cs.status) {
            case 'mastered': mastered++; seen++; break;
            case 'review': review++; seen++; break;
            case 'learning': learning++; seen++; break;
            case 'new': newCount++; break;
        }
    }

    // Streak: consecutive days with at least 1 review
    const sortedSessions = sessions
        .filter(s => s.cardsReviewed > 0)
        .sort((a, b) => b.date.localeCompare(a.date));

    let streak = 0;
    const today = new Date();
    const checkDate = new Date(today);

    for (let i = 0; i < 365; i++) {
        const dateStr = checkDate.toISOString().slice(0, 10);
        const hasSession = sortedSessions.some(s => s.date === dateStr);
        if (hasSession) {
            streak++;
            checkDate.setDate(checkDate.getDate() - 1);
        } else if (i === 0) {
            // Today might not have a session yet
            checkDate.setDate(checkDate.getDate() - 1);
        } else {
            break;
        }
    }

    // Total reviews all time
    const totalReviews = sessions.reduce((sum, s) => sum + s.cardsReviewed, 0);

    // Exam countdown
    const examDate = new Date(settings.examDate || '2026-05-01');
    const daysUntilExam = Math.ceil((examDate - today) / (1000 * 60 * 60 * 24));

    return { total, seen, mastered, review, learning, new: newCount, streak, totalReviews, daysUntilExam, examDate: settings.examDate, answeredCount, difficultyDistribution };
}

/**
 * Per-category stats.
 */
export async function getCategoryStats(questions, datasetId = 'default') {
    const cardStates = (await getAllCardStates()).filter(cs => cs.datasetId === datasetId);
    const stateMap = new Map();
    for (const cs of cardStates) stateMap.set(cs.cardId, cs);

    const catMap = {};

    for (const q of questions) {
        if (!catMap[q.category]) {
            catMap[q.category] = { category: q.category, total: 0, mastered: 0, review: 0, learning: 0, new: 0, answered: 0, difficultyDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, unrated: 0 } };
        }
        const cat = catMap[q.category];
        cat.total++;
        if (q.expected_answer && q.expected_answer.trim()) cat.answered++;
        
        const diff = Number(q.difficulty);
        if (diff >= 1 && diff <= 5) cat.difficultyDistribution[diff]++;
        else cat.difficultyDistribution['unrated']++;

        const cs = stateMap.get(`${datasetId}-${q.id}`);
        if (cs) {
            cat[cs.status]++;
        } else {
            cat.new++;
        }
    }

    // Sort by % mastered ascending (weakest first)
    return Object.values(catMap).sort((a, b) => {
        const pa = a.total > 0 ? a.mastered / a.total : 0;
        const pb = b.total > 0 ? b.mastered / b.total : 0;
        return pa - pb;
    });
}

/**
 * Activity heatmap data — returns daily review counts for the last 365 days.
 */
export async function getActivityData() {
    const sessions = await getAllSessions();
    const sessionMap = new Map();
    for (const s of sessions) sessionMap.set(s.date, s.cardsReviewed);

    const data = [];
    const today = new Date();
    for (let i = 364; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        const dateStr = d.toISOString().slice(0, 10);
        data.push({
            date: dateStr,
            count: sessionMap.get(dateStr) || 0,
            day: d.getDay(),
            week: Math.floor(i / 7)
        });
    }
    return data;
}

/**
 * 7-day forecast of cards due.
 */
export async function getForecast(datasetId = 'default') {
    const cardStates = (await getAllCardStates()).filter(cs => cs.datasetId === datasetId);
    const forecast = [];
    const today = new Date();

    for (let i = 0; i < 7; i++) {
        const d = new Date(today);
        d.setDate(d.getDate() + i);
        const dateStr = d.toISOString().slice(0, 10);
        let count = 0;
        for (const cs of cardStates) {
            if (cs.dueDate && cs.dueDate <= dateStr && cs.status !== 'new') {
                count++;
            }
        }
        forecast.push({
            date: dateStr,
            label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en', { weekday: 'short' }),
            count
        });
    }
    return forecast;
}
