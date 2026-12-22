/**
 * Browser-safe audio normalization & WAV encoding helpers.
 * Handles:
 *  - Passthrough of valid RIFF/WAVE blobs
 *  - Wrapping raw 16-bit little-endian PCM buffers into a standard WAV container
 *  - Decoding compressed audio (MP3/OGG/WebM/FLAC) via Web Audio API and exporting 16-bit mono WAV
 */

export function pcm16ToWavBlob(
  pcmBytes: ArrayBuffer,
  sampleRate = 16000,
  numChannels = 1
): Blob {
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataLength = pcmBytes.byteLength;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // AudioFormat = 1 (PCM)
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // BitsPerSample
  writeString(36, 'data');
  view.setUint32(40, dataLength, true);

  new Uint8Array(buffer, 44).set(new Uint8Array(pcmBytes));
  return new Blob([buffer], { type: 'audio/wav' });
}

function audioBufferToWavBlob(audioBuffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, Math.max(1, audioBuffer.numberOfChannels));
  const sampleRate = audioBuffer.sampleRate;
  const length = audioBuffer.length;
  const interleaved = new Int16Array(length * numChannels);

  for (let i = 0; i < length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, audioBuffer.getChannelData(ch)[i] ?? 0));
      interleaved[i * numChannels + ch] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
    }
  }

  return pcm16ToWavBlob(interleaved.buffer, sampleRate, numChannels);
}

/**
 * Checks if a buffer starts with the RIFF/WAVE header.
 */
function hasWavHeader(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 12) return false;
  const v = new Uint8Array(buffer, 0, 12);
  const riff = String.fromCharCode(v[0], v[1], v[2], v[3]);
  const wave = String.fromCharCode(v[8], v[9], v[10], v[11]);
  return riff === 'RIFF' && wave === 'WAVE';
}

/**
 * Normalizes any server TTS audio blob into a clean playable WAV blob for both
 * browser playback and reliable "Download WAV" export.
 */
export async function normalizeBlobToWav(
  blob: Blob,
  mimeType: string,
  sampleRate = 16000
): Promise<{ blob: Blob; mimeType: string; sampleRate: number }> {
  const lower = mimeType.toLowerCase();
  const raw = await blob.arrayBuffer();

  // Already a valid WAV file
  if (lower.includes('wav') || hasWavHeader(raw)) {
    return {
      blob: new Blob([raw], { type: 'audio/wav' }),
      mimeType: 'audio/wav',
      sampleRate,
    };
  }

  // Raw PCM16 linear buffer
  if (lower.includes('pcm') || lower.includes('raw') || lower.includes('octet-stream')) {
    return {
      blob: pcm16ToWavBlob(raw, sampleRate, 1),
      mimeType: 'audio/wav',
      sampleRate,
    };
  }

  // Compressed format (MP3, OGG, FLAC, WebM) -> decode and re-encode to standard WAV
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

  if (AudioCtx) {
    const ctx = new AudioCtx();
    try {
      const decoded = await ctx.decodeAudioData(raw.slice(0));
      const wavBlob = audioBufferToWavBlob(decoded);
      return { blob: wavBlob, mimeType: 'audio/wav', sampleRate: decoded.sampleRate };
    } catch {
      // If decoding fails, return the original playable blob unchanged
      return { blob, mimeType: mimeType || blob.type || 'audio/mpeg', sampleRate };
    } finally {
      void ctx.close().catch(() => undefined);
    }
  }

  return { blob, mimeType: mimeType || blob.type || 'audio/mpeg', sampleRate };
}
