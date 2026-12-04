import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Volume2,
  VolumeX,
  Download,
  Film,
  MonitorPlay,
  Image as ImageIcon,
} from 'lucide-react';
import {
  formatTimecode,
  type ComputedChapterTiming,
  type ComputedSlideTiming,
  type WalkthroughChapter,
} from '../data/walkthroughChapters.ts';

export interface RenderedVideoMeta {
  videoUrl: string;
  downloadVideoUrl: string;
  downloadAudioPackUrl: string;
  durationSec: number;
  sizeBytes: number;
}

export interface GeneratedAudioInfo {
  durationSec: number;
  sizeBytes: number;
  audioUrl: string;
}

interface WalkthroughPlayerViewProps {
  chapters: WalkthroughChapter[];
  chapterTimings: ComputedChapterTiming[];
  slideTimings: ComputedSlideTiming[];
  totalDurationSec: number;
  audioByChapter: Record<string, GeneratedAudioInfo>;
  renderedVideo: RenderedVideoMeta | null;
  isRendering: boolean;
  onRenderVideo: () => void;
}

export function WalkthroughPlayerView({
  chapters,
  chapterTimings,
  slideTimings,
  totalDurationSec,
  audioByChapter,
  renderedVideo,
  isRendering,
  onRenderVideo,
}: WalkthroughPlayerViewProps) {
  const [playerMode, setPlayerMode] = useState<'interactive' | 'mp4'>('interactive');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [useBrowserSpeech, setUseBrowserSpeech] = useState(true);
  const [imgErrorIds, setImgErrorIds] = useState<Record<string, boolean>>({});

  const audioElemRef = useRef<HTMLAudioElement | null>(null);
  const lastSpokenChapterRef = useRef<string | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTickRef = useRef<number | null>(null);

  useEffect(() => {
    if (renderedVideo) {
      setPlayerMode('mp4');
      setIsPlaying(false);
    }
  }, [renderedVideo]);

  // Active slide and chapter for current playhead
  const activeSlide = useMemo(() => {
    return (
      slideTimings.find((s) => currentSec >= s.startSec && currentSec < s.endSec) ??
      slideTimings[slideTimings.length - 1]
    );
  }, [slideTimings, currentSec]);

  const activeChapterTiming = useMemo(() => {
    return (
      chapterTimings.find((c) => currentSec >= c.startSec && currentSec < c.endSec) ??
      chapterTimings[chapterTimings.length - 1]
    );
  }, [chapterTimings, currentSec]);

  const activeChapter = useMemo(() => {
    return chapters.find((c) => c.id === activeChapterTiming?.chapterId) ?? chapters[0];
  }, [chapters, activeChapterTiming]);

  const activeChapterIndex = useMemo(() => {
    return Math.max(
      0,
      chapters.findIndex((c) => c.id === activeChapter?.id)
    );
  }, [chapters, activeChapter]);

  // Stop speech/audio helper
  const stopAudioPlayback = () => {
    if (audioElemRef.current) {
      audioElemRef.current.pause();
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    lastSpokenChapterRef.current = null;
  };

  // Trigger chapter narration when entering a chapter's audioStartSec
  useEffect(() => {
    if (playerMode !== 'interactive' || !isPlaying || isMuted) {
      return;
    }
    if (!activeChapterTiming || !activeChapter) return;

    const pastAudioStart = currentSec >= activeChapterTiming.audioStartSec;
    if (!pastAudioStart) return;

    if (lastSpokenChapterRef.current === activeChapter.id) return;
    lastSpokenChapterRef.current = activeChapter.id;

    const studioAudio = audioByChapter[activeChapter.id];
    if (studioAudio) {
      if (!audioElemRef.current) {
        audioElemRef.current = new Audio();
      }
      const el = audioElemRef.current;
      el.src = studioAudio.audioUrl;
      const offset = Math.max(0, currentSec - activeChapterTiming.audioStartSec);
      el.currentTime = Math.min(offset, Math.max(0, studioAudio.durationSec - 0.1));
      el.muted = isMuted;
      el.play().catch(() => {
        // Ignore browser autoplay restrictions if triggered programmatically
      });
    } else if (
      useBrowserSpeech &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window
    ) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(activeChapter.script);
      utterance.rate = 0.96;
      utterance.pitch = 1.0;
      window.speechSynthesis.speak(utterance);
    }
  }, [
    playerMode,
    isPlaying,
    isMuted,
    currentSec,
    activeChapterTiming,
    activeChapter,
    audioByChapter,
    useBrowserSpeech,
  ]);

  // Playback animation loop for Interactive Stage
  useEffect(() => {
    if (playerMode !== 'interactive' || !isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastTickRef.current = null;
      return;
    }

    const tick = (now: number) => {
      if (lastTickRef.current === null) {
        lastTickRef.current = now;
      }
      const deltaSec = (now - lastTickRef.current) / 1000;
      lastTickRef.current = now;

      setCurrentSec((prev) => {
        const next = prev + deltaSec;
        if (next >= totalDurationSec) {
          setIsPlaying(false);
          stopAudioPlayback();
          return totalDurationSec;
        }
        return next;
      });

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [playerMode, isPlaying, totalDurationSec]);

  useEffect(() => {
    return () => stopAudioPlayback();
  }, []);

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      stopAudioPlayback();
    } else {
      if (currentSec >= totalDurationSec - 0.2) {
        setCurrentSec(0);
      }
      lastSpokenChapterRef.current = null;
      setIsPlaying(true);
    }
  };

  const handleSeek = (sec: number) => {
    const clamped = Math.max(0, Math.min(totalDurationSec, sec));
    stopAudioPlayback();
    setCurrentSec(clamped);
  };

  const handleJumpToChapter = (chapterIndex: number) => {
    const clampedIdx = Math.max(0, Math.min(chapterTimings.length - 1, chapterIndex));
    const timing = chapterTimings[clampedIdx];
    if (timing) {
      setPlayerMode('interactive');
      stopAudioPlayback();
      setCurrentSec(timing.startSec);
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (audioElemRef.current) {
      audioElemRef.current.muted = nextMuted;
    }
    if (nextMuted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const synthesizedCount = Object.keys(audioByChapter).length;

  return (
    <div className="space-y-6">
      {/* Studio summary header strip */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50 text-balance">
            SELL SMART AI Walkthrough Production
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-400 tabular-nums">
            <span>{chapters.length} chapters</span>
            <span aria-hidden="true">·</span>
            <span>{slideTimings.length} aligned screens</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-emerald-400">
              Total runtime {formatTimecode(totalDurationSec)}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {synthesizedCount}/{chapters.length} Gemini MP3s ready
            </span>
            {renderedVideo && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-slate-200">
                  MP4 {(renderedVideo.sizeBytes / (1024 * 1024)).toFixed(2)} MB
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="inline-flex items-center p-1 bg-slate-900 border border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setPlayerMode('interactive')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                playerMode === 'interactive'
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <MonitorPlay className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Interactive Stage</span>
            </button>
            <button
              type="button"
              onClick={() => setPlayerMode('mp4')}
              disabled={!renderedVideo}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                playerMode === 'mp4'
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Film className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Rendered MP4</span>
            </button>
          </div>

          {renderedVideo && (
            <a
              href={renderedVideo.downloadVideoUrl}
              download="sell-smart-ai-walkthrough.mp4"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span>Download MP4 ({(renderedVideo.sizeBytes / (1024 * 1024)).toFixed(2)} MB)</span>
            </a>
          )}
        </div>
      </div>

      {/* Main 2-column Studio Stage + Synchronized Chapter Rail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Video Stage & Timeline */}
        <div className="lg:col-span-8 flex flex-col bg-[#0B111E] border border-slate-800 rounded-xl overflow-hidden">
          {playerMode === 'mp4' && renderedVideo ? (
            <div className="relative aspect-video bg-[#060A13] flex items-center justify-center">
              <video
                key={renderedVideo.videoUrl}
                src={renderedVideo.videoUrl}
                controls
                playsInline
                className="w-full h-full object-contain bg-[#060A13]"
              />
            </div>
          ) : (
            <>
              {/* 16:9 Interactive Synchronized Stage */}
              <div className="relative aspect-video bg-[#060A13] overflow-hidden select-none">
                {activeSlide && !imgErrorIds[activeSlide.slideId] ? (
                  <img
                    key={activeSlide.slideId}
                    src={activeSlide.imagePath}
                    alt={activeSlide.label}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setImgErrorIds((prev) => ({ ...prev, [activeSlide.slideId]: true }))
                    }
                    className={`w-full h-full object-contain transition-opacity duration-300 ${
                      activeSlide.isClosingCard ? 'opacity-30' : 'opacity-100'
                    }`}
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-slate-950 text-slate-400 p-8 text-center">
                    <ImageIcon className="w-10 h-10 mb-3 text-slate-600" aria-hidden="true" />
                    <p className="text-sm font-medium text-slate-200">{activeSlide?.label}</p>
                    <p className="text-xs text-slate-500 mt-1">{activeSlide?.imagePath}</p>
                  </div>
                )}

                {/* Closing 15-Day Trial Invitation Overlay */}
                {activeSlide?.isClosingCard && (
                  <div className="absolute inset-0 flex items-center justify-center p-6">
                    <div className="max-w-xl w-full bg-[#090F1D]/95 border border-emerald-500/50 rounded-xl p-6 sm:p-8 text-center shadow-2xl">
                      <p className="text-xs font-mono uppercase tracking-wider text-emerald-400">
                        SELL SMART AI · AryameshDigiSphere
                      </p>
                      <h2 className="mt-2 font-display text-xl sm:text-2xl font-bold text-slate-50 text-balance">
                        Start Your 15-Day Trial Today
                      </h2>
                      <p className="mt-3 text-sm sm:text-base text-slate-200 leading-relaxed">
                        {activeSlide.script}
                      </p>
                      <div className="mt-5 pt-4 border-t border-slate-800 flex flex-wrap items-center justify-center gap-3 text-xs text-slate-400">
                        <span>sellsmart.aryameshdigisphere.online</span>
                        <span aria-hidden="true">·</span>
                        <span>support@aryameshdigisphere.online</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Bottom Measured Contrast Scrim & Synchronized Caption */}
                {!activeSlide?.isClosingCard && activeSlide?.chapterId === '00-landing' && (
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#060A13]/95 via-[#060A13]/85 to-transparent pt-10 pb-5 px-6 text-center">
                    <p className="mx-auto text-sm sm:text-base text-slate-50 font-medium leading-snug max-w-3xl">
                      {activeChapter?.script}
                    </p>
                  </div>
                )}

                {!activeSlide?.isClosingCard && activeSlide?.chapterId !== '00-landing' && (
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#060A13]/95 via-[#060A13]/85 to-transparent pt-10 pb-4 px-5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-400 font-medium">
                      <span className="font-mono tabular-nums">
                        {activeChapter?.indexLabel}. {activeChapter?.title}
                      </span>
                      <span aria-hidden="true" className="text-slate-600">
                        /
                      </span>
                      <span className="text-slate-300">{activeSlide?.label}</span>
                      <span aria-hidden="true" className="text-slate-600">
                        ·
                      </span>
                      <span className="font-mono text-slate-400">{activeChapter?.mp3Filename}</span>
                    </div>
                    <p className="mt-1 text-sm sm:text-base text-slate-50 font-medium leading-snug max-w-3xl">
                      {activeChapter?.script}
                    </p>
                  </div>
                )}
              </div>

              {/* Scrubber & Transport Controls */}
              <div className="p-4 sm:p-5 border-t border-slate-800 space-y-4">
                {/* Chapter Segment Scrubber */}
                <div className="space-y-1.5">
                  <div
                    role="slider"
                    tabIndex={0}
                    aria-label="Walkthrough timeline scrubber"
                    aria-valuemin={0}
                    aria-valuemax={Math.round(totalDurationSec)}
                    aria-valuenow={Math.round(currentSec)}
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                      handleSeek(ratio * totalDurationSec);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowRight') handleSeek(currentSec + 5);
                      if (e.key === 'ArrowLeft') handleSeek(currentSec - 5);
                    }}
                    className="relative h-3 bg-slate-900 rounded cursor-pointer overflow-hidden flex gap-px border border-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                  >
                    {chapterTimings.map((ct) => {
                      const widthPct = (ct.durationSec / totalDurationSec) * 100;
                      const isDone = currentSec >= ct.endSec;
                      const isCurr = currentSec >= ct.startSec && currentSec < ct.endSec;
                      const insidePct = isCurr
                        ? ((currentSec - ct.startSec) / ct.durationSec) * 100
                        : 0;
                      return (
                        <div
                          key={ct.chapterId}
                          style={{ width: `${widthPct}%` }}
                          className="relative h-full bg-slate-800/80 overflow-hidden"
                        >
                          <div
                            className="h-full bg-emerald-500 transition-[width] duration-75"
                            style={{ width: isDone ? '100%' : isCurr ? `${insidePct}%` : '0%' }}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between text-xs font-mono text-slate-400 tabular-nums">
                    <span>{formatTimecode(currentSec)}</span>
                    <span>Target 02:00 – 03:00 · Total {formatTimecode(totalDurationSec)}</span>
                  </div>
                </div>

                {/* Transport Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleTogglePlay}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold whitespace-nowrap transition-colors"
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Play Walkthrough</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleJumpToChapter(activeChapterIndex - 1)}
                      aria-label="Previous chapter"
                      className="p-2 rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300 transition-colors"
                    >
                      <SkipBack className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleJumpToChapter(activeChapterIndex + 1)}
                      aria-label="Next chapter"
                      className="p-2 rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300 transition-colors"
                    >
                      <SkipForward className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleJumpToChapter(0)}
                      aria-label="Restart from landing page"
                      title="Restart from Landing Page"
                      className="p-2 rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300 transition-colors"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleMute}
                      aria-label={isMuted ? 'Unmute narration' : 'Mute narration'}
                      className="p-2 rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300 transition-colors"
                    >
                      {isMuted ? (
                        <VolumeX className="w-4 h-4 text-amber-400" aria-hidden="true" />
                      ) : (
                        <Volume2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                    {synthesizedCount === chapters.length ? (
                      <span className="text-emerald-400 font-medium">
                        Playing Gemini Studio Voiceovers
                      </span>
                    ) : (
                      <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={useBrowserSpeech}
                          onChange={(e) => setUseBrowserSpeech(e.target.checked)}
                          className="accent-emerald-500 rounded"
                        />
                        <span>Browser voice preview</span>
                      </label>
                    )}
                    <button
                      type="button"
                      onClick={onRenderVideo}
                      disabled={isRendering}
                      className="text-emerald-400 hover:text-emerald-300 font-medium underline underline-offset-4 disabled:opacity-50"
                    >
                      {renderedVideo ? 'Re-render MP4' : 'Synthesize & Render MP4'}
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right: Synchronized Chapter Rail */}
        <aside className="lg:col-span-4 bg-[#0B111E] border border-slate-800 rounded-xl flex flex-col max-h-[620px]">
          <div className="px-4 py-3.5 border-b border-slate-800 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-100">
              Synchronized Chapters
            </h2>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {chapters.length} cues
            </span>
          </div>

          <div className="divide-y divide-slate-800/70 overflow-y-auto flex-1">
            {chapters.map((ch, idx) => {
              const ct = chapterTimings[idx];
              const isCurrent = activeChapter?.id === ch.id;
              const hasMp3 = Boolean(audioByChapter[ch.id]);
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => handleJumpToChapter(idx)}
                  className={`w-full text-left px-4 py-3 transition-colors flex items-start justify-between gap-3 ${
                    isCurrent
                      ? 'bg-emerald-500/10'
                      : 'hover:bg-slate-900/80'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span
                        className={`font-mono tabular-nums font-semibold ${
                          isCurrent ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      >
                        {ch.indexLabel}
                      </span>
                      <span
                        className={`font-medium truncate ${
                          isCurrent ? 'text-slate-50' : 'text-slate-200'
                        }`}
                      >
                        {ch.title}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                      <span className="font-mono">{ch.mp3Filename}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {ch.slides.length} {ch.slides.length === 1 ? 'screen' : 'screens'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={hasMp3 ? 'text-emerald-400' : 'text-slate-500'}>
                        {hasMp3 ? 'MP3 Ready' : 'Draft'}
                      </span>
                    </div>
                  </div>
                  {ct && (
                    <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0 pt-0.5">
                      {formatTimecode(ct.startSec)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}
