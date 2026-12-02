"""Çita karakter görsellerini tek tek şeffaf PNG pozlara keser."""
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
MAX = 640

def clean_alpha(rgba):
    a = rgba[..., 3].astype(int)
    a[a <= 14] = 0
    a[a >= 240] = 255
    # en büyük parça + ona değen parçalar dışındaki kırıntıları sil
    lab, n = ndimage.label(a > 0)
    if n > 1:
        sizes = ndimage.sum(np.ones_like(a), lab, range(1, n + 1))
        keep = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s > sizes.max() * 0.02])
        a[~keep] = 0
    rgba[..., 3] = a
    return rgba

def save(rgba, name, pad=10):
    ys, xs = np.nonzero(rgba[..., 3])
    y0, y1, x0, x1 = max(0, ys.min() - pad), ys.max() + pad, max(0, xs.min() - pad), xs.max() + pad
    im = Image.fromarray(rgba[y0:y1, x0:x1].astype(np.uint8), "RGBA")
    im.thumbnail((MAX, MAX), Image.LANCZOS)
    im.save(os.path.join(out, name + ".png"), optimize=True)
    print(name, im.size)
    return im

def grid_from_alpha(path, names):
    rgba = np.asarray(Image.open(path).convert("RGBA")).copy()
    al = rgba[..., 3] > 20
    lab, _ = ndimage.label(ndimage.binary_dilation(al, iterations=4))
    objs = [s for s in ndimage.find_objects(lab) if (s[0].stop - s[0].start) * (s[1].stop - s[1].start) > 20000]
    objs.sort(key=lambda s: (s[0].start // 300, s[1].start))
    assert len(objs) == len(names), len(objs)
    for s, name in zip(objs, names):
        piece = rgba[s].copy()
        piece[~(lab[s] == lab[s].max() if False else (lab[s] == lab[s][lab[s] > 0][0]))] = 0  # yalnızca bu figür
        save(clean_alpha(piece), name)

def from_cream(path, boxes):
    rgb = np.asarray(Image.open(path).convert("RGB")).astype(int)
    bg = np.array([254, 247, 241])
    for (y0, x0, y1, x1), name in boxes:
        part = rgb[y0:y1, x0:x1]
        d = np.abs(part - bg).sum(axis=2)
        near = d < 34
        # kenardan bağlantılı zemin (içerideki krem ağız bölgesi korunur)
        lab, _ = ndimage.label(near)
        border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
        bgmask = np.isin(lab, list(border))
        # yumuşak kenar: zemine yakınlığa göre kısmi alfa
        alpha = np.where(bgmask, 0, 255).astype(float)
        edge = ndimage.binary_dilation(bgmask, iterations=2) & ~bgmask
        alpha[edge] = np.clip((d[edge] - 10) / 60 * 255, 0, 255)
        rgba = np.dstack([part, alpha]).astype(np.uint8).copy()
        save(clean_alpha(rgba), name)

grid_from_alpha(os.path.join(src, "5.webp"), ["bust-hazir", "bust-kararli", "bust-dusunuyor", "bust-kutluyor", "bust-gururlu", "bust-fikir"])
grid_from_alpha(os.path.join(src, "4.webp"), ["full-selam", "full-gosteriyor", "full-dusunuyor", "full-kutluyor", "full-planliyor", "full-kosuyor"])
from_cream(os.path.join(src, "3.webp"), [
    ((628, 341, 946, 612), "bust-odakli"),
    ((618, 633, 946, 916), "bust-gozkapali"),
    ((7, 236, 550, 559), "full-onden"),
])
