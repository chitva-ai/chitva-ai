/**
 * Exports the artwork as a PNG: the whole scene, framed with its title, at
 * twice screen resolution. Colours come from the live theme's tokens (read
 * from computed styles), so the export matches what the room saw.
 */

import { sceneBounds, type CreativeBrief, type SceneGraph } from '../../packages/stage';

const PAD = 90;
const HEADER = 120;
const MAX_SIDE = 4096;

/** Copies the presentation the CSS gives each mark onto the clone, since the image has no stylesheet. */
function inlineStyles(source: SVGSVGElement, clone: SVGSVGElement) {
  const from = source.querySelectorAll<SVGElement>('[data-k]');
  const to = clone.querySelectorAll<SVGElement>('[data-k]');
  from.forEach((node, i) => {
    const target = to[i];
    if (!target) return;
    const cs = getComputedStyle(node);
    target.removeAttribute('class');
    target.removeAttribute('style');
    target.setAttribute('fill', cs.fill);
    target.setAttribute('stroke', cs.stroke);
    target.setAttribute('stroke-linecap', 'round');
    target.setAttribute('stroke-linejoin', 'round');
    if (node.tagName === 'text') {
      target.setAttribute('font-family', cs.fontFamily);
      target.setAttribute('letter-spacing', cs.letterSpacing === 'normal' ? '0' : cs.letterSpacing);
      // The lettering's halo: a wide background-coloured stroke painted under the fill.
      target.setAttribute('paint-order', cs.paintOrder || 'stroke');
      target.setAttribute('stroke-width', cs.strokeWidth);
    }
  });
}

function slug(text: string) {
  return (
    text
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'live-art-stage'
  );
}

const escapeXml = (s: string) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function exportStagePng(svg: SVGSVGElement, scene: SceneGraph, brief: CreativeBrief): Promise<void> {
  const root = getComputedStyle(document.documentElement);
  const token = (name: string) => root.getPropertyValue(name).trim();
  const b = sceneBounds(scene, { includeGround: true });
  const minX = b.minX - PAD;
  const minY = b.minY - PAD - HEADER;
  const w = b.maxX - b.minX + PAD * 2;
  const h = b.maxY - b.minY + PAD * 2 + HEADER;

  const clone = svg.cloneNode(true) as SVGSVGElement;
  inlineStyles(svg, clone);
  clone.querySelector('.cv-stage-pen')?.remove();
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('viewBox', `${minX} ${minY} ${w} ${h}`);
  clone.removeAttribute('class');
  const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  Object.entries({ x: minX, y: minY, width: w, height: h, fill: token('--bg-canvas') }).forEach(([k, v]) => bg.setAttribute(k, String(v)));
  clone.insertBefore(bg, clone.firstChild);
  const title = `<text x="${minX + PAD}" y="${minY + PAD * 0.6 + 28}" font-family="${escapeXml(token('--font-display'))}" font-size="40" font-weight="700" fill="${token('--ink-primary')}">${escapeXml(brief.title)}</text>`;
  const sub = [brief.theme, brief.message].filter(Boolean).join(' · ');
  const subtitle = sub
    ? `<text x="${minX + PAD}" y="${minY + PAD * 0.6 + 66}" font-family="${escapeXml(token('--font-body'))}" font-size="20" fill="${token('--ink-secondary')}">${escapeXml(sub.slice(0, 140))}</text>`
    : '';
  const credit = `<text x="${minX + w - PAD}" y="${minY + h - 28}" text-anchor="end" font-family="${escapeXml(token('--font-body'))}" font-size="16" fill="${token('--ink-muted')}">Drawn live with Chitváài Live Art Stage</text>`;
  clone.insertAdjacentHTML('beforeend', title + subtitle + credit);

  const ratio = Math.min(2, MAX_SIDE / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  clone.setAttribute('width', String(canvas.width));
  clone.setAttribute('height', String(canvas.height));

  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('The artwork could not be rendered to an image.'));
      img.src = url;
    });
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('This browser cannot export images.');
    ctx.drawImage(img, 0, 0);
  } finally {
    URL.revokeObjectURL(url);
  }
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('The image could not be created.');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${slug(brief.title)}.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
