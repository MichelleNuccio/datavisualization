// Importiamo i disegni specifici dei singoli temi e la funzione comune per le intestazioni.
import {drawRoomHeading} from './room-heading.js';
import {accessibilityTitleFace, drawAccessibilityWall} from './accessibility-walls.js?v=accessibility-title-wall';
import {drawExtractionGrid, loadExtractionGrid} from './extraction-grid.js?v=main-wall-heading';
import {loadGeopoliticsDataset} from './geopolitics-index.js';

// L’ordine delle schede stabilisce quale contenuto associare a ciascun livello.
const exhibits = [
  {
    title: 'ACCESSIBILITY', accessibility: true, titleFace: accessibilityTitleFace,
  },
  {
    title: 'GEOPOLITICS', titleFace: 3,
    timeline: [
      [
        {file: 'sk-telecom', caption: 'APR 2025 / SK TELECOM', frame: [745, 16, 655, 225], align: 'right'},
        {file: 'marks-and-spencer', caption: 'APR 2025 / MARKS & SPENCER', frame: [778, 408, 616, 196], align: 'right'},
        {file: 'co-op', caption: 'APR–MAY 2025 / CO-OP', frame: [68, 24, 520, 184], align: 'left'},
        {file: 'qantas', caption: 'JUN–JUL 2025 / QANTAS', frame: [42, 419, 640, 185], align: 'left'},
      ],
      [
        {file: 'jaguar-land-rover', caption: 'SEP 2025 / JAGUAR LAND ROVER', frame: [812, 12, 588, 246], align: 'right'},
        {file: 'european-airports', caption: 'SEP 2025 / EUROPEAN AIRPORTS', frame: [855, 375, 484, 229], align: 'right'},
        {file: 'la-poste', caption: 'DEC 2025 / LA POSTE', frame: [44, 49, 656, 191], align: 'left'},
        {file: 'poland-energy', caption: 'DEC 2025 / POLAND’S ENERGY GRID', frame: [126, 400, 550, 204], align: 'left'},
      ],
      [
        {file: 'stryker', caption: 'MAR 2026 / STRYKER', frame: [596, 40, 800, 165], align: 'right'},
        {file: 'europa-cloud', caption: 'MAR 2026 / EUROPA WEB PLATFORM', frame: [48, 16, 516, 244], align: 'left'},
        {file: 'uk-industrial', caption: 'JUL 2026 / UK COMPANY', frame: [615, 369, 710, 235], align: 'left'},
      ],
      [
        {file: 'eu-academy', caption: 'OCT 2026 / EU ACADEMY', frame: [747, 21, 651, 238], align: 'right'},
        {file: 'durban-transnet', caption: 'DEC 2026 / DURBAN TERMINALS', frame: [504, 367, 800, 237], align: 'right'},
        {file: 'lg-energy', caption: 'DEC 2026 / LG ENERGY SOLUTION', frame: [44, 56, 627, 195], align: 'left'},
      ],
    ],
  },
  {
    title: 'EXTRACTION', extraction: true,
  },
  {
    title: 'EPISTEMOLOGY', accent: '#a3b6ff', wikipedia: true,
  },
  {
    title: 'AUTHENTICITY', accent: '#ffa3ff', authenticity: true,
  },
];

const atlasPath = new URL('../assets/content/layer-exhibits/internet-materials.jpg', import.meta.url);
const pressPath = new URL('../assets/content/layer-exhibits/geopolitics/', import.meta.url);
const previewPath = new URL('../assets/content/ipv4-atlas/previews/', import.meta.url);
const artwork = new Map();

// Recupera l’immagine e richiede un aggiornamento quando il browser può disegnarla.
function loadImage(url, onReady) {
  const key = String(url);
  let image = artwork.get(key);
  // Riutilizziamo le immagini già caricate quando la stessa risorsa serve su più pareti.
  if (!image) {
    image = new Image();
    artwork.set(key, image);
    image.src = key;
  }
  if (!image.complete) image.addEventListener('load', onReady, {once: true});
  return image;
}

// Cerca il contenuto associato all’indice del livello.
export function getLayerExhibit(index) {
  return exhibits[index - 1];
}

// Prepara la superficie su cui comporre i contenuti della parete.
export function createLayerExhibitWall(THREE, exhibit, face, anisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width = 1440;
  canvas.height = 640;
  const context = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  let incidentTimeline;

  // Componiamo la parete con le risorse disponibili e aggiorniamo la texture.
  function draw() {
    const {width, height} = canvas;
    context.fillStyle = '#101114';
    context.fillRect(0, 0, width, height);
    // Il tipo di contenuto determina quale composizione disegnare sulla superficie.
    if (pressEvents) {
      drawPressWall(context, pressEvents);
      drawIncidentTimeline(context, width, height, exhibit.title, timelinePart, incidentTimeline);
    } else if (exhibit.accessibility) {
      drawAccessibilityWall(context, exhibit.title, face, width, height);
    } else if (exhibit.extraction) {
      drawExtractionGrid(context, face === 0 ? exhibit.title : null, captchaCaptures, width, height);
    } else if (exhibit.wikipedia) {
      drawWikipediaWall(context, exhibit, face, width, height);
    } else if (exhibit.authenticity) {
      drawWikimediaParticles(context, exhibit, face, width, height);
    } else if (face === 0) {
      drawScene(context, atlas, exhibit.scene, 0, 0, width, height);
      const shade = context.createLinearGradient(0, 340, 0, height);
      shade.addColorStop(0, '#10111400');
      shade.addColorStop(1, '#101114');
      context.fillStyle = shade;
      context.fillRect(0, 340, width, height - 340);
      textBlock(context, exhibit.caption, 72, 510, 1260, 45, '#f4f2e9');
      drawRoomHeading(context, exhibit.title, width, height);
    } else if (face === 1) {
      textBlock(context, exhibit.context, 72, 110, 1240, 48, '#f4f2e9');
      drawSequence(context, exhibit);
    } else if (face === 2 && atlasMap?.naturalWidth) {
      const scale = Math.min(980 / atlasMap.naturalWidth, 480 / atlasMap.naturalHeight);
      const mapWidth = atlasMap.naturalWidth * scale;
      const mapHeight = atlasMap.naturalHeight * scale;
      context.drawImage(atlasMap, (width - mapWidth) / 2, (500 - mapHeight) / 2 + 20, mapWidth, mapHeight);
      textBlock(context, exhibit.imageLabel, 72, 565, 1296, 34, exhibit.accent);
    } else if (face === 2) {
      drawScene(context, atlas, exhibit.scene, 750, 0, 690, height);
      textBlock(context, exhibit.prompt, 72, 174, 600, 57, '#f4f2e9');
    } else {
      drawScene(context, atlas, exhibit.scene, 830, 0, 610, height);
      context.fillStyle = exhibit.accent;
      context.fillRect(72, 99, 110, 3);
      textBlock(context, exhibit.question, 72, 285, 670, 62, '#f4f2e9');
    }
    texture.needsUpdate = true;
  }

  const timelinePart = exhibit.timeline ? exhibit.timeline.length - 1 - face : -1;
  const pressEvents = exhibit.timeline?.[timelinePart]?.map(event => ({
    ...event,
    image: loadImage(new URL(event.file + '.jpg', pressPath), draw),
  }));
  const captchaCaptures = exhibit.extraction ? loadExtractionGrid(face, draw) : [];
  const atlas = !pressEvents && !exhibit.accessibility && !exhibit.extraction && !exhibit.wikipedia && !exhibit.authenticity && face !== 1 ? loadImage(atlasPath, draw) : null;
  const atlasMap = face === 2 && exhibit.image ? loadImage(new URL(exhibit.image, previewPath), draw) : null;
  draw();
  if (pressEvents) {
    loadIncidentTimeline(canvas.width).then(timeline => {
      incidentTimeline = timeline;
      draw();
    }).catch(() => {});
  }
  // Dopo il caricamento dei caratteri ridisegniamo i testi con le misure tipografiche definitive.
  Promise.all(['300 68px Roboto', '400 34px Roboto'].map(font => document.fonts.load(font)))
    .then(draw).catch(() => {});
  return new THREE.MeshBasicMaterial({map: texture, side: THREE.FrontSide});
}

// Seleziona la funzione di disegno adatta al contenuto della scena.
function drawScene(context, atlas, scene, x, y, width, height) {
  if (!atlas?.naturalWidth) return;
  const bandHeight = atlas.naturalHeight / exhibits.length;
  const scale = Math.max(width / atlas.naturalWidth, height / bandHeight);
  const sourceWidth = width / scale;
  const sourceHeight = height / scale;
  const sourceX = (atlas.naturalWidth - sourceWidth) / 2;
  const sourceY = scene * bandHeight + (bandHeight - sourceHeight) / 2;
  context.drawImage(atlas, sourceX, sourceY, sourceWidth, sourceHeight, x, y, width, height);
}

// Suddivide il testo in righe in base allo spazio disponibile.
function textBlock(context, text, x, y, maxWidth, size, color) {
  context.font = `300 ${size}px Roboto, sans-serif`;
  context.textAlign = 'left';
  context.textBaseline = 'top';
  context.fillStyle = color;
  let line = '';
  // Aggiungiamo una parola per volta per rispettare la larghezza massima del testo.
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && context.measureText(next).width > maxWidth) {
      context.fillText(line, x, y);
      y += size * 1.17;
      line = word;
    } else {
      line = next;
    }
  }
  context.fillText(line, x, y);
  return y + size * 1.17;
}

// Compone la sequenza di immagini usando la posizione raggiunta nel tempo.
function drawSequence(context, exhibit) {
  const y = 350;
  const boxWidth = 372;
  for (const [index, term] of exhibit.terms.entries()) {
    const x = 72 + index * 462;
    context.fillStyle = '#1d2227';
    context.fillRect(x, y, boxWidth, 112);
    context.fillStyle = exhibit.accent;
    context.fillRect(x, y, boxWidth, 3);
    context.font = '400 34px Roboto, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(term, x + boxWidth / 2, y + 56, boxWidth - 40);
    if (index < exhibit.terms.length - 1) {
      context.font = '300 43px Roboto, sans-serif';
      context.fillText('→', x + boxWidth + 45, y + 56);
    }
  }
}

// Wikimedia Analytics API, November 2026, Italian, English, French and Portuguese Wikipedia.
const novemberViews = {user: 6537330043, spider: 1786019159, automated: 2841732244};

// Distribuisce i segni della visualizzazione Wikimedia sulla parete.
function drawWikimediaParticles(context, {title, accent}, face, width, height) {
  const particleCount = 12000;
  const automaticViews = novemberViews.spider + novemberViews.automated;
  const greenCount = Math.round(particleCount * automaticViews / (novemberViews.user + automaticViews));
  let seed = 105973 + face * 9337;
  // Genera una sequenza ripetibile per evitare che i punti cambino posizione a ogni ridisegno.
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = '400 7px monospace';
  // A ogni gruppo di segni associamo una lettera, un colore e una quantità.
  for (const [letter, color, count] of [
    ['H', accent, particleCount - greenCount],
    ['B', '#00ff00', greenCount],
  ]) {
    context.fillStyle = color;
    for (let particle = 0; particle < count; particle++) {
      const x = 4 + random() * (width - 8);
      const y = 4 + random() * (height - 8);
      context.globalAlpha = .46 + random() * .52;
      context.fillText(letter, x, y);
    }
  }
  context.globalAlpha = 1;

  if (face === 0) {
    drawRoomHeading(context, title, width, height, ['Wikipedia pageviews · November 2026']);
    context.save();
    context.shadowColor = '#101114';
    context.shadowBlur = 9;
    context.font = '400 16px Roboto, sans-serif';
    context.fillStyle = accent;
    context.textAlign = 'right';
    context.fillText('H · Attributed to users', width / 2 - 12, height / 2 + 82);
    context.fillStyle = '#00ff00';
    context.textAlign = 'left';
    context.fillText('B · Automated traffic', width / 2 + 12, height / 2 + 82);
    context.fillStyle = '#fff';
    context.textAlign = 'center';
    context.font = '300 20px Roboto, sans-serif';
    context.fillText('Who really inhabits the web?', width / 2, height / 2 + 123);
    context.restore();
  }
}

// Miquel-Ribé & Laniado (2018), Table 2, “CCC NO ILL %”.
// https://doi.org/10.3389/fphy.2018.00054
const wikipediaCoverage = [
  ['Afrikaans', 34.3], ['Arabic', 59.5], ['Basque', 50.6], ['Catalan', 68.7],
  ['Cebuano', 0.6], ['Chinese', 58.2], ['Czech', 60.3], ['Danish', 52.3],
  ['Dutch', 64.4], ['English', 55], ['Estonian', 64.4], ['Finnish', 70.2],
  ['French', 46.2], ['German', 60.1], ['Greek', 46.1], ['Guarani', 6.9],
  ['Hebrew', 50.3], ['Hungarian', 54.8], ['Icelandic', 66.1], ['Indonesian', 36.7],
  ['Italian', 54.5], ['Japanese', 75.9], ['Korean', 69.9], ['Macedonian', 41],
  ['Malay', 55.4], ['Nepali', 41.4], ['Norwegian', 54.3], ['Persian', 8.2],
  ['Polish', 58.1], ['Portuguese', 64.5], ['Romanian', 32.6], ['Russian', 44.6],
  ['Serbian', 25], ['Spanish', 44.3], ['Swahili', 46.8], ['Swedish', 72.5],
  ['Turkish', 36.4], ['Ukrainian', 43.1], ['Vietnamese', 72.8], ['Waray', 12.6],
];

// Compone il contenuto dedicato a Wikipedia sulla parete selezionata.
function drawWikipediaWall(context, {title, accent}, face, width, height) {
  const centerX = width / 2;
  const centerY = height / 2;
  // Start at the front wall, then continue around the room to the left.
  const wall = (4 - face) % 4;
  const editionsPerWall = 10;
  const editions = wikipediaCoverage.slice(wall * editionsPerWall, (wall + 1) * editionsPerWall);
  const sliceWidth = width / editionsPerWall;
  const particleSpacing = 5;
  let seed = wall + 1;
  // Genera una sequenza ripetibile per evitare che i punti cambino posizione a ogni ridisegno.
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  context.textBaseline = 'middle';
  context.textAlign = 'center';
  // Per ogni edizione linguistica ricaviamo la quota da rappresentare sulla parete.
  for (const [index, [language, percent]] of editions.entries()) {
    const left = index * sliceWidth;
    const center = left + sliceWidth / 2;
    const fillTop = height * (1 - percent / 100);

    context.fillStyle = accent;
    for (let y = height; y > fillTop; y -= particleSpacing) {
      const rowTop = Math.max(y - particleSpacing, fillTop);
      for (let x = left + 3; x < left + sliceWidth - particleSpacing; x += particleSpacing) {
        const size = Math.min(.65 + random() * 1.05, y - rowTop);
        context.globalAlpha = .25 + random() * .65;
        context.fillRect(
          x + random() * (particleSpacing - size),
          rowTop + random() * (y - rowTop - size),
          size,
          size,
        );
      }
    }
    context.globalAlpha = 1;
    context.fillStyle = '#424654';
    context.fillRect(left, 0, 1, height);

    context.fillStyle = '#fff';
    context.font = '300 16px Roboto, sans-serif';
    context.fillText(language, center, 22, sliceWidth - 14);
    context.fillStyle = accent;
    context.font = '300 16px Roboto, sans-serif';
    context.fillText(percent + '%', center, 42);
  }

  if (face !== 0) return;
  drawRoomHeading(context, title, width, height, [
    'A 2018 study of 40 Wikipedias measured how often',
    'local articles lacked links to other languages.',
    'When something is missing from the language we use,',
    'do we notice its absence, or does it become harder to imagine it is there?',
  ]);
}

// Dispone le immagini della rassegna sulla superficie della stanza.
function drawPressWall(context, events) {
  context.font = '300 18px Roboto, sans-serif';
  context.textAlign = 'left';
  context.textBaseline = 'top';
  context.fillStyle = '#e6e6e6';

  // Il riquadro di ciascun evento stabilisce posizione e allineamento della relativa immagine.
  for (const {image, frame, align, caption} of events) {
    if (!image.naturalWidth) continue;

    const [x, y, width, height] = frame;
    const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
    const imageWidth = image.naturalWidth * scale;
    const imageHeight = image.naturalHeight * scale;
    const imageX = align === 'right' ? x + width - imageWidth : x;
    context.drawImage(image, imageX, y, imageWidth, imageHeight);
    context.fillText(caption, imageX, y + imageHeight + 6, imageWidth);
  }
}

const timelineTitleGap = 238;
let timelineRequest;

// Prepara la sequenza temporale degli incidenti per la parete geopolitica.
function loadIncidentTimeline(width) {
  timelineRequest ??= loadGeopoliticsDataset().then(({incidents}) =>
    placeIncidentMarks(incidents, width));
  return timelineRequest;
}

// Converte gli eventi in posizioni grafiche lungo la linea del tempo.
function placeIncidentMarks(incidents, width) {
  const timelineLength = 4 * width - 2 * timelineTitleGap;
  const marks = Array.from({length: 4}, () => []);
  const dates = new Map();
  const undated = [];
  // Separiamo gli incidenti privi di data per evitare di attribuire loro una posizione temporale arbitraria.
  for (const [id, date] of incidents) {
    const time = date ? Date.parse(date) : NaN;
    if (!Number.isFinite(time)) {
      undated.push(id);
      continue;
    }
    const group = dates.get(time) ?? [];
    group.push(id);
    dates.set(time, group);
  }
  const orderedDates = [...dates].sort(([a], [b]) => a - b);
  const firstDate = orderedDates[0]?.[0] ?? 0;
  const lastDate = orderedDates.at(-1)?.[0] ?? firstDate;
  const endYear = 2026;
  const endDate = Math.max(lastDate, Date.UTC(endYear, 11, 31));
  const dateScale = (timelineLength - 8) / Math.max(1, endDate - firstDate);
  const firstX = width / 2 + timelineTitleGap;

  // Applica gli spostamenti previsti per distinguere i segni vicini.
  function place(id, offset, shift, size) {
    const position = (firstX + offset) % (4 * width);
    const wall = Math.floor(position / width);
    marks[wall].push({id, x: position - wall * width, shift, size});
  }

  // Distribuiamo gli incidenti con la stessa data senza perdere i singoli identificativi.
  for (const [time, group] of orderedDates) {
    const offset = 4 + (time - firstDate) * dateScale;
    // Incidents on the same recorded date retain the same horizontal coordinate.
    const lane = Math.min(7, 72 / Math.max(1, group.length - 1));
    group.forEach((id, i) => place(id, offset, (i - (group.length - 1) / 2) * lane, Math.min(7, lane)));
  }
  return {
    marks,
    undated,
    firstYear: orderedDates.length ? new Date(firstDate).getUTCFullYear() : null,
    lastYear: new Date(endDate).getUTCFullYear(),
    lastRecordedYear: orderedDates.length ? new Date(lastDate).getUTCFullYear() : null,
  };
}

// Disegna la cronologia usando le posizioni calcolate per gli incidenti.
function drawIncidentTimeline(context, width, height, title, wall, timeline) {
  const axis = height / 2;
  context.fillStyle = '#fff';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  if (wall === 0) {
    const center = width / 2;
    const leftEnd = center - timelineTitleGap;
    const rightStart = center + timelineTitleGap;
    drawRoomHeading(context, title, width, height);
    context.fillRect(0, axis - .5, leftEnd, 1);
    context.fillRect(rightStart, axis - .5, width - rightStart, 1);
    if (timeline && timeline.firstYear !== null) {
      context.font = '300 24px Roboto, sans-serif';
      context.fillText(String(timeline.firstYear), rightStart - 30, axis);
      context.fillText(String(timeline.lastYear), leftEnd + 30, axis);
    }
  } else {
    context.fillRect(0, axis - .5, width, 1);
  }

  if (!timeline) return;
  for (const {x, shift, size} of timeline.marks[wall]) {
    const y = axis + shift;
    const thickness = Math.min(1.4, size / 3);
    context.fillRect(x - size / 2, y - thickness / 2, size, thickness);
    context.fillRect(x - thickness / 2, y - size / 2, thickness, size);
  }
  if (wall === 0) {
    const center = width / 2;
    if (timeline.undated.length) {
      const undatedWidth = 378;
      const spacing = undatedWidth / timeline.undated.length;
      const markerY = axis + 74;
      context.fillStyle = '#fff';
      // Anche gli eventi senza una data disponibile ricevono un segno nella composizione.
      for (let i = 0; i < timeline.undated.length; i++) {
        const x = center - undatedWidth / 2 + spacing * (i + .5);
        context.fillRect(x - 1.5, markerY - .5, 3, 1);
        context.fillRect(x - .5, markerY - 1.5, 1, 3);
      }
      context.font = '300 17px Roboto, sans-serif';
      context.fillText(`${timeline.undated.length} records without a date`, center, markerY + 23);
    }
    if (timeline.lastRecordedYear < timeline.lastYear) {
      context.fillStyle = '#c9c4bf';
      context.font = '700 18px Roboto, sans-serif';
      context.fillText(`${timeline.lastRecordedYear + 1}–${timeline.lastYear} · A blank in this EuRepoC release`,
        center, axis + 131, 560);
      context.fillText('The attacks happened. These headlines show just a few.', center, axis + 156, 560);
    }
  }
}
