import { Loader2, Film } from 'lucide-react';

export type StudioTab = 'player' | 'storyboard' | 'tracklist' | 'export';

interface TopBarProps {
  activeTab: StudioTab;
  onSelectTab: (tab: StudioTab) => void;
  isRendering: boolean;
  onRenderVideo: () => void;
}

const NAV_ITEMS: { id: StudioTab; label: string }[] = [
  { id: 'player', label: 'Walkthrough Player' },
  { id: 'storyboard', label: 'Storyboard & Scripts' },
  { id: 'tracklist', label: 'Voiceover Tracklist' },
  { id: 'export', label: 'Export & Delivery' },
];

export function TopBar({ activeTab, onSelectTab, isRendering, onRenderVideo }: TopBarProps) {
  return (
    <header className="border-b border-slate-800/80 bg-[#070B14]/95 backdrop-blur-sm sticky top-0 z-30">
      <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onSelectTab('player')}
          className="text-left font-display text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0 hover:text-emerald-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded"
        >
          SELL SMART AI Studio
        </button>

        <nav aria-label="Studio workspace views" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded ${
                  isActive ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-emerald-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onRenderVideo}
            disabled={isRendering}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-emerald-700/60 disabled:cursor-not-allowed text-slate-950 font-semibold text-sm whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
          >
            {isRendering ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Rendering MP4...</span>
              </>
            ) : (
              <>
                <Film className="w-4 h-4" aria-hidden="true" />
                <span>Render MP4 Video</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Mobile navigation row */}
      <nav
        aria-label="Mobile studio navigation"
        className="flex md:hidden items-center gap-4 px-4 pb-3 overflow-x-auto border-t border-slate-800/60 pt-2"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`text-xs font-medium whitespace-nowrap shrink-0 py-1 ${
                isActive ? 'text-emerald-400 underline underline-offset-4' : 'text-slate-400'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
