import { RotateCcw, Sparkles, Loader2, Play, Image as ImageIcon } from 'lucide-react';
import {
  VOICE_PERSONAS,
  formatTimecode,
  type ComputedChapterTiming,
  type VoicePersonaId,
  type WalkthroughChapter,
} from '../data/walkthroughChapters.ts';
import type { GeneratedAudioInfo } from './WalkthroughPlayerView.tsx';

interface StoryboardScriptsViewProps {
  chapters: WalkthroughChapter[];
  chapterTimings: ComputedChapterTiming[];
  totalDurationSec: number;
  targetDurationSec: number;
  onChangeTargetDuration: (sec: number) => void;
  voiceName: VoicePersonaId;
  onChangeVoiceName: (voice: VoicePersonaId) => void;
  narrationStyle: string;
  onChangeNarrationStyle: (style: string) => void;
  onUpdateScript: (chapterId: string, script: string) => void;
  onResetAllScripts: () => void;
  synthesizingId: string | null;
  onSynthesizeChapter: (chapter: WalkthroughChapter) => void;
  audioByChapter: Record<string, GeneratedAudioInfo>;
  onPreviewMp3: (url: string) => void;
}

export function StoryboardScriptsView({
  chapters,
  chapterTimings,
  totalDurationSec,
  targetDurationSec,
  onChangeTargetDuration,
  voiceName,
  onChangeVoiceName,
  narrationStyle,
  onChangeNarrationStyle,
  onUpdateScript,
  onResetAllScripts,
  synthesizingId,
  onSynthesizeChapter,
  audioByChapter,
  onPreviewMp3,
}: StoryboardScriptsViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-50">
            Storyboard & Voiceover Scripts
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Align all 24 SELL SMART AI screens to each spoken cue, tune runtime between 2:00 and 3:00, and synthesize studio audio per chapter.
          </p>
        </div>

        <button
          type="button"
          onClick={onResetAllScripts}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset Default Scripts</span>
        </button>
      </div>

      {/* Studio Pacing & Voice Controls */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 bg-[#0B111E] border border-slate-800 rounded-xl p-5">
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="target-duration" className="font-medium text-slate-200">
              Target Video Duration
            </label>
            <span className="font-mono text-emerald-400 tabular-nums">
              {formatTimecode(targetDurationSec)} ({targetDurationSec}s)
            </span>
          </div>
          <input
            id="target-duration"
            type="range"
            min={120}
            max={180}
            step={2}
            value={targetDurationSec}
            onChange={(e) => onChangeTargetDuration(Number(e.target.value))}
            className="w-full accent-emerald-500 cursor-pointer"
          />
          <div className="flex justify-between text-[11px] font-mono text-slate-500 tabular-nums">
            <span>02:00 min</span>
            <span>Computed {formatTimecode(totalDurationSec)}</span>
            <span>03:00 max</span>
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="voice-persona" className="block text-xs font-medium text-slate-200">
            Gemini TTS Voice Persona
          </label>
          <select
            id="voice-persona"
            value={voiceName}
            onChange={(e) => onChangeVoiceName(e.target.value as VoicePersonaId)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            {VOICE_PERSONAS.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <label htmlFor="narration-style" className="block text-xs font-medium text-slate-200">
            Narration Delivery Style
          </label>
          <input
            id="narration-style"
            type="text"
            value={narrationStyle}
            onChange={(e) => onChangeNarrationStyle(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      {/* Chapter Storyboard Rows */}
      <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-xl bg-[#0B111E] overflow-hidden">
        {chapters.map((ch, idx) => {
          const ct = chapterTimings[idx];
          const audio = audioByChapter[ch.id];
          const isSynth = synthesizingId === ch.id;

          return (
            <div key={ch.id} className="p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                      {ch.indexLabel}.
                    </span>
                    <h2 className="font-display font-semibold text-slate-100">{ch.title}</h2>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span className="font-mono text-xs text-slate-400">{ch.mp3Filename}</span>
                    {ct && (
                      <>
                        <span aria-hidden="true" className="text-slate-600">
                          ·
                        </span>
                        <span className="font-mono text-xs text-slate-400 tabular-nums">
                          {formatTimecode(ct.startSec)} – {formatTimecode(ct.endSec)} (
                          {ct.durationSec.toFixed(1)}s)
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {audio && (
                    <button
                      type="button"
                      onClick={() => onPreviewMp3(audio.audioUrl)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 whitespace-nowrap transition-colors"
                    >
                      <Play className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                      <span>Play ({audio.durationSec.toFixed(1)}s)</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onSynthesizeChapter(ch)}
                    disabled={isSynth}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs font-medium text-slate-100 whitespace-nowrap transition-colors"
                  >
                    {isSynth ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" aria-hidden="true" />
                        <span>Synthesizing...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                        <span>{audio ? 'Regenerate MP3' : 'Synthesize MP3'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-5 space-y-1.5">
                  <label
                    htmlFor={`script-${ch.id}`}
                    className="block text-xs font-medium text-slate-400"
                  >
                    Voiceover Narration Script
                  </label>
                  <textarea
                    id={`script-${ch.id}`}
                    rows={3}
                    value={ch.script}
                    onChange={(e) => onUpdateScript(ch.id, e.target.value)}
                    className="w-full rounded-lg border border-slate-800 bg-[#060A13] px-3 py-2.5 text-sm text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="lg:col-span-7">
                  <p className="text-xs font-medium text-slate-400 mb-2">
                    Aligned Screen Sequence ({ch.slides.length}{' '}
                    {ch.slides.length === 1 ? 'capture' : 'captures'})
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                    {ch.slides.map((slide, sIdx) => (
                      <div key={slide.id} className="space-y-1.5">
                        <div className="aspect-video rounded-md overflow-hidden bg-[#060A13] border border-slate-800 flex items-center justify-center">
                          <img
                            src={slide.imagePath}
                            alt={slide.label}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                            className="w-full h-full object-cover"
                          />
                          <ImageIcon
                            className="w-5 h-5 text-slate-700 hidden"
                            aria-hidden="true"
                          />
                        </div>
                        <p className="text-xs text-slate-300 font-medium truncate">
                          {sIdx + 1}. {slide.label}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
