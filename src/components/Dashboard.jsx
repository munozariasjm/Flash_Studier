import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Cell, Tooltip } from 'recharts';
import { getOverallStats, getCategoryStats, getActivityData, getForecast } from '../lib/stats';
import { getCategoryColor } from '../lib/constants';

export default function Dashboard({ questions, activeDataset }) {
    const [overall, setOverall] = useState(null);
    const [catStats, setCatStats] = useState([]);
    const [activity, setActivity] = useState([]);
    const [forecast, setForecast] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        (async () => {
            setLoading(true);
            const [o, c, a, f] = await Promise.all([
                getOverallStats(questions, activeDataset?.id),
                getCategoryStats(questions, activeDataset?.id),
                getActivityData(),
                getForecast(activeDataset?.id)
            ]);
            setOverall(o);
            setCatStats(c);
            setActivity(a);
            setForecast(f);
            setLoading(false);
        })();
    }, [questions]);

    if (loading || !overall) {
        return (
            <div className="flex-1 flex items-center justify-center">
                <div className="animate-pulse text-slate-400">Loading stats...</div>
            </div>
        );
    }

    const masteredPct = Math.round((overall.mastered / overall.total) * 100);

    return (
        <div className="flex-1 overflow-y-auto px-4 pt-3 pb-24">
            {/* Exam Countdown */}
            <div className="bg-gradient-to-r from-indigo-600 to-violet-600 rounded-2xl p-5 mb-5 text-white shadow-lg">
                <div className="flex items-center justify-between">
                    <div>
                        <p className="text-indigo-200 text-sm font-medium">Exam Countdown</p>
                        <p className="text-3xl font-bold">{overall.daysUntilExam} days</p>
                        <p className="text-indigo-200 text-sm">until exam day</p>
                    </div>
                    <div className="text-right">
                        <p className="text-4xl font-bold opacity-20">SSK</p>
                    </div>
                </div>
            </div>

            {/* Overall Stats Grid */}
            <div className="grid grid-cols-2 gap-3 mb-5">
                <StatCard label="Cards Seen" value={`${overall.seen} / ${overall.total}`} icon="S" sub={`${Math.round(overall.seen / overall.total * 100)}%`} />
                <StatCard label="Mastered" value={overall.mastered} icon="M" sub={`${masteredPct}%`} accent="emerald" />
                <StatCard label="Answers Drafted" value={`${overall.answeredCount} / ${overall.total}`} icon="A" sub={`${Math.round(overall.answeredCount / overall.total * 100)}%`} accent="indigo" />
                <StatCard label="In Review" value={overall.review} icon="R" accent="amber" />
                <StatCard label="Learning" value={overall.learning} icon="L" accent="red" />
                <StatCard label="Streak" value={`${overall.streak} day${overall.streak !== 1 ? 's' : ''}`} icon="H" />
            </div>

            {/* Progress ring */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 mb-5 border border-slate-200 dark:border-slate-700">
                <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400 mb-4">OVERALL PROGRESS</h3>
                <div className="flex items-center gap-6">
                    <ProgressRing pct={masteredPct} />
                    <div className="flex-1 space-y-2">
                        <ProgressBar label="Mastered" count={overall.mastered} total={overall.total} color="#22c55e" />
                        <ProgressBar label="Review" count={overall.review} total={overall.total} color="#f59e0b" />
                        <ProgressBar label="Learning" count={overall.learning} total={overall.total} color="#ef4444" />
                        <ProgressBar label="New" count={overall.new} total={overall.total} color="#94a3b8" />
                    </div>
                </div>
            </div>

            {/* Overall Difficulty Distribution */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 mb-5 border border-slate-200 dark:border-slate-700">
                <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400 mb-4 uppercase">Overall Difficulty Distribution</h3>
                <div className="flex w-full h-8 bg-slate-100 dark:bg-slate-700 rounded-lg overflow-hidden relative group cursor-pointer mb-2 pointer-events-none">
                    {[1, 2, 3, 4, 5].map((lvl) => {
                        const count = overall.difficultyDistribution[lvl];
                        const pct = overall.total > 0 ? (count / overall.total) * 100 : 0;
                        const colors = ['bg-emerald-400', 'bg-lime-400', 'bg-amber-400', 'bg-orange-500', 'bg-red-500'];
                        return pct > 0 ? (
                            <div key={lvl} className={`h-full ${colors[lvl - 1]} transition-all flex items-center justify-center relative border-r border-white/20`} style={{ width: `${pct}%` }}>
                                {pct > 10 && <span className="text-[10px] font-bold text-white shadow-sm">{count}</span>}
                            </div>
                        ) : null;
                    })}
                </div>
                <div className="flex justify-between items-center text-xs text-slate-500 pt-1">
                    <div className="flex items-center gap-4">
                        {[1, 2, 3, 4, 5].map(l => (
                           <div key={l} className="flex items-center gap-1">
                               <div className={`w-2 h-2 rounded-sm ${['bg-emerald-400', 'bg-lime-400', 'bg-amber-400', 'bg-orange-500', 'bg-red-500'][l-1]}`} />
                               <span className="font-semibold text-slate-600 dark:text-slate-400 opacity-70">L{l}</span>
                           </div> 
                        ))}
                    </div>
                    {overall.difficultyDistribution.unrated > 0 && (
                        <div className="text-slate-400 italic">
                            {overall.difficultyDistribution.unrated} unrated
                        </div>
                    )}
                </div>
            </div>

            {/* Category Breakdown Chart */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 mb-5 border border-slate-200 dark:border-slate-700">
                <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400 mb-4">CATEGORY BREAKDOWN</h3>
                <p className="text-xs text-slate-400 mb-3">Sorted by weakness (least mastered first)</p>
                <div className="space-y-4">
                    {catStats.map(cat => {
                        const color = getCategoryColor(cat.category, activeDataset);
                        const pct = cat.total > 0 ? Math.round((cat.mastered / cat.total) * 100) : 0;
                        const ansPct = cat.total > 0 ? Math.round((cat.answered / cat.total) * 100) : 0;
                        return (
                            <div key={cat.category}>
                                <div className="flex items-center justify-between mb-1.5">
                                    <div className="flex items-center gap-2">
                                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                                        <span className="text-sm font-medium text-slate-700 dark:text-slate-300 truncate max-w-[180px]">{cat.category}</span>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className="text-xs text-slate-400 font-medium" title={`${cat.answered} answers drafted out of ${cat.total}`}>{ansPct}% Ans</span>
                                        <span className="text-xs text-slate-600 dark:text-slate-300 font-bold w-12 text-right">{pct}% Mast</span>
                                    </div>
                                </div>
                                <div className="flex flex-col gap-[2px]">
                                    <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden flex">
                                        <div className="h-full bg-emerald-500 transition-all" style={{ width: `${(cat.mastered / cat.total) * 100}%` }} title={`Mastered: ${cat.mastered}`} />
                                        <div className="h-full bg-amber-400 transition-all" style={{ width: `${(cat.review / cat.total) * 100}%` }} title={`Review: ${cat.review}`} />
                                        <div className="h-full bg-red-400 transition-all" style={{ width: `${(cat.learning / cat.total) * 100}%` }} title={`Learning: ${cat.learning}`} />
                                    </div>
                                    <div className="flex gap-[1px] h-1 w-full bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden opacity-60">
                                        {[1, 2, 3, 4, 5].map((lvl) => {
                                            const count = cat.difficultyDistribution[lvl];
                                            const diffPct = cat.total > 0 ? (count / cat.total) * 100 : 0;
                                            const colors = ['bg-emerald-400', 'bg-lime-400', 'bg-amber-400', 'bg-orange-500', 'bg-red-500'];
                                            return diffPct > 0 ? (
                                                <div key={lvl} className={`h-full ${colors[lvl - 1]} transition-all`} style={{ width: `${diffPct}%` }} title={`Difficulty ${lvl}: ${count}`} />
                                            ) : null;
                                        })}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Activity Heatmap */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 mb-5 border border-slate-200 dark:border-slate-700">
                <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400 mb-4">STUDY ACTIVITY</h3>
                <ActivityHeatmap data={activity} />
            </div>

            {/* 7-Day Forecast */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 mb-5 border border-slate-200 dark:border-slate-700">
                <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400 mb-4">7-DAY FORECAST</h3>
                <div className="grid grid-cols-7 gap-2">
                    {forecast.map((day, i) => (
                        <div key={day.date} className="text-center">
                            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">{day.label}</p>
                            <div className={`rounded-xl py-2 px-1
                ${i === 0 ? 'bg-indigo-100 dark:bg-indigo-900/30' : 'bg-slate-50 dark:bg-slate-700/50'}`}>
                                <p className={`text-lg font-bold ${i === 0 ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-700 dark:text-slate-300'}`}>
                                    {day.count}
                                </p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

function StatCard({ label, value, icon, sub, accent }) {
    const bgClass = accent === 'emerald'
        ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800'
        : accent === 'amber'
            ? 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800'
            : accent === 'red'
                ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'
                : accent === 'indigo'
                    ? 'bg-indigo-50 dark:bg-indigo-900/20 border-indigo-200 dark:border-indigo-800'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700';

    return (
        <div className={`rounded-xl p-4 border ${bgClass}`}>
            <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase">{label}</span>
                <span className="text-lg">{icon}</span>
            </div>
            <p className="text-2xl font-bold text-slate-800 dark:text-white">{value}</p>
            {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
        </div>
    );
}

function ProgressRing({ pct }) {
    const radius = 40;
    const stroke = 8;
    const normalizedRadius = radius - stroke / 2;
    const circumference = normalizedRadius * 2 * Math.PI;
    const strokeDashoffset = circumference - (pct / 100) * circumference;

    return (
        <div className="relative">
            <svg height={radius * 2} width={radius * 2} className="-rotate-90">
                <circle
                    stroke="currentColor"
                    className="text-slate-200 dark:text-slate-700"
                    fill="transparent"
                    strokeWidth={stroke}
                    r={normalizedRadius}
                    cx={radius}
                    cy={radius}
                />
                <circle
                    stroke="#22c55e"
                    fill="transparent"
                    strokeWidth={stroke}
                    strokeLinecap="round"
                    strokeDasharray={circumference + ' ' + circumference}
                    style={{ strokeDashoffset, transition: 'stroke-dashoffset 0.5s ease' }}
                    r={normalizedRadius}
                    cx={radius}
                    cy={radius}
                />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-lg font-bold text-slate-800 dark:text-white">{pct}%</span>
            </div>
        </div>
    );
}

function ProgressBar({ label, count, total, color }) {
    const pct = total > 0 ? (count / total) * 100 : 0;
    return (
        <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400 w-16">{label}</span>
            <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: color }} />
            </div>
            <span className="text-xs text-slate-500 w-8 text-right">{count}</span>
        </div>
    );
}

function ActivityHeatmap({ data }) {
    const maxCount = Math.max(1, ...data.map(d => d.count));

    // Group by week columns
    const weeks = [];
    for (let i = 0; i < data.length; i += 7) {
        weeks.push(data.slice(i, i + 7));
    }

    return (
        <div className="overflow-x-auto">
            <div className="flex gap-[3px] min-w-max">
                {weeks.map((week, wi) => (
                    <div key={wi} className="flex flex-col gap-[3px]">
                        {week.map((day) => {
                            const intensity = day.count > 0 ? Math.max(0.15, day.count / maxCount) : 0;
                            return (
                                <div
                                    key={day.date}
                                    className="w-3 h-3 rounded-sm"
                                    style={{
                                        backgroundColor: day.count > 0
                                            ? `rgba(99, 102, 241, ${intensity})`
                                            : 'rgb(226 232 240 / 0.5)'
                                    }}
                                    title={`${day.date}: ${day.count} reviews`}
                                />
                            );
                        })}
                    </div>
                ))}
            </div>
            <div className="flex items-center gap-2 mt-2">
                <span className="text-xs text-slate-400">Less</span>
                {[0, 0.25, 0.5, 0.75, 1].map((i) => (
                    <div key={i} className="w-3 h-3 rounded-sm" style={{ backgroundColor: i === 0 ? 'rgb(226 232 240 / 0.5)' : `rgba(99, 102, 241, ${Math.max(0.15, i)})` }} />
                ))}
                <span className="text-xs text-slate-400">More</span>
            </div>
        </div>
    );
}
