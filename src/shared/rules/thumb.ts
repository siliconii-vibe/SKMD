// 번들 썸네일 입력 규칙 (기존 thumb.js 의 expand·mime)

export type ThumbItem = { url: string; qty: number };

/** 구성품 이미지 주소 목록. 9장을 넘으면 종류별 1장만 쓴다. 0장·9장 초과·빈 주소는 오류. */
export function expandThumbItems(items: ThumbItem[]): string[] {
  let urls = items.flatMap((i) => Array<string>(i.qty).fill(i.url));
  if (urls.length > 9) urls = items.map((i) => i.url);
  if (!urls.length || urls.length > 9 || urls.some((u) => !u)) throw new Error("이미지 개수");
  return urls;
}

/** 파일 머리 바이트로 이미지 종류 판별 (jpeg · png · webp 만 허용) */
export function detectMime(b: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  const hex = (from: number, to: number) => Array.from(b.slice(from, to), (x) => x.toString(16).padStart(2, "0")).join("");
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (hex(0, 3) === "ffd8ff") return "image/jpeg";
  if (hex(0, 4) === "89504e47") return "image/png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}
