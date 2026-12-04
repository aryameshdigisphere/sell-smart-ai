import { Download, Film, Loader2, Archive, CheckCircle2 } from 'lucide-react';
import {
  formatTimecode,
  type ComputedSlideTiming,
  type WalkthroughChapter,
} from '../data/walkthroughChapters.ts';
import type { RenderedVideoMeta } from './WalkthroughPlayerView.tsx';

export type VideoResolution = '540p' | '720p' | '1080p';

interface ExportDeliveryViewProps {
  chapters: WalkthroughChapter[];
  slideTimings: ComputedSlideTiming[];
  totalDurationSec: number;
  targetDurationSec: number;
  onChangeTargetDuration: (sec: number) => void;
  resolution: VideoResolution;
  onChangeResolution: (res: VideoResolution) => void;
  burnCaptions: boolean;
  onChangeBurnCaptions: (val: boolean) => void;
  isRendering: boolean;
  onRenderVideo: () => void;
  renderedVideo: RenderedVideoMeta | null;
}

export function ExportDeliveryView({
  chapters,
  slideTimings,
  totalDurationSec,
  targetDurationSec,
  onChangeTargetDuration,
  resolution,
  onChangeResolution,
  burnCaptions,
  onChangeBurnCaptions,
  isRendering,
  onRenderVideo,
  renderedVideo,
}: ExportDeliveryViewProps) {
  const estimatedMb =
    resolution === '540p' ? '2.0 – 3.0 MB' : resolution === '720p' ? '3.0 – 4.8 MB' : '5.5 – 7.8 MB';

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-50">
            Export & GitHub-Ready Delivery
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Compile a compact H.264 MP4 walkthrough video between 2 and 3 minutes, starting at the Landing Page and proceeding serially from Overview to Terms & Conditions.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Encoding & Size Controls */}
        <div className="lg:col-span-5 bg-[#0B111E] border border-slate-800 rounded-xl p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-5">
            <h2 className="font-display text-base font-semibold text-slate-100">
              Encoding & Compression Profile
            </h2>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="export-duration" className="font-medium text-slate-300">
                  Walkthrough Runtime (2:00 – 3:00)
                </label>
                <span className="font-mono text-emerald-400 tabular-nums">
                  {formatTimecode(targetDurationSec)}
                </span>
              </div>
              <input
                id="export-duration"
                type="range"
                min={120}
                max={180}
                step={2}
                value={targetDurationSec}
                onChange={(e) => onChangeTargetDuration(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-slate-300">
                Resolution & File Size Budget
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(['540p', '720p', '1080p'] as VideoResolution[]).map((res) => (
                  <button
                    key={res}
                    type="button"
                    onClick={() => onChangeResolution(res)}
                    className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors ${
                      resolution === res
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                        : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {res}
                  </button>
                ))}
              </div>
              <p className="text-xs text-slate-400 font-mono">
                Estimated size: {estimatedMb} (GitHub web limit: 25 MB)
              </p>
            </div>

            <label className="flex items-start gap-3 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={burnCaptions}
                onChange={(e) => onChangeBurnCaptions(e.target.checked)}
                className="mt-0.5 accent-emerald-500 rounded"
              />
              <div>
                <span className="block text-xs font-medium text-slate-200">
                  Burn synchronized chapter titles and narration captions into video
                </span>
                <span className="block text-xs text-slate-400 mt-0.5">
                  Displays the current chapter label and spoken narration along the bottom bar.
                </span>
              </div>
            </label>
          </div>

          <button
            type="button"
            onClick={onRenderVideo}
            disabled={isRendering}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors"
          >
            {isRendering ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Synthesizing Voiceovers & Encoding MP4...</span>
              </>
            ) : (
              <>
                <Film className="w-4 h-4" aria-hidden="true" />
                <span>
                  {renderedVideo ? 'Re-render MP4 Video' : 'Generate Voiceovers & Export MP4'}
                </span>
              </>
            )}
          </button>
        </div>

        {/* Rendered Delivery Output */}
        <div className="lg:col-span-7 bg-[#0B111E] border border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-5">
          {renderedVideo ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-emerald-400 text-sm font-semibold">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Walkthrough MP4 Ready for GitHub Upload</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-mono text-slate-300 tabular-nums">
                  <span>{formatTimecode(renderedVideo.durationSec)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{(renderedVideo.sizeBytes / (1024 * 1024)).toFixed(2)} MB</span>
                </div>
              </div>

              <div className="aspect-video bg-[#060A13] rounded-lg overflow-hidden border border-slate-800">
                <video
                  src={renderedVideo.videoUrl}
                  controls
                  playsInline
                  className="w-full h-full object-contain"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={renderedVideo.downloadVideoUrl}
                  download="sell-smart-ai-walkthrough.mp4"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold whitespace-nowrap transition-colors"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>
                    Download MP4 ({(renderedVideo.sizeBytes / (1024 * 1024)).toFixed(2)} MB)
                  </span>
                </a>
                <a
                  href={renderedVideo.downloadAudioPackUrl}
                  download="sell-smart-ai-voiceovers.zip"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-xs font-medium whitespace-nowrap transition-colors"
                >
                  <Archive className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                  <span>Download {chapters.length} MP3 Voiceovers (.zip)</span>
                </a>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-6">
              <Film className="w-10 h-10 text-slate-600 mb-3" aria-hidden="true" />
              <h3 className="font-display text-base font-semibold text-slate-200">
                No MP4 Exported Yet
              </h3>
              <p className="mt-1.5 text-sm text-slate-400 max-w-md">
                Click Generate Voiceovers & Export MP4 to synthesize all {chapters.length} Gemini TTS voiceovers and compile the {formatTimecode(totalDurationSec)} walkthrough video from all {slideTimings.length} aligned screenshots.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Complete 24-Screenshot Alignment Verification Table */}
      <div className="bg-[#0B111E] border border-slate-800 rounded-xl overflow-x-auto">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-slate-100">
            Page-to-Voiceover Synchronization Schedule
          </h2>
          <span className="text-xs font-mono text-slate-400 tabular-nums">
            {slideTimings.length} screen cues · {formatTimecode(totalDurationSec)} total
          </span>
        </div>
        <table className="w-full text-left border-collapse min-w-[760px]">
          <thead>
            <tr className="border-b border-slate-800 text-xs font-medium text-slate-400">
              <th className="py-2.5 px-4 w-24">Timecode</th>
              <th className="py-2.5 px-4 w-44">Audio Track</th>
              <th className="py-2.5 px-4 w-56">Screen / Page</th>
              <th className="py-2.5 px-4">Asset Path</th>
              <th className="py-2.5 px-4 text-right w-20">Dwell</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 text-xs">
            {slideTimings.map((st, idx) => (
              <tr key={`${st.slideId}-${idx}`} className="hover:bg-slate-900/40">
                <td className="py-2.5 px-4 font-mono text-emerald-400 tabular-nums whitespace-nowrap">
                  {formatTimecode(st.startSec)}
                </td>
                <td className="py-2.5 px-4 font-mono text-slate-300 whitespace-nowrap">
                  {st.mp3Filename}
                </td>
                <td className="py-2.5 px-4 text-slate-100 font-medium whitespace-nowrap">
                  {st.label}
                </td>
                <td className="py-2.5 px-4 font-mono text-slate-400 truncate max-w-xs">
                  {st.imagePath}
                </td>
                <td className="py-2.5 px-4 text-right font-mono text-slate-300 tabular-nums whitespace-nowrap">
                  {st.durationSec.toFixed(1)}s
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
