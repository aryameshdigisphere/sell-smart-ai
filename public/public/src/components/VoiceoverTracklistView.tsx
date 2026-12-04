import { Download, Loader2, Play, Sparkles, Archive } from 'lucide-react';
import {
  formatTimecode,
  type ComputedChapterTiming,
  type WalkthroughChapter,
} from '../data/walkthroughChapters.ts';
import type { GeneratedAudioInfo } from './WalkthroughPlayerView.tsx';

interface VoiceoverTracklistViewProps {
  chapters: WalkthroughChapter[];
  chapterTimings: ComputedChapterTiming[];
  audioByChapter: Record<string, GeneratedAudioInfo>;
  synthesizingId: string | null;
  isBatchSynthesizing: boolean;
  onSynthesizeChapter: (chapter: WalkthroughChapter) => void;
  onSynthesizeAll: () => void;
  onPreviewMp3: (url: string) => void;
  sessionId: string;
}

export function VoiceoverTracklistView({
  chapters,
  chapterTimings,
  audioByChapter,
  synthesizingId,
  isBatchSynthesizing,
  onSynthesizeChapter,
  onSynthesizeAll,
  onPreviewMp3,
  sessionId,
}: VoiceoverTracklistViewProps) {
  const readyCount = chapters.filter((c) => Boolean(audioByChapter[c.id])).length;
  const totalBytes = chapters.reduce((sum, c) => sum + (audioByChapter[c.id]?.sizeBytes ?? 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-50">
            Voiceover MP3 Tracklist
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400 tabular-nums">
            <span>{readyCount} of {chapters.length} tracks synthesized</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">
              Total audio {(totalBytes / 1024).toFixed(1)} KB
            </span>
            <span aria-hidden="true">·</span>
            <span>Gemini 3.8 Flash Lite TTS (24kHz MP3)</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onSynthesizeAll}
            disabled={isBatchSynthesizing}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs font-semibold whitespace-nowrap transition-colors"
          >
            {isBatchSynthesizing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Synthesizing All Tracks...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Synthesize All {chapters.length} MP3s</span>
              </>
            )}
          </button>

          {readyCount > 0 && (
            <a
              href={`/api/download/audio-pack/${sessionId}`}
              download="sell-smart-ai-voiceovers.zip"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-xs font-medium whitespace-nowrap transition-colors"
            >
              <Archive className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <span>Download MP3 Pack (.zip)</span>
            </a>
          )}
        </div>
      </div>

      <div className="bg-[#0B111E] border border-slate-800 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[820px]">
          <thead>
            <tr className="border-b border-slate-800 text-xs font-medium text-slate-400">
              <th className="py-3 px-4 w-48">Track Filename</th>
              <th className="py-3 px-4 w-44">Aligned Page</th>
              <th className="py-3 px-4">Narration Script</th>
              <th className="py-3 px-4 text-right w-28">Cue Window</th>
              <th className="py-3 px-4 text-right w-24">Audio Len</th>
              <th className="py-3 px-4 text-right w-24">Size</th>
              <th className="py-3 px-4 text-right w-44">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 text-sm">
            {chapters.map((ch, idx) => {
              const ct = chapterTimings[idx];
              const audio = audioByChapter[ch.id];
              const isSynth = synthesizingId === ch.id;

              return (
                <tr key={ch.id} className="hover:bg-slate-900/50 transition-colors">
                  <td className="py-3 px-4 font-mono text-xs text-emerald-400 whitespace-nowrap">
                    {ch.mp3Filename}
                  </td>
                  <td className="py-3 px-4 text-xs font-medium text-slate-200 whitespace-nowrap">
                    {ch.title}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-300 leading-relaxed max-w-md">
                    {ch.script}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                    {ct ? `${formatTimecode(ct.startSec)}–${formatTimecode(ct.endSec)}` : '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-200 tabular-nums whitespace-nowrap">
                    {audio ? `${audio.durationSec.toFixed(1)}s` : `~${ch.estimatedSpeechSec.toFixed(1)}s`}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                    {audio ? `${(audio.sizeBytes / 1024).toFixed(0)} KB` : 'Pending'}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-2">
                      {audio && (
                        <>
                          <button
                            type="button"
                            onClick={() => onPreviewMp3(audio.audioUrl)}
                            aria-label={`Play ${ch.mp3Filename}`}
                            className="p-1.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-emerald-400 transition-colors"
                          >
                            <Play className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <a
                            href={audio.audioUrl}
                            download={ch.mp3Filename}
                            aria-label={`Download ${ch.mp3Filename}`}
                            className="p-1.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          </a>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => onSynthesizeChapter(ch)}
                        disabled={isSynth || isBatchSynthesizing}
                        className="px-2.5 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-xs font-medium text-slate-200 transition-colors"
                      >
                        {isSynth ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin inline" aria-hidden="true" />
                        ) : audio ? (
                          'Redo'
                        ) : (
                          'Generate'
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
