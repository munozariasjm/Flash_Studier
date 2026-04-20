import React, { useState, useEffect, useCallback, useRef } from 'react';
import ForceGraph2D from 'react-force-graph-2d';
import { useNavigate } from 'react-router-dom';
import { buildGraphData } from '../lib/graph-builder';

export default function KnowledgeGraph({ questions, activeDataset }) {
    const [graphData, setGraphData] = useState({ nodes: [], links: [] });
    const [dimensions, setDimensions] = useState({ width: window.innerWidth, height: window.innerHeight });
    const [showSemanticLinks, setShowSemanticLinks] = useState(true);
    const [hoverNode, setHoverNode] = useState(null);
    const fgRef = useRef();
    const navigate = useNavigate();

    // Load data
    useEffect(() => {
        buildGraphData(questions, showSemanticLinks, activeDataset).then(data => {
            setGraphData(data);
        });
    }, [questions, showSemanticLinks, activeDataset]);

    // Handle window resize
    useEffect(() => {
        const handleResize = () => {
            setDimensions({ width: window.innerWidth, height: window.innerHeight });
        };
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Custom node rendering (purely for optimizing canvas drawing if needed, but defaults are good)
    // We rely on default circles using the color property provided in the data.

    const handleNodeClick = useCallback(node => {
        if (node.group === 'question') {
            // Could potentially navigate to study this specific card
            // Currently, we don't have a single-card route, but we could set state or show a modal
            // For now, center on it and zoom in
            fgRef.current.centerAt(node.x, node.y, 1000);
            fgRef.current.zoom(8, 2000);
        } else {
            // Category or root node - just zoom in
            fgRef.current.centerAt(node.x, node.y, 1000);
            fgRef.current.zoom(4, 2000);
        }
    }, []);

    // Determine link color based on type
    const getLinkColor = link => {
        if (link.type === 'hierarchical') return 'rgba(148, 163, 184, 0.2)'; // slate-400 with opacity
        return 'rgba(236, 72, 153, 0.4)'; // pink-500 semantic links
    };

    return (
        <div className="relative w-full h-[100dvh] bg-slate-50 dark:bg-slate-950 overflow-hidden">
            {/* Settings Overlay */}
            <div className="absolute top-16 left-4 z-10 bg-white/80 dark:bg-slate-900/80 backdrop-blur pb-2 pt-2 px-3 rounded-lg shadow-sm border border-slate-200 dark:border-slate-800">
                <label className="flex items-center space-x-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                    <input
                        type="checkbox"
                        checked={showSemanticLinks}
                        onChange={(e) => setShowSemanticLinks(e.target.checked)}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Show Semantic Links</span>
                </label>
            </div>

            {/* Legend */}
            <div className="absolute top-16 right-4 z-10 bg-white/80 dark:bg-slate-900/80 backdrop-blur p-3 rounded-lg shadow-sm border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
                <h4 className="font-bold mb-2">Mastery</h4>
                <div className="flex items-center gap-2 mb-1"><div className="w-3 h-3 rounded-full bg-emerald-500"></div> Mastered</div>
                <div className="flex items-center gap-2 mb-1"><div className="w-3 h-3 rounded-full bg-yellow-500"></div> Review</div>
                <div className="flex items-center gap-2 mb-1"><div className="w-3 h-3 rounded-full bg-orange-500"></div> Learning</div>
                <div className="flex items-center gap-2 mb-1"><div className="w-3 h-3 rounded-full bg-red-500"></div> Relearn</div>
                <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-slate-400"></div> Unseen</div>
            </div>

            {/* Tooltip */}
            {hoverNode && hoverNode.group === 'question' && (
                <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-10 w-11/12 max-w-md bg-white dark:bg-slate-800 p-4 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 pointer-events-none transition-all">
                    <div className="text-xs font-bold text-indigo-500 mb-1">{hoverNode.category} • #{hoverNode.id}</div>
                    <p className="text-sm text-slate-900 dark:text-slate-100 font-medium line-clamp-3">
                        {hoverNode.fullQuestion}
                    </p>
                    {hoverNode.keywords && hoverNode.keywords.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                            {hoverNode.keywords.map(kw => (
                                <span key={kw} className="px-1.5 py-0.5 bg-pink-100 dark:bg-pink-900/30 text-pink-700 dark:text-pink-300 rounded text-[10px] font-medium">
                                    {kw}
                                </span>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* The Graph */}
            <ForceGraph2D
                ref={fgRef}
                width={dimensions.width}
                height={dimensions.height}
                graphData={graphData}
                nodeLabel="name"
                nodeColor="color"
                nodeVal="val"
                linkColor={getLinkColor}
                linkWidth={link => link.value}
                onNodeClick={handleNodeClick}
                onNodeHover={node => setHoverNode(node)}
                d3VelocityDecay={0.4} // Make layout settle faster
                d3AlphaDecay={0.02}
                cooldownTicks={100}
            />
        </div>
    );
}
