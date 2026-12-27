/**
 * story-film.js - a story filmed by the browser: the front camera drawn into a canvas with the strip over it
 * (story-band.js), the canvas's stream and the sound (sound.js) into a MediaRecorder.
 *
 *   openCamera    ask for the front camera and the microphone; says in one word why there is none
 *   filmType      the first type this browser can write: mp4 (H.264, AAC), then webm (VP9 or VP8, Opus)
 *   createFilm    draw, record, stop; every track is stopped with it, so that the camera's light goes out
 *
 * The picture is mirrored, as a front camera's is on the iPhone and in every mirror.
 */
import { createBand, cut, storySize } from './story-band.js';

const TYPES = Object.freeze([
  'video/mp4;codecs=avc1.42E028,mp4a.40.2',
  'video/mp4;codecs=avc1.42E01F,mp4a.40.2',
  'video/mp4;codecs=avc1,mp4a.40.2',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/mp4',
  'video/webm',
]);
/** Bits a second: the picture's at 720 px across (a narrower one takes its share), and the sound's. */
const VIDEO_BITS = 4_000_000;
const AUDIO_BITS = 128_000;
const RATE = 30;
/** The recorder hands over what it has this often, ms: a film that ends badly keeps what it had. */
const SLICE_MS = 1000;
/** A recorder that does not say it has stopped is not waited for longer than this, ms. */
const STOP_WAIT_MS = 5000;

/** @returns {string | null} null: this browser writes no film */
export function filmType(Recorder = globalThis.MediaRecorder) {
  if (typeof Recorder?.isTypeSupported !== 'function') return null;
  return TYPES.find((type) => Recorder.isTypeSupported(type)) ?? null;
}

/**
 * What stands in the way of filming before a camera is even asked for: 'insecure' | 'recorder' | 'camera' | null.
 */
export function obstacle(win = globalThis.window) {
  if (win.isSecureContext === false) return 'insecure';
  if (typeof win.navigator.mediaDevices?.getUserMedia !== 'function') return 'camera';
  if (filmType(win.MediaRecorder) === null || typeof win.HTMLCanvasElement.prototype.captureStream !== 'function') return 'recorder';
  return null;
}

/** Stop every track: the camera's light goes out. */
export function release(stream) {
  for (const track of stream?.getTracks() ?? []) track.stop();
}

/**
 * The front camera and the microphone; the camera alone where there is no microphone.
 * @returns {Promise<{ stream: MediaStream, problem: null } | { stream: null, problem: 'camera' | 'refused' | 'busy' }>}
 */
export async function openCamera(win = globalThis.window) {
  const video = { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: RATE, max: RATE } };
  // what is heard is filmed as it is: no gate and no gain made for speech
  const audio = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
  const ask = (wants) => win.navigator.mediaDevices.getUserMedia(wants);
  try {
    return { stream: await ask({ video, audio }).catch((error) => (error?.name === 'NotFoundError' ? ask({ video }) : Promise.reject(error))), problem: null };
  } catch (error) {
    const problem = { NotAllowedError: 'refused', SecurityError: 'refused', NotFoundError: 'camera', OverconstrainedError: 'camera' }[error?.name] ?? 'busy';
    return { stream: null, problem };
  }
}

/**
 * @param {object} options
 * @param {import('../model/store.js').Store} options.store
 * @param {MediaStream} options.stream the camera's
 * @param {HTMLCanvasElement} options.canvas where it is shown, and recorded from
 * @param {HTMLVideoElement} options.video plays the camera (muted; it must be in the page)
 */
export async function createFilm({ store, stream, canvas, video }) {
  const { frc, cat } = store;
  const band = createBand(frc, cat);
  video.srcObject = stream;
  await video.play();
  if (!video.videoWidth) await new Promise((done) => video.addEventListener('loadedmetadata', done, { once: true }));
  const size = storySize(video.videoWidth, video.videoHeight);
  Object.assign(canvas, { width: size.width, height: size.height });
  const ctx = canvas.getContext('2d', { alpha: false });

  let drawing = true;
  let waiting = null;
  const eachFrame = typeof video.requestVideoFrameCallback === 'function';

  /** One picture: the camera's, cut to the frame and mirrored, under the strip of this moment. */
  function draw() {
    if (!drawing) return;
    const { videoWidth, videoHeight } = video;
    if (videoWidth > 0) {
      const from = cut(videoWidth, videoHeight); // a phone that is turned changes the camera's picture
      ctx.save();
      ctx.translate(size.width, size.strip);
      ctx.scale(-1, 1);
      ctx.drawImage(video, from.x, from.y, from.width, from.height, 0, 0, size.width, size.height - size.strip);
      ctx.restore();
    }
    ctx.drawImage(band(store.now(), size.width), 0, 0);
    waiting = eachFrame ? video.requestVideoFrameCallback(draw) : requestAnimationFrame(draw);
  }
  draw();

  let recorder = null;
  let sound = null;
  let began = 0;
  const parts = [];
  let over = null;

  return {
    size,
    get recording() {
      return recorder !== null;
    },
    /**
     * Begin the film.
     * @param {{ track: MediaStreamTrack | null, stop: () => void }} heard sound.js `film`
     */
    record(heard) {
      sound = heard;
      const picture = canvas.captureStream(RATE);
      const tracks = [...picture.getVideoTracks(), ...(heard.track ? [heard.track] : [])];
      const type = filmType();
      const made = new MediaRecorder(new MediaStream(tracks), {
        mimeType: type,
        videoBitsPerSecond: Math.round((VIDEO_BITS * size.width) / 720),
        audioBitsPerSecond: AUDIO_BITS,
      });
      made.addEventListener('dataavailable', (event) => event.data.size > 0 && parts.push(event.data));
      over = new Promise((done) => {
        made.addEventListener('stop', done, { once: true });
        made.addEventListener('error', done, { once: true });
      });
      made.start(SLICE_MS);
      recorder = made;
      began = performance.now();
    },
    /**
     * End it: the recorder writes what it has, every track stops.
     * @returns {Promise<{ blob: Blob, type: string, size: number, seconds: number } | null>} null: nothing was filmed
     */
    async stop() {
      const seconds = recorder ? Math.round((performance.now() - began) / 100) / 10 : 0;
      if (recorder && recorder.state !== 'inactive') {
        recorder.stop();
        await Promise.race([over, new Promise((done) => setTimeout(done, STOP_WAIT_MS))]);
      }
      this.leave();
      if (parts.length === 0) return null;
      const type = recorder.mimeType || filmType();
      const blob = new Blob(parts, { type: type.split(';')[0] });
      return { blob, type, size: blob.size, seconds };
    },
    /** Everything off, without a film. */
    leave() {
      drawing = false;
      if (waiting !== null) eachFrame ? video.cancelVideoFrameCallback(waiting) : cancelAnimationFrame(waiting);
      waiting = null;
      sound?.stop();
      sound = null;
      release(stream);
      video.srcObject = null;
    },
  };
}
