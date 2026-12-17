import { PostExifData } from "@api/social";

export type AspectPreset = "original" | "1:1" | "4:5" | "16:9";

function readAscii(view: DataView, offset: number, length: number): string {
  let out = "";
  const max = Math.min(view.byteLength, offset + length);
  for (let i = offset; i < max; i++) {
    const code = view.getUint8(i);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out.trim();
}

function parseIfd(
  view: DataView,
  tiffStart: number,
  ifdOffset: number,
  littleEndian: boolean,
): Map<number, { type: number; count: number; valueOffset: number }> {
  const entries = new Map<
    number,
    { type: number; count: number; valueOffset: number }
  >();
  const dirStart = tiffStart + ifdOffset;
  if (dirStart + 2 > view.byteLength) return entries;

  const entryCount = view.getUint16(dirStart, littleEndian);
  for (let i = 0; i < entryCount; i++) {
    const pos = dirStart + 2 + i * 12;
    if (pos + 12 > view.byteLength) break;
    const tag = view.getUint16(pos, littleEndian);
    const type = view.getUint16(pos + 2, littleEndian);
    const count = view.getUint32(pos + 4, littleEndian);
    entries.set(tag, { type, count, valueOffset: pos + 8 });
  }
  return entries;
}

function getExifString(
  view: DataView,
  tiffStart: number,
  entry: { type: number; count: number; valueOffset: number } | undefined,
  littleEndian: boolean,
): string | undefined {
  if (!entry || entry.type !== 2 || entry.count <= 0) return undefined;
  const dataOffset =
    entry.count <= 4
      ? entry.valueOffset
      : tiffStart + view.getUint32(entry.valueOffset, littleEndian);
  if (dataOffset < 0 || dataOffset >= view.byteLength) return undefined;
  const str = readAscii(view, dataOffset, entry.count);
  return str || undefined;
}

function getExifRational(
  view: DataView,
  tiffStart: number,
  entry: { type: number; count: number; valueOffset: number } | undefined,
  littleEndian: boolean,
): [number, number] | undefined {
  if (!entry || entry.type !== 5 || entry.count < 1) return undefined;
  const ptr = tiffStart + view.getUint32(entry.valueOffset, littleEndian);
  if (ptr < 0 || ptr + 8 > view.byteLength) return undefined;
  const num = view.getUint32(ptr, littleEndian);
  const den = view.getUint32(ptr + 4, littleEndian);
  if (den === 0) return undefined;
  return [num, den];
}

function getExifInt(
  view: DataView,
  entry: { type: number; count: number; valueOffset: number } | undefined,
  littleEndian: boolean,
): number | undefined {
  if (!entry) return undefined;
  if (entry.type === 3) {
    return view.getUint16(entry.valueOffset, littleEndian);
  }
  if (entry.type === 4) {
    return view.getUint32(entry.valueOffset, littleEndian);
  }
  return undefined;
}

/**
 * Extracts camera, lens, aperture, shutter speed, ISO, and focal length from a raw JPEG file
 * before canvas compression strips EXIF headers.
 */
export async function extractExifFromFile(
  file: File,
): Promise<PostExifData | null> {
  try {
    const buffer = await file.slice(0, 131072).arrayBuffer();
    const view = new DataView(buffer);
    if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) {
      return null;
    }

    let offset = 2;
    while (offset + 4 < view.byteLength) {
      if (view.getUint8(offset) !== 0xff) break;
      const marker = view.getUint8(offset + 1);
      if (marker === 0xda || marker === 0xd9) break;
      const segLen = view.getUint16(offset + 2, false);
      if (segLen < 2) break;

      if (
        marker === 0xe1 &&
        offset + 10 < view.byteLength &&
        readAscii(view, offset + 4, 4) === "Exif"
      ) {
        const tiffStart = offset + 10;
        const byteOrder = view.getUint16(tiffStart, false);
        const littleEndian = byteOrder === 0x4949;
        const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian);

        const ifd0 = parseIfd(view, tiffStart, firstIfdOffset, littleEndian);
        const make = getExifString(view, tiffStart, ifd0.get(0x010f), littleEndian);
        const model = getExifString(view, tiffStart, ifd0.get(0x0110), littleEndian);

        const exifPtr = getExifInt(view, ifd0.get(0x8769), littleEndian);
        const exifIfd = exifPtr
          ? parseIfd(view, tiffStart, exifPtr, littleEndian)
          : new Map();

        const lens = getExifString(
          view,
          tiffStart,
          exifIfd.get(0xa434),
          littleEndian,
        );
        const fNum = getExifRational(
          view,
          tiffStart,
          exifIfd.get(0x829d),
          littleEndian,
        );
        const expTime = getExifRational(
          view,
          tiffStart,
          exifIfd.get(0x829a),
          littleEndian,
        );
        const focal = getExifRational(
          view,
          tiffStart,
          exifIfd.get(0x920a),
          littleEndian,
        );
        const iso = getExifInt(view, exifIfd.get(0x8827), littleEndian);

        let camera: string | undefined;
        if (make && model) {
          camera = model.toLowerCase().startsWith(make.toLowerCase())
            ? model
            : `${make} ${model}`;
        } else {
          camera = model || make;
        }

        let aperture: string | undefined;
        if (fNum) {
          const val = fNum[0] / fNum[1];
          if (val > 0) {
            aperture = `f/${Number(val.toFixed(1))}`;
          }
        }

        let shutter: string | undefined;
        if (expTime) {
          const [n, d] = expTime;
          if (n > 0 && d > 0) {
            shutter =
              n < d ? `1/${Math.round(d / n)}s` : `${Number((n / d).toFixed(1))}s`;
          }
        }

        let focalLength: string | undefined;
        if (focal) {
          const mm = Math.round(focal[0] / focal[1]);
          if (mm > 0) focalLength = `${mm}mm`;
        }

        const out: PostExifData = {
          ...(camera ? { camera } : {}),
          ...(lens ? { lens } : {}),
          ...(focalLength ? { focalLength } : {}),
          ...(aperture ? { aperture } : {}),
          ...(shutter ? { shutter } : {}),
          ...(iso ? { iso: `ISO ${iso}` } : {}),
        };

        return Object.keys(out).length > 0 ? out : null;
      }

      offset += 2 + segLen;
    }

    return null;
  } catch {
    return null;
  }
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, "0"))
      .join("")
  );
}

function colorDist(
  a: [number, number, number],
  b: [number, number, number],
): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Extracts 4–5 distinct dominant hex colors from an image URL.
 * Uses Next.js same-origin `/_next/image` proxy for external URLs to avoid CORS canvas taint.
 */
export async function extractDominantPalette(
  imageSrc: string,
  maxColors = 5,
): Promise<string[]> {
  if (typeof window === "undefined" || !imageSrc) return [];

  const safeSrc =
    imageSrc.startsWith("blob:") ||
    imageSrc.startsWith("data:") ||
    imageSrc.startsWith("/")
      ? imageSrc
      : `/_next/image?url=${encodeURIComponent(imageSrc)}&w=256&q=75`;

  try {
    const img = await loadImageElement(safeSrc);
    const size = 48;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return [];

    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    const buckets = new Map<
      string,
      { count: number; rSum: number; gSum: number; bSum: number }
    >();

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 140) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const key = `${r >> 5}-${g >> 5}-${b >> 5}`;
      const existing = buckets.get(key);
      if (existing) {
        existing.count += 1;
        existing.rSum += r;
        existing.gSum += g;
        existing.bSum += b;
      } else {
        buckets.set(key, { count: 1, rSum: r, gSum: g, bSum: b });
      }
    }

    const sorted = Array.from(buckets.values())
      .sort((a, b) => b.count - a.count)
      .map(
        (b): [number, number, number] => [
          b.rSum / b.count,
          b.gSum / b.count,
          b.bSum / b.count,
        ],
      );

    const chosen: Array<[number, number, number]> = [];
    for (const candidate of sorted) {
      if (chosen.length >= maxColors) break;
      if (chosen.every((c) => colorDist(c, candidate) >= 42)) {
        chosen.push(candidate);
      }
    }

    return chosen.map(([r, g, b]) => rgbToHex(r, g, b));
  } catch {
    return [];
  }
}

/**
 * Applies rotation, center aspect-ratio crop, max-dimension cap, and WebP compression
 * on the client prior to uploading to Firebase Storage.
 */
export async function processImageForUpload(
  file: File,
  options: {
    aspect: AspectPreset;
    rotation: number;
    maxDimension?: number;
    quality?: number;
  },
): Promise<{ file: File; width: number; height: number }> {
  const { aspect, rotation, maxDimension = 1920, quality = 0.86 } = options;
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await loadImageElement(objectUrl);
    const normRot = ((rotation % 360) + 360) % 360;
    const swapAxes = normRot === 90 || normRot === 270;

    const rotW = swapAxes ? img.naturalHeight : img.naturalWidth;
    const rotH = swapAxes ? img.naturalWidth : img.naturalHeight;

    const rotCanvas = document.createElement("canvas");
    rotCanvas.width = rotW;
    rotCanvas.height = rotH;
    const rotCtx = rotCanvas.getContext("2d");
    if (!rotCtx) throw new Error("Canvas context unavailable");

    rotCtx.translate(rotW / 2, rotH / 2);
    rotCtx.rotate((normRot * Math.PI) / 180);
    rotCtx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

    let cropX = 0;
    let cropY = 0;
    let cropW = rotW;
    let cropH = rotH;

    const targetRatio =
      aspect === "1:1"
        ? 1
        : aspect === "4:5"
          ? 4 / 5
          : aspect === "16:9"
            ? 16 / 9
            : null;

    if (targetRatio) {
      const currentRatio = rotW / rotH;
      if (currentRatio > targetRatio) {
        cropW = Math.round(rotH * targetRatio);
        cropX = Math.round((rotW - cropW) / 2);
      } else {
        cropH = Math.round(rotW / targetRatio);
        cropY = Math.round((rotH - cropH) / 2);
      }
    }

    let outW = cropW;
    let outH = cropH;
    if (Math.max(outW, outH) > maxDimension) {
      const scale = maxDimension / Math.max(outW, outH);
      outW = Math.max(1, Math.round(outW * scale));
      outH = Math.max(1, Math.round(outH * scale));
    }

    const outCanvas = document.createElement("canvas");
    outCanvas.width = outW;
    outCanvas.height = outH;
    const outCtx = outCanvas.getContext("2d");
    if (!outCtx) throw new Error("Output canvas context unavailable");

    outCtx.drawImage(rotCanvas, cropX, cropY, cropW, cropH, 0, 0, outW, outH);

    const blob = await new Promise<Blob>((resolve, reject) => {
      outCanvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("WebP encoding failed"))),
        "image/webp",
        quality,
      );
    });

    const baseName = file.name.replace(/\.[^.]+$/, "") || "luma-photo";
    const webpFile = new File([blob], `${baseName}.webp`, {
      type: "image/webp",
    });

    return { file: webpFile, width: outW, height: outH };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
