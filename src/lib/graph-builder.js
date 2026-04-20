import { getAllCardStates } from './db';
import { getCategoryColor } from './constants';

// A lightweight dictionary of physics keywords to link questions across categories
const PHYSICS_KEYWORDS = [
    'cross section', 'neutrino mass', 'oscillation', 'fermion', 'boson',
    'symmetry', 'cp violation', 'Standard Model', 'higgs', 'dark matter',
    'WIMP', 'axion', 'detector', 'cherenkov', 'scintillation', 'calorimeter',
    'accelerator', 'collider', 'luminosity', 'parton', 'pdf', 'qcd',
    'gluon', 'quark', 'lepton', 'helicity', 'chirality', 'gauge',
    'renormalization', 'feynman', 'scattering', 'decay', 'lifetime',
    'branching ratio', 'resonance', 'hadron', 'meson', 'baryon', 'isospin',
    'parity', 'magic number', 'shell model', 'liquid drop', 'nuclear force',
    'beta decay', 'weak interaction', 'electroweak', 'Z boson', 'W boson',
    'solar neutrino', 'atmospheric neutrino', 'reactor neutrino',
    'supernova', 'cosmic ray', 'inflation', 'cmb'
];

/**
 * Normalizes text for keyword matching
 */
function normalizeText(text) {
    return (text || '').toLowerCase().replace(/[^a-z0-9\s]/g, '');
}

/**
 * Extracts recognized keywords from a question and hint
 */
function extractKeywords(question, hint) {
    const combinedText = normalizeText(question + ' ' + hint);
    const found = new Set();

    for (const keyword of PHYSICS_KEYWORDS) {
        if (combinedText.includes(keyword.toLowerCase())) {
            found.add(keyword);
        }
    }
    return Array.from(found);
}

/**
 * Determines node color based on SM-2 mastery
 */
function getMasteryColor(cardState) {
    if (!cardState) return '#94a3b8'; // slate-400 for new/unseen

    const { ease, interval } = cardState;

    if (interval >= 21) return '#22c55e'; // green-500 for mastered
    if (interval >= 7 || ease >= 2.5) return '#eab308'; // yellow-500 for review (doing well)
    if (interval > 0) return '#f97316'; // orange-500 for learning
    return '#ef4444'; // red-500 for struggling/relearn
}

/**
 * Builds the nodes and links for react-force-graph-2d
 */
export async function buildGraphData(questions, showSemanticLinks = true, activeDataset = null) {
    const nodes = [];
    const links = [];
    const datasetId = activeDataset?.id || 'default';

    // 1. Central Node
    nodes.push({
        id: 'subject_root',
        name: activeDataset?.name || 'StudyBuddy',
        group: 'root',
        val: 30, // Node size
        color: '#6366f1' // indigo-500
    });

    // Get current user progress
    const cardStates = (await getAllCardStates()).filter(cs => cs.datasetId === datasetId);
    const stateMap = new Map(cardStates.map(c => [c.cardId, c]));

    // Track categories to avoid duplicates
    const categories = new Set();

    // Track questions by keyword for semantic linking
    const keywordMap = new Map(); // keyword -> array of question IDs

    // 2. Process all questions
    questions.forEach(q => {
        // Add category node if we haven't seen it
        if (!categories.has(q.category)) {
            categories.add(q.category);
            nodes.push({
                id: `cat_${q.category}`,
                name: q.category,
                group: 'category',
                val: 15,
                color: getCategoryColor(q.category, activeDataset)
            });

            // Link Root -> Category
            links.push({
                source: 'subject_root',
                target: `cat_${q.category}`,
                type: 'hierarchical',
                value: 2 // Link thickness/strength
            });
        }

        // Add Question node
        const state = stateMap.get(`${datasetId}-${q.id}`);
        const keywords = extractKeywords(q.question, q.hint);

        nodes.push({
            id: q.id,
            name: `Q${q.id}: ${q.question.substring(0, 50)}${q.question.length > 50 ? '...' : ''}`,
            fullQuestion: q.question,
            category: q.category,
            group: 'question',
            val: 5,
            color: getMasteryColor(state),
            state: state || null,
            keywords
        });

        // Link Category -> Question
        links.push({
            source: `cat_${q.category}`,
            target: q.id,
            type: 'hierarchical',
            value: 1
        });

        // Map keywords for semantic linking
        keywords.forEach(kw => {
            if (!keywordMap.has(kw)) {
                keywordMap.set(kw, []);
            }
            keywordMap.get(kw).push(q.id);
        });
    });

    // 3. Generate Semantic Links
    if (showSemanticLinks) {
        for (const [keyword, questionIds] of keywordMap.entries()) {
            // Connect all questions that share this keyword
            // To avoid explosion of edges, we only connect consecutive items in the list (creating a path rather than a complete mesh)
            // or we can connect them to a central "keyword" abstract node.
            // For a visual mesh without abstract nodes, we connect i to i+1
            for (let i = 0; i < questionIds.length - 1; i++) {
                links.push({
                    source: questionIds[i],
                    target: questionIds[i + 1],
                    type: 'semantic',
                    keyword: keyword,
                    value: 0.5 // Thinner edge
                });
            }
        }
    }

    return { nodes, links };
}
