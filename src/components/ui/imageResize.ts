/**
 * 画像ファイルを縮小して JPEG の data URL にする（会議室の写真用）。
 * 静的サイトでサーバーがないため、ブラウザ内で縮小して保存容量を抑える。
 */
export async function resizeImage(file: File, maxW = 1200, maxH = 800, quality = 0.82): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('画像ファイル（JPEG・PNG など）を選択してください');
  if (file.size > 15 * 1024 * 1024) throw new Error('15MB 以下の画像を選択してください');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('画像を読み込めませんでした'));
      i.src = url;
    });
    const scale = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight);
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('画像を処理できませんでした');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}
