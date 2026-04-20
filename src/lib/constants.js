export const DEFAULT_CATEGORIES = [
    'General',
    'Science',
    'Math',
    'History',
    'Languages',
    'Arts',
    'Social Studies',
    'Medicine',
    'Law',
    'Engineering'
];

export const DEFAULT_CATEGORY_COLORS = {
    'General': '#6366f1',
    'Science': '#06b6d4',
    'Math': '#8b5cf6',
    'History': '#f59e0b',
    'Languages': '#10b981',
    'Arts': '#ec4899',
    'Social Studies': '#f97316',
    'Medicine': '#e11d48',
    'Law': '#3b82f6',
    'Engineering': '#64748b'
};

export function getCategories(dataset) {
    if (dataset?.categories?.length) return dataset.categories;
    return DEFAULT_CATEGORIES;
}

export function getCategoryColor(category, dataset) {
    if (dataset?.categoryColors?.[category]) return dataset.categoryColors[category];
    return DEFAULT_CATEGORY_COLORS[category] || '#6366f1';
}

export const STUDY_MODES = [
    { id: 'due', label: 'Due Today', icon: 'M' },
    { id: 'category', label: 'Category Drill', icon: 'D' },
    { id: 'hardest', label: 'Hardest Cards', icon: 'H' },
    { id: 'new', label: 'New Cards Only', icon: 'N' },
    { id: 'favorites', label: 'Favorites Drill', icon: 'F' },
    { id: 'hard-mode', label: 'Hard Mode (Diff ≥ 4)', icon: 'H+' },
    { id: 'random', label: 'Random Quiz', icon: 'R' }
];
