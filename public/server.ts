import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import JSZip from 'jszip';
import { GoogleGenAI } from '@google/genai';
import {
  INITIAL_WALKTHROUGH_CHAPTERS,
  DEFAULT_VOICEOVER_STYLE,
  computeTimelineSchedule,
  type WalkthroughChapter,
} from './src/data/walkthroughChapters.ts';

const execFileAsync = promisify(execFile);

const PORT = Number(process.env.PORT || 3000);
const WORKSPACE_ROOT = process.cwd();
const ASSETS_PUBLIC_DIR = path.join(WORKSPACE_ROOT, 'public');
const STUDIO_CACHE_ROOT = '/tmp/sellsmart-studio';

const FONT_REGULAR = '/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf';
const FONT_BOLD = '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf';

fs.mkdirSync(STUDIO_CACHE_ROOT, { recursive: true });

let preferredTtsMode: 'full' | 'alpha' | 'plain' = 'full';

function getGeminiClient(apiVersion?: string): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Add your Gemini API key in Settings > Secrets to generate studio voiceovers.'
    ) as Error & { statusCode?: number; code?: string };
    err.statusCode = 400;
    err.code = 'MISSING_API_KEY';
    throw err;
  }

  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      ...(apiVersion ? { apiVersion } : {}),
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sanitizeId(raw: string, fallback = 'default'): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '');
  return cleaned.length > 0 ? cleaned.slice(0, 64) : fallback;
}

function sanitizeMp3Filename(raw: string): string {
  const base = path.basename(String(raw || '').trim()).replace(/[^a-zA-Z0-9._-]/g, '');
  if (!base.endsWith('.mp3')) {
    return `${base || 'chapter'}.mp3`;
  }
  return base;
}

function getSessionPaths(sessionId: string) {
  const safeSession = sanitizeId(sessionId, 'default');
  const baseDir = path.join(STUDIO_CACHE_ROOT, safeSession);
  const audioDir = path.join(baseDir, 'audio');
  const buildDir = path.join(baseDir, 'build');
  fs.mkdirSync(audioDir, { recursive: true });
  fs.mkdirSync(buildDir, { recursive: true });
  return {
    safeSession,
    baseDir,
    audioDir,
    buildDir,
    videoPath: path.join(baseDir, 'sell-smart-ai-walkthrough.mp4'),
  };
}

async function probeAudioDuration(filePath: string): Promise<number> {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'format=duration',
    '-of',
    'default=noprint_wrappers=1:nokey=1',
    filePath,
  ]);
  const parsed = Number.parseFloat(stdout.trim());
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 5.0;
}

function wrapText(text: string, maxCharsPerLine: number): string {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxCharsPerLine) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.join('\n');
}

function parseGeminiError(err: unknown): { status: number; code: string; message: string } {
  const e = err as { statusCode?: number; status?: number; code?: string; message?: string };
  const rawMessage = e?.message || 'Gemini TTS request failed.';
  const status = e?.statusCode || e?.status || 500;

  if (rawMessage.includes('PERMISSION_DENIED') || status === 403) {
    return {
      status: 403,
      code: 'PERMISSION_DENIED',
      message: 'Permission denied by Gemini API. Check your API key in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('API_KEY_INVALID') || e?.code === 'MISSING_API_KEY') {
    return {
      status: 400,
      code: e?.code || 'API_KEY_INVALID',
      message: rawMessage,
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || status === 429) {
    return {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      message: 'Gemini API rate limit or quota reached. Please retry shortly or verify billing in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('NOT_FOUND') || status === 404) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: rawMessage,
    };
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    code: e?.code || 'TTS_ERROR',
    message: rawMessage,
  };
}

async function synthesizeChapterMp3(params: {
  sessionId: string;
  chapterId: string;
  mp3Filename: string;
  text: string;
  voiceName: string;
  style: string;
  force?: boolean;
}): Promise<{
  mp3Path: string;
  mp3Filename: string;
  durationSec: number;
  sizeBytes: number;
  cached: boolean;
}> {
  const { audioDir, buildDir, safeSession } = getSessionPaths(params.sessionId);
  const safeFilename = sanitizeMp3Filename(params.mp3Filename);
  const mp3Path = path.join(audioDir, safeFilename);
  const metaPath = path.join(audioDir, `${safeFilename}.json`);

  const normalizeSpoken = (s: string) =>
    s
      .trim()
      .replace(/\s*,\s*/g, ', ')
      .replace(/[.!?]+$/, '')
      .replace(/\s+/g, ' ');

  const signature = JSON.stringify({
    text: normalizeSpoken(params.text),
    voiceName: params.voiceName,
    style: params.style,
  });

  if (!params.force && fs.existsSync(mp3Path) && fs.existsSync(metaPath)) {
    try {
      const existingMeta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
      const existingParsed = JSON.parse(existingMeta.signature || '{}');
      const existingNormalized = JSON.stringify({
        text: normalizeSpoken(String(existingParsed.text || '')),
        voiceName: existingParsed.voiceName,
        style: existingParsed.style,
      });
      if (existingMeta.signature === signature || existingNormalized === signature) {
        const stat = fs.statSync(mp3Path);
        return {
          mp3Path,
          mp3Filename: safeFilename,
          durationSec: Number(existingMeta.durationSec),
          sizeBytes: stat.size,
          cached: true,
        };
      }
    } catch {
      // Regenerate if metadata is invalid
    }
  }

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const fullContents = [
    {
      role: 'user' as const,
      parts: [
        {
          text: params.text.trim(),
          speechMetadata: {
            style: params.style || DEFAULT_VOICEOVER_STYLE,
          },
        },
      ],
    },
  ];
  const fullConfig = {
    responseModalities: ['AUDIO'],
    speechConfig: {
      voiceConfig: {
        prebuiltVoiceConfig: {
          voiceName: params.voiceName || 'Kore',
        },
      },
    },
  };

  async function callWithMode(mode: 'full' | 'alpha' | 'plain') {
    if (mode === 'full') {
      const ai = getGeminiClient();
      return ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: fullContents,
        config: fullConfig,
      });
    }
    if (mode === 'alpha') {
      const aiAlpha = getGeminiClient('v1alpha');
      return aiAlpha.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: fullContents,
        config: fullConfig,
      });
    }
    const aiPlain = getGeminiClient('v1beta');
    return aiPlain.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: `Speak with a ${params.style || DEFAULT_VOICEOVER_STYLE} tone: ${params.text.trim()}`,
      config: {
        responseModalities: ['AUDIO'],
      },
    });
  }

  let response;
  const maxAttempts = 5;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const modesToTry: ('full' | 'alpha' | 'plain')[] =
        preferredTtsMode === 'plain'
          ? ['plain']
          : preferredTtsMode === 'alpha'
          ? ['alpha', 'plain']
          : ['full', 'alpha', 'plain'];

      let lastFieldErr: unknown = null;
      for (const mode of modesToTry) {
        try {
          response = await callWithMode(mode);
          preferredTtsMode = mode;
          lastFieldErr = null;
          break;
        } catch (err) {
          const msg = (err as Error)?.message || '';
          if (msg.includes('Cannot find field') || msg.includes('INVALID_ARGUMENT')) {
            lastFieldErr = err;
            continue;
          }
          throw err;
        }
      }
      if (!response && lastFieldErr) {
        throw lastFieldErr;
      }
      break;
    } catch (err) {
      const msg = (err as Error)?.message || '';
      const isRateLimit = msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429');
      if (isRateLimit && attempt < maxAttempts - 1) {
        await sleep(3000 * Math.pow(2, attempt));
        continue;
      }
      throw err;
    }
  }

  const base64Audio = response?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error(`No audio data returned for ${safeFilename}.`);
  }

  const wavBuffer = Buffer.from(base64Audio, 'base64');
  const tmpWavPath = path.join(buildDir, `${safeSession}-${sanitizeId(params.chapterId)}.wav`);
  fs.writeFileSync(tmpWavPath, wavBuffer);

  await execFileAsync('ffmpeg', [
    '-y',
    '-i',
    tmpWavPath,
    '-vn',
    '-ar',
    '24000',
    '-ac',
    '1',
    '-codec:a',
    'libmp3lame',
    '-b:a',
    '96k',
    mp3Path,
  ]);

  if (fs.existsSync(tmpWavPath)) {
    fs.unlinkSync(tmpWavPath);
  }

  const durationSec = await probeAudioDuration(mp3Path);
  const stat = fs.statSync(mp3Path);

  fs.writeFileSync(
    metaPath,
    JSON.stringify({
      signature,
      durationSec,
      chapterId: params.chapterId,
      mp3Filename: safeFilename,
    })
  );

  return {
    mp3Path,
    mp3Filename: safeFilename,
    durationSec,
    sizeBytes: stat.size,
    cached: false,
  };
}

function resolveScreenshotDiskPath(imagePath: string): string {
  const cleanRel = imagePath.replace(/^\/+/, '');
  const resolved = path.resolve(ASSETS_PUBLIC_DIR, cleanRel);
  if (!resolved.startsWith(ASSETS_PUBLIC_DIR) || !fs.existsSync(resolved)) {
    throw new Error(`Screenshot asset not found: ${imagePath}`);
  }
  return resolved;
}

async function runBatch<T, R>(items: T[], concurrency: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let idx = 0;

  async function next() {
    while (idx < items.length) {
      const current = idx++;
      results[current] = await worker(items[current]);
    }
  }

  const runners = Array.from({ length: Math.min(concurrency, items.length) }, () => next());
  await Promise.all(runners);
  return results;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', async (_req, res) => {
    const hasGeminiKey = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim() !== 'MY_GEMINI_API_KEY'
    );
    let ffmpegAvailable = false;
    try {
      await execFileAsync('ffmpeg', ['-version']);
      ffmpegAvailable = true;
    } catch {
      ffmpegAvailable = false;
    }

    res.json({
      ok: true,
      hasGeminiKey,
      ffmpegAvailable,
      defaultChaptersCount: INITIAL_WALKTHROUGH_CHAPTERS.length,
    });
  });

  app.get('/api/session/:sessionId/status', (req, res) => {
    const { safeSession, audioDir, videoPath } = getSessionPaths(req.params.sessionId);
    const audioFiles: Record<string, { durationSec: number; sizeBytes: number; audioUrl: string }> = {};

    for (const file of fs.readdirSync(audioDir)) {
      if (file.endsWith('.mp3')) {
        const full = path.join(audioDir, file);
        const metaFile = `${full}.json`;
        let durationSec = 5.0;
        let chapterId = file.replace(/\.mp3$/, '');
        if (fs.existsSync(metaFile)) {
          try {
            const parsed = JSON.parse(fs.readFileSync(metaFile, 'utf-8'));
            durationSec = Number(parsed.durationSec) || 5.0;
            chapterId = parsed.chapterId || chapterId;
          } catch {
            // ignore
          }
        }
        const stat = fs.statSync(full);
        audioFiles[chapterId] = {
          durationSec,
          sizeBytes: stat.size,
          audioUrl: `/api/media/${safeSession}/audio/${encodeURIComponent(file)}`,
        };
      }
    }

    let videoInfo: { videoUrl: string; sizeBytes: number } | null = null;
    if (fs.existsSync(videoPath)) {
      const stat = fs.statSync(videoPath);
      videoInfo = {
        videoUrl: `/api/media/${safeSession}/video/sell-smart-ai-walkthrough.mp4`,
        sizeBytes: stat.size,
      };
    }

    res.json({
      sessionId: safeSession,
      audioFiles,
      videoInfo,
    });
  });

  app.post('/api/tts/chapter', async (req, res) => {
    try {
      const {
        sessionId = 'default',
        chapterId,
        mp3Filename,
        text,
        voiceName = 'Kore',
        style = DEFAULT_VOICEOVER_STYLE,
        force = false,
      } = req.body || {};

      if (!chapterId || !text || !mp3Filename) {
        return res.status(400).json({ error: 'chapterId, mp3Filename, and text are required.' });
      }

      const result = await synthesizeChapterMp3({
        sessionId,
        chapterId,
        mp3Filename,
        text,
        voiceName,
        style,
        force,
      });

      const safeSession = sanitizeId(sessionId, 'default');
      res.json({
        chapterId,
        mp3Filename: result.mp3Filename,
        durationSec: result.durationSec,
        sizeBytes: result.sizeBytes,
        cached: result.cached,
        audioUrl: `/api/media/${safeSession}/audio/${encodeURIComponent(result.mp3Filename)}?v=${Date.now()}`,
      });
    } catch (err) {
      const parsed = parseGeminiError(err);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  app.post('/api/render/video', async (req, res) => {
    try {
      const {
        sessionId = 'default',
        targetDurationSec = 148,
        voiceName = 'Kore',
        style = DEFAULT_VOICEOVER_STYLE,
        resolution = '720p',
        burnCaptions = true,
        chapters: inputChapters,
        forceTts = false,
      } = req.body || {};

      const chapters: WalkthroughChapter[] =
        Array.isArray(inputChapters) && inputChapters.length > 0
          ? inputChapters
          : INITIAL_WALKTHROUGH_CHAPTERS;

      const { safeSession, buildDir, videoPath } = getSessionPaths(sessionId);

      // 1. Synthesize all chapter MP3s via Gemini TTS sequentially to respect RPM limits
      const audioResults = [];
      for (const ch of chapters) {
        const resTts = await synthesizeChapterMp3({
          sessionId: safeSession,
          chapterId: ch.id,
          mp3Filename: ch.mp3Filename,
          text: ch.script,
          voiceName,
          style,
          force: forceTts,
        });
        audioResults.push({ chapterId: ch.id, ...resTts });
        if (!resTts.cached) {
          await new Promise((r) => setTimeout(r, 450));
        }
      }

      const measuredDurations: Record<string, number> = {};
      const audioByChapter: Record<
        string,
        { mp3Path: string; mp3Filename: string; durationSec: number; sizeBytes: number }
      > = {};

      for (const item of audioResults) {
        measuredDurations[item.chapterId] = item.durationSec;
        audioByChapter[item.chapterId] = item;
      }

      // 2. Compute exact synchronized timeline between 120s and 180s
      const schedule = computeTimelineSchedule(chapters, Number(targetDurationSec), measuredDurations);

      // 3. Mix chapter MP3s onto a single continuous AAC soundtrack aligned to chapter audioStartSec
      const mixedAudioPath = path.join(buildDir, 'mixed-narration.m4a');
      const audioInputs: string[] = [];
      const audioFilterParts: string[] = [];

      schedule.chapterTimings.forEach((ct, index) => {
        const info = audioByChapter[ct.chapterId];
        audioInputs.push('-i', info.mp3Path);
        const delayMs = Math.max(0, Math.round(ct.audioStartSec * 1000));
        audioFilterParts.push(`[${index}:a]adelay=${delayMs}|${delayMs},aresample=24000[a${index}]`);
      });

      const mixLabels = schedule.chapterTimings.map((_, idx) => `[a${idx}]`).join('');
      const audioBitrate = resolution === '1080p' ? '96k' : resolution === '540p' ? '48k' : '64k';
      const audioFilterComplex = `${audioFilterParts.join(';')};${mixLabels}amix=inputs=${schedule.chapterTimings.length}:duration=longest:normalize=0,apad=whole_dur=${schedule.totalDurationSec}[aout]`;

      await execFileAsync('ffmpeg', [
        '-y',
        ...audioInputs,
        '-filter_complex',
        audioFilterComplex,
        '-map',
        '[aout]',
        '-t',
        String(schedule.totalDurationSec),
        '-ac',
        '1',
        '-ar',
        '24000',
        '-c:a',
        'aac',
        '-b:a',
        audioBitrate,
        mixedAudioPath,
      ]);

      // 4. Render each aligned slide segment to a crisp MP4 chunk
      const width = resolution === '1080p' ? 1920 : resolution === '540p' ? 960 : 1280;
      const height = resolution === '1080p' ? 1080 : resolution === '540p' ? 540 : 720;
      const fps = resolution === '540p' ? 10 : 12;
      const crf = resolution === '540p' ? '28' : '27';

      const segmentPaths = await runBatch(
        schedule.slideTimings.map((st, idx) => ({ st, idx })),
        3,
        async ({ st, idx }) => {
          const diskImg = resolveScreenshotDiskPath(st.imagePath);
          const segOut = path.join(buildDir, `seg-${String(idx).padStart(2, '0')}.mp4`);

          const fadeOutStart = Math.max(0.2, Number((st.durationSec - 0.25).toFixed(2)));
          const filters: string[] = [
            `scale=${width}:${height}:force_original_aspect_ratio=decrease`,
            `pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=#060A13`,
            `setsar=1`,
          ];

          if (st.chapterId === '00-landing' && fs.existsSync(FONT_REGULAR)) {
            const barH = Math.round(height * 0.125);
            const barY = height - barH;
            filters.push(`drawbox=x=0:y=${barY}:w=iw:h=${barH}:color=#060A13@0.92:t=fill`);
            filters.push(`drawbox=x=0:y=${barY}:w=iw:h=1:color=#10B981@0.65:t=fill`);

            const landingTextFile = path.join(buildDir, `landing-text-${idx}.txt`);
            fs.writeFileSync(landingTextFile, wrapText(st.script, 76));

            const landingSize = Math.round(height * 0.027);
            filters.push(
              `drawtext=fontfile=${FONT_REGULAR}:textfile=${landingTextFile}:fontcolor=#F8FAFC:fontsize=${landingSize}:line_spacing=6:x=(w-text_w)/2:y=${barY + Math.round(barH * 0.22)}`
            );
          } else if (st.isClosingCard) {
            // Subtle dark tint over landing page so closing invitation stands out
            filters.push(`drawbox=x=0:y=0:w=iw:h=ih:color=#060A13@0.68:t=fill`);

            const cardW = Math.round(width * 0.78);
            const cardH = Math.round(height * 0.44);
            const cardX = Math.round((width - cardW) / 2);
            const cardY = Math.round((height - cardH) / 2);
            filters.push(`drawbox=x=${cardX}:y=${cardY}:w=${cardW}:h=${cardH}:color=#0B1220@0.95:t=fill`);
            filters.push(`drawbox=x=${cardX}:y=${cardY}:w=${cardW}:h=${cardH}:color=#10B981@0.65:t=2`);

            const titleFile = path.join(buildDir, `close-title-${idx}.txt`);
            const bodyFile = path.join(buildDir, `close-body-${idx}.txt`);
            const footerFile = path.join(buildDir, `close-foot-${idx}.txt`);

            fs.writeFileSync(titleFile, 'Start Your 15-Day Trial of SELL SMART AI');
            fs.writeFileSync(bodyFile, wrapText(st.script, 58));
            fs.writeFileSync(
              footerFile,
              'sellsmart.aryameshdigisphere.online  |  support@aryameshdigisphere.online'
            );

            const titleSize = Math.round(height * 0.044);
            const bodySize = Math.round(height * 0.032);
            const footSize = Math.round(height * 0.024);

            if (fs.existsSync(FONT_BOLD) && fs.existsSync(FONT_REGULAR)) {
              filters.push(
                `drawtext=fontfile=${FONT_BOLD}:textfile=${titleFile}:fontcolor=#10B981:fontsize=${titleSize}:x=(w-text_w)/2:y=${cardY + Math.round(cardH * 0.16)}`
              );
              filters.push(
                `drawtext=fontfile=${FONT_REGULAR}:textfile=${bodyFile}:fontcolor=#F1F5F9:fontsize=${bodySize}:line_spacing=10:x=(w-text_w)/2:y=${cardY + Math.round(cardH * 0.39)}`
              );
              filters.push(
                `drawtext=fontfile=${FONT_REGULAR}:textfile=${footerFile}:fontcolor=#94A3B8:fontsize=${footSize}:x=(w-text_w)/2:y=${cardY + Math.round(cardH * 0.79)}`
              );
            }
          } else if (burnCaptions && fs.existsSync(FONT_BOLD) && fs.existsSync(FONT_REGULAR)) {
            const barH = Math.round(height * 0.115);
            const barY = height - barH;
            filters.push(`drawbox=x=0:y=${barY}:w=iw:h=${barH}:color=#060A13@0.88:t=fill`);
            filters.push(`drawbox=x=0:y=${barY}:w=iw:h=1:color=#1E293B@0.9:t=fill`);

            const labelFile = path.join(buildDir, `cap-label-${idx}.txt`);
            const textFile = path.join(buildDir, `cap-text-${idx}.txt`);
            fs.writeFileSync(labelFile, `${st.chapterTitle}  /  ${st.label}`);
            fs.writeFileSync(textFile, wrapText(st.script, 86));

            const labelSize = Math.round(height * 0.022);
            const capSize = Math.round(height * 0.025);
            const padX = Math.round(width * 0.032);

            filters.push(
              `drawtext=fontfile=${FONT_BOLD}:textfile=${labelFile}:fontcolor=#34D399:fontsize=${labelSize}:x=${padX}:y=${barY + Math.round(barH * 0.16)}`
            );
            filters.push(
              `drawtext=fontfile=${FONT_REGULAR}:textfile=${textFile}:fontcolor=#F8FAFC:fontsize=${capSize}:line_spacing=4:x=${padX}:y=${barY + Math.round(barH * 0.45)}`
            );
          }

          filters.push(`fade=t=in:st=0:d=0.25`);
          filters.push(`fade=t=out:st=${fadeOutStart}:d=0.25`);

          await execFileAsync('ffmpeg', [
            '-y',
            '-loop',
            '1',
            '-framerate',
            String(fps),
            '-t',
            String(st.durationSec),
            '-i',
            diskImg,
            '-vf',
            filters.join(','),
            '-c:v',
            'libx264',
            '-preset',
            'medium',
            '-crf',
            crf,
            '-pix_fmt',
            'yuv420p',
            '-an',
            segOut,
          ]);

          return segOut;
        }
      );

      // 5. Concatenate segments + mux AAC narration into final compact MP4
      const concatListPath = path.join(buildDir, 'concat-list.txt');
      fs.writeFileSync(
        concatListPath,
        segmentPaths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n')
      );

      await execFileAsync('ffmpeg', [
        '-y',
        '-f',
        'concat',
        '-safe',
        '0',
        '-i',
        concatListPath,
        '-i',
        mixedAudioPath,
        '-c:v',
        'copy',
        '-c:a',
        'copy',
        '-movflags',
        '+faststart',
        '-shortest',
        videoPath,
      ]);

      const videoStat = fs.statSync(videoPath);
      const probedVideoDuration = await probeAudioDuration(videoPath);

      const audioManifest = chapters.map((ch) => ({
        chapterId: ch.id,
        mp3Filename: audioByChapter[ch.id].mp3Filename,
        durationSec: audioByChapter[ch.id].durationSec,
        sizeBytes: audioByChapter[ch.id].sizeBytes,
        audioUrl: `/api/media/${safeSession}/audio/${encodeURIComponent(audioByChapter[ch.id].mp3Filename)}?v=${Date.now()}`,
      }));

      res.json({
        sessionId: safeSession,
        videoUrl: `/api/media/${safeSession}/video/sell-smart-ai-walkthrough.mp4?v=${Date.now()}`,
        downloadVideoUrl: `/api/download/video/${safeSession}`,
        downloadAudioPackUrl: `/api/download/audio-pack/${safeSession}`,
        durationSec: probedVideoDuration,
        sizeBytes: videoStat.size,
        chapterTimings: schedule.chapterTimings,
        slideTimings: schedule.slideTimings,
        audioManifest,
      });
    } catch (err) {
      const parsed = parseGeminiError(err);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  app.get('/api/media/:sessionId/:type/:filename', (req, res) => {
    const { audioDir, videoPath } = getSessionPaths(req.params.sessionId);
    const mediaType = req.params.type;
    if (mediaType === 'video') {
      if (!fs.existsSync(videoPath)) {
        return res.status(404).json({ error: 'Video has not been rendered yet.' });
      }
      return res.sendFile(videoPath);
    }
    if (mediaType === 'audio') {
      const safeFile = sanitizeMp3Filename(req.params.filename);
      const target = path.join(audioDir, safeFile);
      if (!fs.existsSync(target)) {
        return res.status(404).json({ error: `Audio file ${safeFile} not found.` });
      }
      return res.sendFile(target);
    }
    return res.status(400).json({ error: 'Invalid media type.' });
  });

  app.get('/api/download/video/:sessionId', (req, res) => {
    const { videoPath } = getSessionPaths(req.params.sessionId);
    if (!fs.existsSync(videoPath)) {
      return res.status(404).json({ error: 'Rendered MP4 not found. Click Render MP4 Video first.' });
    }
    res.download(videoPath, 'sell-smart-ai-walkthrough.mp4');
  });

  app.get('/api/download/audio-pack/:sessionId', async (req, res) => {
    try {
      const { audioDir } = getSessionPaths(req.params.sessionId);
      const files = fs.readdirSync(audioDir).filter((f) => f.endsWith('.mp3')).sort();
      if (files.length === 0) {
        return res.status(404).json({ error: 'No voiceover MP3 files generated yet.' });
      }

      const zip = new JSZip();
      for (const file of files) {
        zip.file(file, fs.readFileSync(path.join(audioDir, file)));
      }
      const zipBuf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="sell-smart-ai-voiceovers.zip"');
      res.send(zipBuf);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(WORKSPACE_ROOT, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SELL SMART AI Walkthrough Studio running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
