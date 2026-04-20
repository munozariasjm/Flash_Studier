/**
 * SM-2 Spaced Repetition Algorithm
 * Based on the SuperMemo 2 algorithm used by Anki.
 */

function todayStr() {
    return new Date().toISOString().slice(0, 10);
}

function addDays(dateStr, days) {
    const d = dateStr ? new Date(dateStr) : new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
}

/**
 * Process a "Know it" (right swipe) answer.
 * Returns a new card state object (does not mutate input).
 */
export function processKnow(cardState) {
    const today = todayStr();
    let { ease, interval, repetitions } = cardState;

    if (repetitions === 0) {
        interval = 1;
    } else if (repetitions === 1) {
        interval = 3;
    } else {
        interval = Math.round(interval * ease);
    }

    repetitions += 1;
    ease = Math.max(1.3, ease + 0.1);

    const dueDate = addDays(today, interval);
    const status = interval >= 21 ? 'mastered' : 'review';

    return {
        ...cardState,
        ease,
        interval,
        repetitions,
        dueDate,
        status,
        lastReviewed: today,
        history: [...cardState.history, { date: today, result: 'know' }]
    };
}

/**
 * Process a "Don't know" (left swipe) answer.
 * Returns a new card state object (does not mutate input).
 */
export function processDontKnow(cardState) {
    const today = todayStr();

    return {
        ...cardState,
        ease: Math.max(1.3, cardState.ease - 0.2),
        interval: 0,
        repetitions: 0,
        dueDate: today,
        status: 'learning',
        lastReviewed: today,
        history: [...cardState.history, { date: today, result: 'dontKnow' }]
    };
}

/**
 * Check if a card is due for review.
 */
export function isDue(cardState) {
    if (!cardState.dueDate) return false; // new card, never scheduled
    return cardState.dueDate <= todayStr();
}

/**
 * Calculate how overdue a card is (in days). Higher = more urgent.
 */
export function overdueDays(cardState) {
    if (!cardState.dueDate) return 0;
    const today = new Date(todayStr());
    const due = new Date(cardState.dueDate);
    const diff = (today - due) / (1000 * 60 * 60 * 24);
    return Math.max(0, diff);
}
