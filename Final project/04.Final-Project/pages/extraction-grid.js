import {drawRoomHeading} from './room-heading.js';
import {captchaGrid} from './extraction-grid-data.js';

// Risolviamo i percorsi rispetto al modulo, così il caricamento non dipende dalla pagina che lo importa.
const imagePath = new URL('../assets/content/layer-exhibits/extraction/', import.meta.url);
const green = '#00ff00';

// Distribuisce le immagini del catalogo CAPTCHA sulle quattro facce della stanza.
export function loadExtractionGrid(face, redraw) {
  const slots = Math.ceil(captchaGrid.length / 4);
  const wall = (4 - face) % 4;
  let requestedFrame;
  // Raggruppa i caricamenti ravvicinati in un solo aggiornamento al prossimo fotogramma.
  function scheduleRedraw() {
    requestedFrame ??= requestAnimationFrame(() => {
      requestedFrame = undefined;
      redraw();
    });
  }

  // Ogni faccia riceve una porzione consecutiva del catalogo. Il caricamento delle immagini avviene in modo asincrono.
  return captchaGrid.slice(wall * slots, (wall + 1) * slots).map(([file, date, visible]) => {
    const image = new Image();
    image.addEventListener('load', scheduleRedraw, {once: true});
    image.src = new URL(file, imagePath).href;
    return {image, date, visible};
  });
}

// Compone la griglia delle immagini disponibili sulla faccia richiesta.
export function drawExtractionGrid(context, title, captures, width, height) {
  const columns = 11;
  const margin = 32;
  const gap = 13;
  const cellWidth = (width - 2 * margin - (columns - 1) * gap) / columns;
  const cellHeight = 111;
  const rowY = [23, 152, 376, 505];

  for (const [index, {image, visible}] of captures.entries()) {
    const x = margin + index % columns * (cellWidth + gap);
    const y = rowY[Math.floor(index / columns)];
    if (!image.naturalWidth) continue;

    const scale = Math.min(cellWidth / image.naturalWidth, cellHeight / image.naturalHeight);
    const imageWidth = image.naturalWidth * scale;
    const imageHeight = image.naturalHeight * scale;
    const imageX = x + (cellWidth - imageWidth) / 2;
    const imageY = y + (cellHeight - imageHeight) / 2;

    if (visible) {
      context.fillStyle = green;
      context.fillRect(imageX - 3, imageY - 3, imageWidth + 6, imageHeight + 6);
    }
    context.drawImage(image, imageX, imageY, imageWidth, imageHeight);
  }

  if (title) drawRoomHeading(context, title, width, height, ['What exactly are we giving away?']);
  context.textAlign = 'right';
  context.font = '300 14px Roboto, sans-serif';
  context.fillStyle = '#bcb4c4';
  context.fillText('Ben Pettis · Capturing CAPTCHA · 2022–2023', width - margin, height - 9);
}
