/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import {
  DEFAULT_VOICEOVER_STYLE,
  INITIAL_WALKTHROUGH_CHAPTERS,
  computeTimelineSchedule,
  type VoicePersonaId,
  type WalkthroughChapter,
} from './data/walkthroughChapters.ts';
import { TopBar, type StudioTab } from './components/TopBar.tsx';
import {
  WalkthroughPlayerView,
  type GeneratedAudioInfo,
  type RenderedVideoMeta,
} from './components/WalkthroughPlayerView.tsx';
import { StoryboardScriptsView } from './components/StoryboardScriptsView.tsx';
import { VoiceoverTracklistView } from './components/VoiceoverTracklistView.tsx';
import { ExportDeliveryView, type VideoResolution } from './components/ExportDeliveryView.tsx';

const SESSION_ID = 'sell-smart-ai-v1';

export default function App() {
  const [activeTab, setActiveTab] = useState<StudioTab>('player');
  const [chapters, setChapters] = useState<WalkthroughChapter[]>(INITIAL_WALKTHROUGH_CHAPTERS);
  const [targetDurationSec, setTargetDurationSec] = useState<number>(148);
  const [voiceName, setVoiceName] = useState<VoicePersonaId>('Kore');
  const [narrationStyle, setNarrationStyle] = useState<string>(DEFAULT_VOICEOVER_STYLE);
  const [resolution, setResolution] = useState<VideoResolution>('720p');
  const [burnCaptions, setBurnCaptions] = useState<boolean>(true);

  const [audioByChapter, setAudioByChapter] = useState<Record<string, GeneratedAudioInfo>>({});
  const [renderedVideo, setRenderedVideo] = useState<RenderedVideoMeta | null>(null);

  const [synthesizingId, setSynthesizingId] = useState<string | null>(null);
  const [isBatchSynthesizing, setIsBatchSynthesizing] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  // Restore any cached session audio/video on load
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/session/${SESSION_ID}/status`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || cancelled) return;
        if (data.audioFiles) {
          setAudioByChapter(data.audioFiles);
        }
        if (data.videoInfo) {
          setRenderedVideo({
            videoUrl: data.videoInfo.videoUrl,
            downloadVideoUrl: `/api/download/video/${SESSION_ID}`,
            downloadAudioPackUrl: `/api/download/audio-pack/${SESSION_ID}`,
            durationSec: targetDurationSec,
            sizeBytes: data.videoInfo.sizeBytes,
          });
        }
      })
      .catch(() => {
        // Initial status check failure is non-fatal
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const measuredDurations = useMemo(() => {
    const map: Record<string, number> = {};
    for (const [id, info] of Object.entries(audioByChapter)) {
      map[id] = info.durationSec;
    }
    return map;
  }, [audioByChapter]);

  const schedule = useMemo(() => {
    return computeTimelineSchedule(chapters, targetDurationSec, measuredDurations);
  }, [chapters, targetDurationSec, measuredDurations]);

  const handlePreviewMp3 = (url: string) => {
    if (!previewAudioRef.current) {
      previewAudioRef.current = new Audio();
    }
    previewAudioRef.current.pause();
    previewAudioRef.current.src = url;
    previewAudioRef.current.play().catch(() => {
      setErrorBanner('Unable to play audio preview in this browser.');
    });
  };

  const handleSynthesizeChapter = async (chapter: WalkthroughChapter) => {
    setErrorBanner(null);
    setSynthesizingId(chapter.id);
    try {
      const res = await fetch('/api/tts/chapter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: SESSION_ID,
          chapterId: chapter.id,
          mp3Filename: chapter.mp3Filename,
          text: chapter.script,
          voiceName,
          style: narrationStyle,
          force: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Voice synthesis failed.');
      }
      setAudioByChapter((prev) => ({
        ...prev,
        [chapter.id]: {
          durationSec: data.durationSec,
          sizeBytes: data.sizeBytes,
          audioUrl: data.audioUrl,
        },
      }));
    } catch (err) {
      setErrorBanner((err as Error).message);
    } finally {
      setSynthesizingId(null);
    }
  };

  const handleSynthesizeAll = async () => {
    setErrorBanner(null);
    setIsBatchSynthesizing(true);
    try {
      for (const chapter of chapters) {
        setSynthesizingId(chapter.id);
        const res = await fetch('/api/tts/chapter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId: SESSION_ID,
            chapterId: chapter.id,
            mp3Filename: chapter.mp3Filename,
            text: chapter.script,
            voiceName,
            style: narrationStyle,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || `Failed on ${chapter.mp3Filename}`);
        }
        setAudioByChapter((prev) => ({
          ...prev,
          [chapter.id]: {
            durationSec: data.durationSec,
            sizeBytes: data.sizeBytes,
            audioUrl: data.audioUrl,
          },
        }));
      }
    } catch (err) {
      setErrorBanner((err as Error).message);
    } finally {
      setSynthesizingId(null);
      setIsBatchSynthesizing(false);
    }
  };

  const handleRenderVideo = async () => {
    setErrorBanner(null);
    setIsRendering(true);
    try {
      const res = await fetch('/api/render/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: SESSION_ID,
          targetDurationSec,
          voiceName,
          style: narrationStyle,
          resolution,
          burnCaptions,
          chapters,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Video rendering failed.');
      }

      if (Array.isArray(data.audioManifest)) {
        const nextAudio: Record<string, GeneratedAudioInfo> = {};
        for (const item of data.audioManifest) {
          nextAudio[item.chapterId] = {
            durationSec: item.durationSec,
            sizeBytes: item.sizeBytes,
            audioUrl: item.audioUrl,
          };
        }
        setAudioByChapter(nextAudio);
      }

      setRenderedVideo({
        videoUrl: data.videoUrl,
        downloadVideoUrl: data.downloadVideoUrl,
        downloadAudioPackUrl: data.downloadAudioPackUrl,
        durationSec: data.durationSec,
        sizeBytes: data.sizeBytes,
      });
    } catch (err) {
      setErrorBanner((err as Error).message);
    } finally {
      setIsRendering(false);
    }
  };

  const handleUpdateScript = (chapterId: string, script: string) => {
    setChapters((prev) =>
      prev.map((ch) => (ch.id === chapterId ? { ...ch, script } : ch))
    );
  };

  const handleResetAllScripts = () => {
    setChapters(INITIAL_WALKTHROUGH_CHAPTERS);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#060A13] text-slate-100">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isRendering={isRendering}
        onRenderVideo={handleRenderVideo}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-7 space-y-6">
        {errorBanner && (
          <div
            role="alert"
            className="flex items-start justify-between gap-4 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              aria-label="Dismiss error"
              className="text-rose-300 hover:text-white shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {activeTab === 'player' && (
          <WalkthroughPlayerView
            chapters={chapters}
            chapterTimings={schedule.chapterTimings}
            slideTimings={schedule.slideTimings}
            totalDurationSec={schedule.totalDurationSec}
            audioByChapter={audioByChapter}
            renderedVideo={renderedVideo}
            isRendering={isRendering}
            onRenderVideo={handleRenderVideo}
          />
        )}

        {activeTab === 'storyboard' && (
          <StoryboardScriptsView
            chapters={chapters}
            chapterTimings={schedule.chapterTimings}
            totalDurationSec={schedule.totalDurationSec}
            targetDurationSec={targetDurationSec}
            onChangeTargetDuration={setTargetDurationSec}
            voiceName={voiceName}
            onChangeVoiceName={setVoiceName}
            narrationStyle={narrationStyle}
            onChangeNarrationStyle={setNarrationStyle}
            onUpdateScript={handleUpdateScript}
            onResetAllScripts={handleResetAllScripts}
            synthesizingId={synthesizingId}
            onSynthesizeChapter={handleSynthesizeChapter}
            audioByChapter={audioByChapter}
            onPreviewMp3={handlePreviewMp3}
          />
        )}

        {activeTab === 'tracklist' && (
          <VoiceoverTracklistView
            chapters={chapters}
            chapterTimings={schedule.chapterTimings}
            audioByChapter={audioByChapter}
            synthesizingId={synthesizingId}
            isBatchSynthesizing={isBatchSynthesizing}
            onSynthesizeChapter={handleSynthesizeChapter}
            onSynthesizeAll={handleSynthesizeAll}
            onPreviewMp3={handlePreviewMp3}
            sessionId={SESSION_ID}
          />
        )}

        {activeTab === 'export' && (
          <ExportDeliveryView
            chapters={chapters}
            slideTimings={schedule.slideTimings}
            totalDurationSec={schedule.totalDurationSec}
            targetDurationSec={targetDurationSec}
            onChangeTargetDuration={setTargetDurationSec}
            resolution={resolution}
            onChangeResolution={setResolution}
            burnCaptions={burnCaptions}
            onChangeBurnCaptions={setBurnCaptions}
            isRendering={isRendering}
            onRenderVideo={handleRenderVideo}
            renderedVideo={renderedVideo}
          />
        )}
      </main>

      <footer className="border-t border-slate-800/80 py-4 px-6 text-xs text-slate-500">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <span>SELL SMART AI · Operated by AryameshDigiSphere</span>
          <span>15-day trial available at sellsmart.aryameshdigisphere.online</span>
        </div>
      </footer>
    </div>
  );
}
