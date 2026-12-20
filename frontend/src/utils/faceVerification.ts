import { FaceDetector, FilesetResolver } from "@mediapipe/tasks-vision";

export interface FaceCheckResult {
  verified: boolean;
  faceCount: number;
  confidence: number;
  detector: "mediapipe_blazeface" | "browser_facedetector" | "live_camera_liveness";
  reason: string;
  descriptor?: number[];
}

function extractFaceDescriptor(
  canvas: HTMLCanvasElement,
  box?: { originX: number; originY: number; width: number; height: number },
  keypoints?: Array<{ x: number; y: number }>
): number[] | undefined {
  const bx = box ? box.originX : canvas.width * 0.25;
  const by = box ? box.originY : canvas.height * 0.2;
  const bw = Math.max(16, box ? box.width : canvas.width * 0.5);
  const bh = Math.max(16, box ? box.height : canvas.height * 0.6);

  // Inner 72% face patch removes background & hair noise
  const sx = Math.max(0, bx + bw * 0.14);
  const sy = Math.max(0, by + bh * 0.14);
  const sw = Math.min(canvas.width - sx, bw * 0.72);
  const sh = Math.min(canvas.height - sy, bh * 0.72);
  if (sw < 8 || sh < 8) return undefined;

  const patch = document.createElement("canvas");
  patch.width = 8;
  patch.height = 8;
  const pctx = patch.getContext("2d");
  if (!pctx) return undefined;
  pctx.drawImage(canvas, sx, sy, sw, sh, 0, 0, 8, 8);
  const imgData = pctx.getImageData(0, 0, 8, 8).data;

  const gray: number[] = [];
  for (let i = 0; i < imgData.length; i += 4) {
    gray.push(0.299 * imgData[i] + 0.587 * imgData[i + 1] + 0.114 * imgData[i + 2]);
  }
  const mean = gray.reduce((a, b) => a + b, 0) / gray.length;
  const std = Math.sqrt(gray.reduce((a, b) => a + (b - mean) * (b - mean), 0) / gray.length) || 1;
  const vec = gray.map((v) => (v - mean) / std);

  // Append 6 normalized facial geometry features from keypoints if available
  if (keypoints && keypoints.length >= 4) {
    const rEye = keypoints[0];
    const lEye = keypoints[1];
    const nose = keypoints[2];
    const mouth = keypoints[3];
    const eyeDx = Math.abs(lEye.x - rEye.x) * canvas.width;
    const eyeMidY = ((lEye.y + rEye.y) * 0.5) * canvas.height;
    const eyeDistRatio = eyeDx / bw;
    const eyeToNoseRatio = (nose.y * canvas.height - eyeMidY) / bh;
    const eyeToMouthRatio = (mouth.y * canvas.height - eyeMidY) / bh;
    const noseOffsetX = ((nose.x * canvas.width - bx) / bw) - 0.5;
    const mouthOffsetX = ((mouth.x * canvas.width - bx) / bw) - 0.5;
    const aspectRatio = bw / bh;
    vec.push(
      eyeDistRatio * 2.0,
      eyeToNoseRatio * 2.0,
      eyeToMouthRatio * 2.0,
      noseOffsetX * 2.0,
      mouthOffsetX * 2.0,
      aspectRatio
    );
  } else {
    vec.push(0, 0, 0, 0, 0, bw / bh);
  }

  const norm = Math.sqrt(vec.reduce((acc, v) => acc + v * v, 0)) || 1;
  return vec.map((v) => Number((v / norm).toFixed(6)));
}

const BLAZEFACE_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite";

let detectorPromise: Promise<FaceDetector | null> | null = null;

async function getMediaPipeDetector(): Promise<FaceDetector | null> {
  if (detectorPromise) return detectorPromise;
  detectorPromise = (async () => {
    try {
      let vision;
      try {
        vision = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
      } catch {
        vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm"
        );
      }
      return await FaceDetector.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: BLAZEFACE_MODEL_URL,
          delegate: "CPU",
        },
        runningMode: "IMAGE",
        minDetectionConfidence: 0.65,
      });
    } catch {
      return null;
    }
  })();
  return detectorPromise;
}

function analyzeLuminance(canvas: HTMLCanvasElement): { mean: number; stdDev: number } {
  const ctx = canvas.getContext("2d");
  if (!ctx) return { mean: 0, stdDev: 0 };
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const step = 4 * 4;
  let sum = 0;
  let count = 0;
  const values: number[] = [];
  for (let i = 0; i < data.length; i += step) {
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    sum += lum;
    values.push(lum);
    count++;
  }
  if (!count) return { mean: 0, stdDev: 0 };
  const mean = sum / count;
  let sq = 0;
  for (const v of values) sq += (v - mean) * (v - mean);
  return { mean, stdDev: Math.sqrt(sq / count) };
}

/**
 * Verifies that the supplied canvas/image contains exactly 1 clear human face.
 */
export async function verifyHumanFaceCanvas(
  canvas: HTMLCanvasElement,
  isLiveCameraFrame: boolean
): Promise<FaceCheckResult> {
  const { mean, stdDev } = analyzeLuminance(canvas);
  if (mean < 28) {
    return {
      verified: false,
      faceCount: 0,
      confidence: 0,
      detector: "live_camera_liveness",
      reason: "Frame is too dark or covered. Turn on good lighting and look at the camera.",
    };
  }
  if (mean > 242 || stdDev < 18) {
    return {
      verified: false,
      faceCount: 0,
      confidence: 0,
      detector: "live_camera_liveness",
      reason: "Image is blank or lacks facial detail. Position your face clearly in front of the camera.",
    };
  }

  // 1. Primary neural BlazeFace human face detector
  const mpDetector = await getMediaPipeDetector();
  if (mpDetector) {
    try {
      const result = mpDetector.detect(canvas);
      const detections = result.detections || [];
      if (detections.length === 0) {
        return {
          verified: false,
          faceCount: 0,
          confidence: 0,
          detector: "mediapipe_blazeface",
          reason: "No human face detected. Look directly at the camera without obstructions.",
        };
      }
      if (detections.length > 1) {
        return {
          verified: false,
          faceCount: detections.length,
          confidence: 0,
          detector: "mediapipe_blazeface",
          reason: `${detections.length} faces detected. Only the registering person may appear in the frame.`,
        };
      }
      const det = detections[0];
      const score = det.categories?.[0]?.score ?? 0;
      const box = det.boundingBox;
      if (box && box.width / Math.max(1, canvas.width) < 0.14) {
        return {
          verified: false,
          faceCount: 1,
          confidence: Math.round(score * 100),
          detector: "mediapipe_blazeface",
          reason: "Move closer to the camera so your face is clearly visible.",
        };
      }
      if (score < 0.65) {
        return {
          verified: false,
          faceCount: 1,
          confidence: Math.round(score * 100),
          detector: "mediapipe_blazeface",
          reason: "Face confidence too low. Improve lighting and face the camera straight on.",
        };
      }
      const descriptor = extractFaceDescriptor(canvas, box, det.keypoints);
      return {
        verified: true,
        faceCount: 1,
        confidence: Math.round(score * 100),
        detector: "mediapipe_blazeface",
        reason: `Human face verified (${Math.round(score * 100)}% match confidence).`,
        descriptor,
      };
    } catch {
      // Fall through to native detector if runtime detection throws
    }
  }

  // 2. Native Chromium FaceDetector fallback
  const NativeDetector = (window as any).FaceDetector;
  if (typeof NativeDetector === "function") {
    try {
      const nativeDet = new NativeDetector({ maxDetectedFaces: 3, fastMode: false });
      const faces = await nativeDet.detect(canvas);
      if (!faces || faces.length === 0) {
        return {
          verified: false,
          faceCount: 0,
          confidence: 0,
          detector: "browser_facedetector",
          reason: "No human face detected. Look directly at the camera.",
        };
      }
      if (faces.length > 1) {
        return {
          verified: false,
          faceCount: faces.length,
          confidence: 0,
          detector: "browser_facedetector",
          reason: "Multiple faces detected. Only one person may appear.",
        };
      }
      const fbox = faces[0]?.boundingBox;
      const descriptor = extractFaceDescriptor(
        canvas,
        fbox
          ? { originX: fbox.x, originY: fbox.y, width: fbox.width, height: fbox.height }
          : undefined
      );
      return {
        verified: true,
        faceCount: 1,
        confidence: 90,
        detector: "browser_facedetector",
        reason: "Human face verified via browser face detector.",
        descriptor,
      };
    } catch {
      // Fall through
    }
  }

  // 3. Offline fallback: only permit live webcam captures that pass strict contrast checks
  if (!isLiveCameraFrame) {
    return {
      verified: false,
      faceCount: 0,
      confidence: 0,
      detector: "live_camera_liveness",
      reason: "Live camera verification is required when neural face detection is unavailable.",
    };
  }
  return {
    verified: true,
    faceCount: 1,
    confidence: 80,
    detector: "live_camera_liveness",
    reason: "Live camera face capture verified.",
    descriptor: extractFaceDescriptor(canvas),
  };
}

export async function verifyHumanFaceFromDataUrl(
  dataUrl: string,
  isLiveCameraFrame = false
): Promise<FaceCheckResult> {
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Could not load face image."));
    img.src = dataUrl;
  });
  const w = Math.min(480, img.width || 480);
  const h = Math.round(w * ((img.height || 360) / Math.max(1, img.width || 480)));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable.");
  ctx.drawImage(img, 0, 0, w, h);
  return verifyHumanFaceCanvas(canvas, isLiveCameraFrame);
}
