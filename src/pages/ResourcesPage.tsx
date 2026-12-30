import React, { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
import { TECHNICAL_RESOURCES } from '../data/defaults';

export const ResourcesPage: React.FC = () => {
  const [expandedId, setExpandedId] = useState<string>(TECHNICAL_RESOURCES[0].id);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div className="space-y-2 border-b border-slate-800 pb-5">
        <p className="text-xs text-orange-300 font-medium">
          Educational engineering references · Clearly separated from validated product performance claims
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-white tracking-wide">
          TECHNICAL RESOURCES
        </h1>
        <p className="text-sm sm:text-base text-slate-300 max-w-3xl">
          Reference guides covering conveyor belt mechanics, splice technology, multi-sensor monitoring methods, preventive maintenance, safety practices, and SpliceSense-3X documentation.
        </p>
      </div>

      <div className="space-y-3">
        {TECHNICAL_RESOURCES.map((res) => {
          const isOpen = expandedId === res.id;
          return (
            <article
              key={res.id}
              className={`rounded-xl border transition-colors ${
                isOpen ? 'bg-[#0f1e35] border-sky-500/40' : 'bg-[#0a1526] border-slate-800 hover:border-slate-700'
              }`}
            >
              <button
                type="button"
                onClick={() => setExpandedId(isOpen ? '' : res.id)}
                className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="font-mono text-sky-400">{res.number}.</span>
                    <span>{res.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className={res.type === 'Project Concept' ? 'text-orange-300' : 'text-slate-400'}>
                      {res.type}
                    </span>
                  </div>
                  <h2 className="font-display text-2xl font-bold text-white">{res.title}</h2>
                  <p className="text-sm text-slate-300">{res.summary}</p>
                </div>
                {isOpen ? (
                  <ChevronUp className="w-5 h-5 text-sky-400 shrink-0" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />
                )}
              </button>

              {isOpen && (
                <div className="px-6 pb-6 pt-2 border-t border-slate-800/80 space-y-4">
                  <ul className="space-y-2.5 text-sm text-slate-200 leading-relaxed">
                    {res.details.map((d, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <span className="text-sky-400 font-mono text-xs mt-1">•</span>
                        <span>{d}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="flex items-center gap-2 text-xs text-slate-400 bg-[#060d18] border border-slate-800 rounded-lg px-4 py-2.5">
                    <BookOpen className="w-4 h-4 text-orange-400 shrink-0" />
                    <span>Reference: {res.reference}</span>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
};
