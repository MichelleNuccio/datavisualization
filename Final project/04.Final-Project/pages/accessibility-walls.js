import {drawRoomHeading} from './room-heading.js';
import {connectivity} from './accessibility-findex-data.js';

// Quattro pareti da sei righe e sei colonne formano la griglia. La quarta faccia ospita il titolo.
const columns = 6;
const rows = 6;
const wallCount = 4;
export const accessibilityTitleFace = 3;
const green = '#00ff00';
const alphabetical = [...connectivity].sort(([a], [b]) => a.localeCompare(b, 'en'));
let countryIndex = 0;
// Riserviamo tre celle al titolo. Solo le altre consumano un paese dall’elenco alfabetico.
const walls = Array.from({length: wallCount}, (_, wall) =>
  Array.from({length: rows}, (_, row) =>
    Array.from({length: columns}, (_, column) =>
      wall === accessibilityTitleFace && row === 3 && column >= 1 && column <= 3
        ? null
        : alphabetical[countryIndex++])));

// Imposta l’aspetto tipografico prima di scrivere un valore sul canvas.
function text(context, value, x, y, size, maxWidth) {
  context.textBaseline = 'middle';
  context.textAlign = 'center';
  context.font = `300 ${size}px Roboto, sans-serif`;
  context.fillStyle = '#fff';
  context.fillText(value, x, y, maxWidth);
}

// Rappresenta un paese in una singola cella della parete dei dati di accesso.
function drawBrick(context, record, x, y, width, height, seed, drawName, wallWidth) {
  if (!record) return;
  const [country, internet] = record;
  const opacity = internet / 100;
  const gap = 4;
  const inset = gap / 2;
  const innerWidth = width - gap;
  const innerHeight = height - gap;

  context.fillStyle = green;
  context.globalAlpha = opacity * .16;
  context.fillRect(x + inset, y + inset, innerWidth, innerHeight);
  for (let point = 0; point < 530; point++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const px = x + inset + seed / 4294967296 * (innerWidth - 2);
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const py = y + inset + seed / 4294967296 * (innerHeight - 2);
    const size = .65 + ((seed >>> 11) & 255) / 255 * 1.05;
    context.globalAlpha = opacity * (.46 + (seed & 255) / 255 * .5);
    context.fillRect(px, py, size, size);
  }
  context.globalAlpha = 1;

  if (drawName) {
    const left = Math.max(0, x);
    const right = Math.min(wallWidth, x + width);
    text(context, country, (left + right) / 2, y + height / 2, 19, right - left - 14);
  }
}

// Dispone le celle del piano Accessibility sulla faccia richiesta e aggiunge il titolo.
export function drawAccessibilityWall(context, title, face, width, height) {
  const wall = face;
  const previousWall = (wall + wallCount - 1) % wallCount;
  const brickWidth = width / columns;
  const rowHeights = [.135, .135, .135, .19, .2025, .2025];
  let y = 0;

  for (let row = 0; row < rows; row++) {
    const shift = (row % 2) * brickWidth / 3;
    const brickHeight = rowHeights[row] * height;
    if (shift) {
      // Draw the portion of the preceding wall's last brick that wraps onto this wall.
      const seed = 1 + (previousWall * rows + row) * columns + columns - 1;
      drawBrick(context, walls[previousWall][row][columns - 1],
        shift - brickWidth, y, brickWidth, brickHeight, seed, false, width);
    }
    for (let column = 0; column < columns; column++) {
      const seed = 1 + (wall * rows + row) * columns + column;
      drawBrick(context, walls[wall][row][column], shift + column * brickWidth,
        y, brickWidth, brickHeight, seed, true, width);
    }
    y += brickHeight;
  }

  if (wall === accessibilityTitleFace) {
    drawRoomHeading(context, title, width, height, ['Democratic for whom?']);
  }
}
