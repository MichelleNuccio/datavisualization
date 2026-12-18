'use strict';
const layers = [
  ['Infrastructure', ['ownership', 'cables', 'territory']],
  ['Satellites', ['orbit', 'coverage', 'ownership']],
  ['Protocols', ['governance', 'standards', 'access']],
  ['Connectivity', ['access', 'exclusion', 'rights']],
  ['Personal data', ['consent', 'tracking', 'identity']],
  ['Humans / bots', ['automation', 'traffic', 'agency']],
  ['Advertising', ['attention', 'profiling', 'value']],
  ['Language', ['visibility', 'access', 'bias']],
  ['Web remnants', ['memory', 'disappearance', 'traces']]
];
// Curated concept groups: these are illustrative relationships, not semantic scores.
const groups = [
  { words: ['access', 'coverage', 'exclusion', 'rights', 'visibility'], description: 'Who can connect, participate, and be seen? Access links protocols, connectivity, and language.' },
  { words: ['ownership', 'territory', 'governance', 'standards'], description: 'Control takes shape through infrastructure ownership, territorial boundaries, and the rules of the network.' },
  { words: ['consent', 'tracking', 'identity', 'profiling', 'traces'], description: 'Personal traces cross the boundary between consent, observation, and commercial profiling.' },
  { words: ['automation', 'traffic', 'agency', 'attention', 'value'], description: 'Human and automated activity intersect with attention and the economics of the internet.' },
  { words: ['memory', 'disappearance', 'traces', 'visibility'], description: 'What remains visible, what disappears, and which traces survive?' },
  { words: ['cables', 'orbit', 'coverage', 'territory'], description: 'Physical routes and orbital systems shape the reach of the network.' },
  { words: ['bias', 'language', 'visibility', 'access'], description: 'Language and bias shape which content can be found and accessed.' }
];
const tapes = document.getElementById('tapes');
const map = document.getElementById('map');
const svg = document.getElementById('connections');
let selected = 'access';
const toBinary = word => Array.from(word, character => character.charCodeAt(0).toString(2).padStart(8, '0'));
layers.forEach(([label, words], index) => {
  const row = document.createElement('section');
  row.className = 'tape';
  row.setAttribute('aria-label', `Layer ${index + 1}: ${label}`);
  const heading = document.createElement('div');
  heading.className = 'tape-label';
  const number = document.createElement('span');
  number.className = 'tape-number'; number.textContent = String(index + 1).padStart(2, '0');
  const title = document.createElement('h2'); title.textContent = label.toUpperCase();
  heading.append(number, title);
  const content = document.createElement('div'); content.className = 'tape-content';
  words.forEach(word => {
    const button = document.createElement('button');
    button.className = 'term'; button.dataset.word = word; button.dataset.layer = index;
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', `${word}, ${label}. Trace connections`);
    const name = document.createElement('span'); name.className = 'term-name'; name.textContent = word;
    const holes = document.createElement('span'); holes.className = 'punches'; holes.setAttribute('aria-hidden', 'true');
    toBinary(word).forEach(byte => Array.from(byte).forEach(bit => {
      const hole = document.createElement('span'); hole.className = `bit${bit === '1' ? ' one' : ''}`; holes.append(hole);
    }));
    button.append(name, holes); button.addEventListener('click', () => select(word)); content.append(button);
  });
  content.addEventListener('scroll', scheduleLines, { passive: true });
  row.append(heading, content);
  ['top', 'bottom'].forEach(position => {const feed = document.createElement('span'); feed.className = `feed ${position}`; feed.setAttribute('aria-hidden','true'); row.append(feed);});
  const edge = document.createElement('span'); edge.className='tape-end'; row.append(edge);
  tapes.append(row);
});
function select(word) {
  selected = word;
  const group = groups.find(group => group.words.includes(word));
  const related = group ? group.words : [];
  const buttons = [...document.querySelectorAll('.term')];
  map.classList.toggle('has-selection', Boolean(word));
  buttons.forEach(button => {
    const exact = Boolean(word) && button.dataset.word === word;
    const linked = Boolean(word) && !exact && related.includes(button.dataset.word);
    button.classList.toggle('selected', exact);
    button.classList.toggle('related', linked);
    button.classList.toggle('unrelated', Boolean(word) && !exact && !linked);
    button.setAttribute('aria-pressed', String(exact));
  });
  const exactCount = buttons.filter(button => word && button.dataset.word === word).length;
  document.getElementById('selected-term').textContent = word ? word.toUpperCase() : 'ALL TERMS';
  document.getElementById('match-count').textContent = word ? `${exactCount} ${exactCount === 1 ? 'LAYER' : 'LAYERS'}` : '';
  document.getElementById('selection-description').textContent = word ? group?.description || `Explore ${word} within the nine layers.` : 'Select any term. Solid blue marks repeat the word; dotted underlines show curated related concepts.';
  document.getElementById('clear-selection').hidden = !word;
  document.getElementById('decoder').hidden = !word;
  const binary = document.getElementById('binary-detail'); binary.replaceChildren();
  if (word) toBinary(word).forEach((byte, i) => {
    const column = document.createElement('div'); column.className = 'decoded-char';
    const character = document.createElement('strong'); character.textContent = word[i];
    const bits = document.createElement('code'); bits.textContent = byte;
    column.append(character, bits); binary.append(column);
  });
  scheduleLines();
}
let frame;
function scheduleLines() { cancelAnimationFrame(frame); frame = requestAnimationFrame(drawLines); }
function drawLines() {
  svg.replaceChildren();
  const bounds = map.getBoundingClientRect();
  svg.setAttribute('viewBox', `0 0 ${bounds.width} ${bounds.height}`);
  // Connect exact occurrences. Related concepts are independently marked with dotted underlines.
  const points = [...document.querySelectorAll('.term.selected')].map(button => {
    const name = button.querySelector('.term-name').getBoundingClientRect();
    const clip = button.parentElement.getBoundingClientRect();
    if (name.left < clip.left || name.right > clip.right) return null;
    return { x: name.left - bounds.left + name.width / 2, y: name.bottom - bounds.top + 4 };
  }).filter(Boolean);
  const ns = 'http://www.w3.org/2000/svg';
  points.forEach((point, index) => {
    if (index) {
      const previous = points[index - 1];
      const middle = (previous.y + point.y) / 2;
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', `M ${previous.x} ${previous.y} C ${previous.x} ${middle}, ${point.x} ${middle}, ${point.x} ${point.y}`);
      svg.append(path);
    }
    const dot = document.createElementNS(ns, 'circle');
    dot.setAttribute('cx', point.x); dot.setAttribute('cy', point.y); dot.setAttribute('r', '3'); svg.append(dot);
  });
}
document.getElementById('clear-selection').addEventListener('click', () => select(null));
document.getElementById('about-button').addEventListener('click', event => {
  const panel = document.getElementById('about'); panel.hidden = !panel.hidden;
  event.currentTarget.setAttribute('aria-expanded', String(!panel.hidden)); scheduleLines();
});
window.addEventListener('resize', scheduleLines);
new ResizeObserver(scheduleLines).observe(map);
if (document.fonts) document.fonts.ready.then(scheduleLines);
select(selected);
