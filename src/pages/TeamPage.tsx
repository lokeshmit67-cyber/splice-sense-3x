import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Grid, LayoutList, SlidersHorizontal, User } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { TeamMember } from '../types';

const MemberAvatar: React.FC<{ member: TeamMember; sizeClass?: string }> = ({
  member,
  sizeClass = 'h-24 w-24',
}) => {
  const [failed, setFailed] = useState(false);
  if (member.photoUrl && !failed) {
    return (
      <img
        src={member.photoUrl}
        alt={member.name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeClass} rounded-xl object-cover border border-sky-500/30`}
      />
    );
  }
  return (
    <div
      className={`${sizeClass} rounded-xl border border-slate-700 bg-[#091323] flex flex-col items-center justify-center text-sky-400 shrink-0`}
      aria-label={`${member.name} placeholder avatar`}
    >
      <User className="w-9 h-9 opacity-65" />
    </div>
  );
};

export const TeamPage: React.FC = () => {
  const { teamMembers } = useAppData();
  const [layout, setLayout] = useState<'cards' | 'carousel' | 'grid'>('cards');
  const carouselRef = useRef<HTMLDivElement | null>(null);

  const sorted = [...teamMembers].sort((a, b) => a.order - b.order);

  const scrollCarousel = (dir: number) => {
    if (!carouselRef.current) return;
    carouselRef.current.scrollBy({ left: dir * 340, behavior: 'smooth' });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header + 3 Layout Switchers */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="space-y-2">
          <p className="text-xs text-slate-400">
            Team photographs, roles, and descriptions are curated by authorized project editors.
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-white tracking-wide">
            MEET THE SPLICESENSE-3X TEAM
          </h1>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#091323] border border-slate-800 self-start">
          <button
            type="button"
            onClick={() => setLayout('cards')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              layout === 'cards' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <LayoutList className="w-3.5 h-3.5" /> Cards
          </button>
          <button
            type="button"
            onClick={() => setLayout('carousel')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              layout === 'carousel' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" /> Carousel
          </button>
          <button
            type="button"
            onClick={() => setLayout('grid')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              layout === 'grid' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Grid className="w-3.5 h-3.5" /> Six-Grid
          </button>
        </div>
      </div>

      {/* OPTION 1: Professional Profile Cards */}
      {layout === 'cards' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sorted.map((m) => (
            <article
              key={m.id}
              className="bg-[#0f1e35] border border-slate-800 hover:border-sky-500/40 rounded-xl p-6 transition-colors flex flex-col gap-4"
            >
              <div className="flex items-center gap-4">
                <MemberAvatar member={m} sizeClass="h-20 w-20" />
                <div className="min-w-0">
                  <h2 className="font-display text-2xl font-bold text-white truncate">{m.name}</h2>
                  <p className="text-xs font-medium text-orange-300 mt-0.5">{m.role}</p>
                </div>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">{m.description}</p>
            </article>
          ))}
        </div>
      )}

      {/* OPTION 2: Horizontal Carousel */}
      {layout === 'carousel' && (
        <div className="space-y-4">
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => scrollCarousel(-1)}
              aria-label="Scroll team left"
              className="h-9 w-9 rounded-lg border border-slate-700 bg-[#0f1e35] text-white inline-flex items-center justify-center hover:border-sky-400 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollCarousel(1)}
              aria-label="Scroll team right"
              className="h-9 w-9 rounded-lg border border-slate-700 bg-[#0f1e35] text-white inline-flex items-center justify-center hover:border-sky-400 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div
            ref={carouselRef}
            className="flex gap-5 overflow-x-auto pb-4 snap-x snap-mandatory scroll-smooth"
          >
            {sorted.map((m) => (
              <article
                key={m.id}
                className="snap-start w-80 shrink-0 bg-[#0f1e35] border border-slate-800 rounded-xl p-6 space-y-4 flex flex-col items-center text-center"
              >
                <MemberAvatar member={m} sizeClass="h-28 w-28" />
                <div>
                  <h2 className="font-display text-3xl font-bold text-white">{m.name}</h2>
                  <p className="text-xs font-medium text-sky-400 mt-1">{m.role}</p>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed">{m.description}</p>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* OPTION 3: Six-Member Grid Layout */}
      {layout === 'grid' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {sorted.map((m) => (
            <article
              key={m.id}
              className="bg-[#0f1e35] border border-slate-800 hover:border-orange-500/40 rounded-xl p-4 flex flex-col items-center text-center gap-3 transition-colors"
            >
              <MemberAvatar member={m} sizeClass="h-20 w-20" />
              <div>
                <h2 className="font-display text-xl font-bold text-white">{m.name}</h2>
                <p className="text-[11px] text-slate-400 mt-0.5">{m.role}</p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
