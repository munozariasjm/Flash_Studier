import { getAllCardStates, putCardState, getSettings, getSession, putSession } from './db.js';
import { processKnow, processDontKnow, isDue, overdueDays } from './sr-algorithm.js';

function todayStr() {
    return new Date().toISOString().slice(0, 10);
}

/**
 * Build the session queue of cards to review.
 * @param {Array} questions - all question objects from JSON
 * @param {Array} cardStates - all card state objects from DB
 * @param {Object} settings - app settings
 * @param {string} mode - 'due' | 'category' | 'hardest' | 'new' | 'random'
 * @param {string[]} categoryFilters - selected categories (empty = all)
 * @param {string} datasetId - current dataset ID
 * @returns {Array} ordered list of question objects to review
 */
export function buildSessionQueue(questions, cardStates, settings, mode = 'due', categoryFilters = [], datasetId = 'default') {
    const stateMap = new Map();
    for (const cs of cardStates) stateMap.set(cs.cardId, cs);

    // Filter by category if any selected
    let filtered = questions;
    if (categoryFilters.length > 0) {
        filtered = questions.filter(q => categoryFilters.includes(q.category));
    }

    switch (mode) {
        case 'due':
            return buildDueQueue(filtered, stateMap, settings, datasetId);
        case 'category':
            return buildCategoryDrill(filtered, stateMap, datasetId);
        case 'hardest':
            return buildHardestQueue(filtered, stateMap, datasetId);
        case 'new':
            return buildNewQueue(filtered, stateMap, datasetId);
        case 'favorites':
            return buildFavoritesQueue(filtered);
        case 'hard-mode':
            return buildHardModeQueue(filtered);
        case 'random':
            return buildRandomQuiz(filtered);
        default:
            return buildDueQueue(filtered, stateMap, settings, datasetId);
    }
}

function buildDueQueue(questions, stateMap, settings, datasetId) {
    const dueCards = [];
    const newCards = [];

    for (const q of questions) {
        const fullId = `${datasetId}-${q.id}`;
        const cs = stateMap.get(fullId);
        if (!cs) continue;

        if (cs.status === 'new') {
            newCards.push(q);
        } else if (isDue(cs)) {
            dueCards.push(q);
        }
    }

    // Sort due cards by most overdue first
    dueCards.sort((a, b) => {
        const fullA = `${datasetId}-${a.id}`;
        const fullB = `${datasetId}-${b.id}`;
        const oa = overdueDays(stateMap.get(fullA));
        const ob = overdueDays(stateMap.get(fullB));
        return ob - oa;
    });

    // Count how many new cards were already seen today
    const today = todayStr();
    let newSeenToday = 0;
    for (const cs of stateMap.values()) {
        if (cs.lastReviewed === today && cs.history.length === 1) {
            newSeenToday++;
        }
    }

    const newLimit = Math.max(0, (settings.newCardsPerDay || 20) - newSeenToday);

    // Shuffle new cards then take up to limit
    const shuffledNew = newCards.sort(() => Math.random() - 0.5).slice(0, newLimit);

    // Interleave: put due cards first, then sprinkle new cards
    const queue = [...dueCards];
    const step = Math.max(1, Math.floor(dueCards.length / (shuffledNew.length + 1)));
    for (let i = 0; i < shuffledNew.length; i++) {
        const insertAt = Math.min(queue.length, (i + 1) * step);
        queue.splice(insertAt, 0, shuffledNew[i]);
    }

    // Apply daily review limit
    const limit = settings.dailyLimit || 0;
    if (limit > 0) return queue.slice(0, limit);
    return queue;
}

function buildCategoryDrill(questions, stateMap, datasetId) {
    // All cards in selected categories, sorted by weakness
    return [...questions].sort((a, b) => {
        const sa = stateMap.get(`${datasetId}-${a.id}`);
        const sb = stateMap.get(`${datasetId}-${b.id}`);
        const ea = sa ? sa.ease : 2.5;
        const eb = sb ? sb.ease : 2.5;
        return ea - eb; // weakest first
    });
}

function buildHardestQueue(questions, stateMap, datasetId) {
    return questions.filter(q => {
        const cs = stateMap.get(`${datasetId}-${q.id}`);
        return cs && (cs.ease < 2.0 || cs.status === 'learning');
    }).sort((a, b) => {
        const ea = stateMap.get(`${datasetId}-${a.id}`).ease;
        const eb = stateMap.get(`${datasetId}-${b.id}`).ease;
        return ea - eb;
    });
}

function buildNewQueue(questions, stateMap, datasetId) {
    return questions.filter(q => {
        const cs = stateMap.get(`${datasetId}-${q.id}`);
        return cs && cs.status === 'new';
    });
}

function buildRandomQuiz(questions) {
    return [...questions].sort(() => Math.random() - 0.5).slice(0, 20);
}

function buildFavoritesQueue(questions) {
    return questions.filter(q => q.favorite).sort(() => Math.random() - 0.5);
}

function buildHardModeQueue(questions) {
    return questions.filter(q => q.difficulty >= 4).sort((a, b) => (b.difficulty || 4) - (a.difficulty || 4));
}

/**
 * Record a review result and update the card state in DB.
 * @returns {Object} new card state
 */
export async function recordReview(cardId, result) {
    const { default: idb } = await import('./db.js');
    const { getCardState: getCS } = await import('./db.js');

    const cs = await getCS(cardId);
    if (!cs) return null;

    const newState = result === 'know' ? processKnow(cs) : processDontKnow(cs);
    await putCardState(newState);

    // Update session stats
    const today = todayStr();
    let session = await getSession(today);
    if (!session) {
        session = {
            date: today,
            cardsReviewed: 0,
            correctCount: 0,
            wrongCount: 0,
            newCardsSeen: 0
        };
    }
    session.cardsReviewed++;
    if (result === 'know') session.correctCount++;
    else session.wrongCount++;
    if (cs.status === 'new') session.newCardsSeen++;
    await putSession(session);

    return newState;
}

/**
 * Get count of cards due per category.
 */
export function getDueCounts(questions, cardStates, categories, datasetId = 'default') {
    const stateMap = new Map();
    for (const cs of cardStates) stateMap.set(cs.cardId, cs);

    const counts = { All: 0 };
    for (const cat of categories) counts[cat] = 0;

    for (const q of questions) {
        const fullId = `${datasetId}-${q.id}`;
        const cs = stateMap.get(fullId);
        if (!cs) continue;
        if (cs.status === 'new' || isDue(cs)) {
            counts.All++;
            counts[q.category] = (counts[q.category] || 0) + 1;
        }
    }
    return counts;
}
