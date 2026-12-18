// 1. Recuperiamo gli elementi tramite id. Il contesto 2D fornisce i comandi per disegnare sul canvas.
const canvas = document.getElementById("hilbert-map");
const context = canvas.getContext("2d");
const mapStatus = document.getElementById("map-status");
const cellDetails = document.getElementById("cell-details");
const registryFilter = document.getElementById("registry-filter");

// 2. Questi percorsi della versione statica restano inutilizzati. Qui loadData legge embeddedCounts.
const dataFolder = "./data/";

const files = [
  "delegated-afrinic-latest",
  "delegated-apnic-latest",
  "delegated-arin-extended-latest",
  "delegated-lacnic-latest",
  "delegated-ripencc-latest"
];

// 3. La stessa chiave serve a trovare sia il colore del quadrato sia il nome da mostrare nei dettagli.
const colors = {
  afrinic: "#ffff00",
  apnic: "#0000ff",
  arin: "#00ffff",
  lacnic: "#00ff00",
  ripencc: "#ff00ff"
};

const registryNames = {
  afrinic: "AFRINIC",
  apnic: "APNIC",
  arin: "ARIN",
  lacnic: "LACNIC",
  ripencc: "RIPE NCC"
};

// 4. Le 256 × 256 celle coprono tutti i blocchi /16. Con 4 pixel per lato otteniamo un canvas di 1024 × 1024.
const size = 256;
const cellPixels = 4;
const addressesPerCell = 65536;

canvas.width = size * cellPixels;
canvas.height = size * cellPixels;

// 5. records contiene gli intervalli, cells i conteggi aggregati. ready blocca le interazioni durante la preparazione.
const registries = Object.keys(colors);
const numberFormat = new Intl.NumberFormat("en-US");

let records = [];
let cells = [];
let cellAtPosition = [];
let ready = false;

// 6. Aggiorniamo le istruzioni perché il filtro mostra anche i registri minoritari in una cella.
document.querySelector('label[for="registry-filter"]').textContent =
  "Filter by registry";

const mapDescription = document.getElementById("map-description");

mapDescription.textContent =
  "256 × 256 cells · 65,536 addresses per /16 cell. " +
  "Position follows numerical address order, not geography. " +
  "All registries: color indicates the dominant registry. " +
  "Filtered view: colored cells contain addresses from the selected " +
  "registry, which may occupy only part of a cell. " +
  "Black cells are not necessarily unused space.";

// 7. Trattiamo i quattro numeri come cifre in base 256. Per esempio 0.0.1.2 vale 256 + 2 = 258. Questo passaggio serve solo nella versione statica.
function ipToNumber(ip) {
  const parts = ip.split(".").map(Number);

  // Ogni parte, detta ottetto, deve essere un intero da 0 a 255. Un errore interrompe il caricamento.
  if (
    parts.length !== 4 ||
    parts.some(part =>
      !Number.isInteger(part) || part < 0 || part > 255
    )
  ) {
    throw new Error(`Invalid IPv4 address: ${ip}`);
  }

  return (
    parts[0] * 256 ** 3 +
    parts[1] * 256 ** 2 +
    parts[2] * 256 +
    parts[3]
  );
}

// 8. Ricaviamo i quattro ottetti con divisioni e resti e li uniamo con i punti per mostrarli a schermo.
function numberToIp(number) {
  return [
    Math.floor(number / 256 ** 3),
    Math.floor(number / 256 ** 2) % 256,
    Math.floor(number / 256) % 256,
    number % 256
  ].join(".");
}

// 9. Leggiamo una riga alla volta. Il separatore | divide campi come registro, tipo, indirizzo iniziale e quantità. Questo passaggio serve solo nella versione statica.
function parseFile(text) {
  const parsedRecords = [];
  const lines = text.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();

    // Con continue passiamo alla prossima riga se questa è vuota o contiene un commento.
    if (line === "" || line.startsWith("#")) {
      continue;
    }

    const fields = line.split("|");

    // Scartiamo intestazioni, riepiloghi e risorse diverse da IPv4.
    if (
      fields.length < 7 ||
      fields[2] !== "ipv4" ||
      fields[3] === "*"
    ) {
      continue;
    }

    // Teniamo solo gli stati allocated e assigned, escludendo anche gli indirizzi riservati.
    const status = fields[6];

    if (status !== "allocated" && status !== "assigned") {
      continue;
    }

    const registry = fields[0];
    const start = ipToNumber(fields[3]);
    const count = Number(fields[4]);

    // Verifichiamo il registro, la quantità e i limiti IPv4. L’ultimo indirizzo è incluso, quindi sottraiamo uno.
    if (
      !registries.includes(registry) ||
      !Number.isInteger(count) ||
      count <= 0 ||
      start + count > 2 ** 32
    ) {
      throw new Error(`Invalid IPv4 record: ${line}`);
    }

    // Salviamo i valori in un oggetto per poter usare i nomi dei campi al posto delle posizioni nella riga.
    parsedRecords.push({
      registry: registry,
      country: fields[1],
      start: start,
      end: start + count - 1,
      count: count,
      date: fields[5],
      status: status
    });
  }

  return parsedRecords;
}

// 10. Ordinando per inizio basta confrontare intervalli consecutivi per rilevare un doppio conteggio. Questo passaggio serve solo nella versione statica.
function checkOverlaps() {
  const sortedRecords = [...records].sort(
    (a, b) => a.start - b.start
  );

  let previousEnd = -1;

  for (const record of sortedRecords) {
    if (record.start <= previousEnd) {
      throw new Error(
        `Overlapping records near ${numberToIp(record.start)}`
      );
    }

    previousEnd = record.end;
  }
}

// 11. La curva di Hilbert trasforma un indice in coordinate (x, y). Due indici consecutivi condividono un lato.
function hilbertPosition(index) {
  let x = 0;
  let y = 0;
  let remaining = index;

  // A ogni passo raddoppiamo il lato. Due bit scelgono uno dei quattro quadranti. ^ è XOR e vale 1 se i bit sono diversi.
  for (let scale = 1; scale < size; scale *= 2) {
    const rx = Math.floor(remaining / 2) % 2;
    const ry = (remaining % 2) ^ rx;

    // Riflettiamo le coordinate quando necessario e scambiamo x e y per collegare i tratti della curva.
    if (ry === 0) {
      if (rx === 1) {
        x = scale - 1 - x;
        y = scale - 1 - y;
      }

      const previousX = x;
      x = y;
      y = previousX;
    }

    // Trasliamo il punto nel quadrante scelto. Dividere per 4 e arrotondare in basso elimina i due bit già usati.
    x += scale * rx;
    y += scale * ry;
    remaining = Math.floor(remaining / 4);
  }

  return { x, y };
}

// 12. Prepariamo la griglia e sommiamo gli indirizzi di ciascun registro separatamente.
function buildCells() {
  cells = [];
  cellAtPosition = new Array(size * size);

  // Un /16 fissa i primi 16 bit. Per esempio 1.2.0.0 fino a 1.2.255.255 occupa la cella di indice 1 × 256 + 2 = 258.
  for (let index = 0; index < size * size; index++) {
    const position = hilbertPosition(index);
    const counts = {};

    for (const registry of registries) {
      counts[registry] = 0;
    }

    cells.push({
      index: index,
      x: position.x,
      y: position.y,
      counts: counts,
      total: 0,
      dominantRegistry: null
    });

    // La tabella inversa permette di risalire dalla posizione sullo schermo all’indice lungo la curva.
    cellAtPosition[position.y * size + position.x] = index;
  }

  // Dividendo gli estremi per 65.536 e prendendo la parte intera troviamo la prima e l’ultima cella coinvolte.
  for (const record of records) {
    const firstCell = Math.floor(record.start / addressesPerCell);
    const lastCell = Math.floor(record.end / addressesPerCell);

    for (let index = firstCell; index <= lastCell; index++) {
      const cellStart = index * addressesPerCell;
      const cellEnd = cellStart + addressesPerCell - 1;

      // L’intersezione comincia all’inizio più alto e termina alla fine più bassa. Da 8 a 10 contiamo 3 indirizzi, quindi +1.
      const overlapStart = Math.max(record.start, cellStart);
      const overlapEnd = Math.min(record.end, cellEnd);
      const count = overlapEnd - overlapStart + 1;

      cells[index].counts[record.registry] += count;
      cells[index].total += count;
    }
  }

  // Per scegliere il colore della vista completa cerchiamo il conteggio più alto.
  // Il confronto stretto > mantiene il primo registro in legenda in caso di parità.
  for (const cell of cells) {
    let largestCount = 0;

    for (const registry of registries) {
      if (cell.counts[registry] > largestCount) {
        largestCount = cell.counts[registry];
        cell.dominantRegistry = registry;
      }
    }
  }
}

// 13. Con un filtro basta che il registro abbia almeno un indirizzo nella cella, anche se un altro ne ha di più.
function isCellVisible(cell) {
  const selectedRegistry = registryFilter.value;

  if (selectedRegistry === "all") {
    return cell.total > 0;
  }

  return cell.counts[selectedRegistry] > 0;
}

// 14. Ridisegniamo la mappa dai conteggi già calcolati ogni volta che cambia il filtro.
function drawMap() {
  const selectedRegistry = registryFilter.value;

  // Ripartiamo dal nero per cancellare i colori della vista precedente.
  context.globalAlpha = 1;
  context.fillStyle = "#000000";
  context.fillRect(0, 0, canvas.width, canvas.height);

  let visibleCount = 0;

  for (const cell of cells) {
    // Saltiamo le celle escluse dal filtro o prive di indirizzi validi.
    if (!isCellVisible(cell)) {
      continue;
    }

    visibleCount += 1;

    // Nella vista completa usiamo il registro dominante. Con il filtro usiamo il colore del registro scelto.
    const registry = selectedRegistry === "all"
      ? cell.dominantRegistry
      : selectedRegistry;

    context.fillStyle = colors[registry];

    // Moltiplichiamo le coordinate per i pixel di ogni cella e lasciamo uno spazio nero tra quadrati vicini.
    context.fillRect(
      cell.x * cellPixels + 0.5,
      cell.y * cellPixels + 0.5,
      cellPixels - 1,
      cellPixels - 1
    );
  }

  // Aggiorniamo il riepilogo per indicare quante celle soddisfano la selezione.
  if (selectedRegistry === "all") {
    mapStatus.textContent =
      `${numberFormat.format(records.length)} IPv4 records mapped. ` +
      `${numberFormat.format(visibleCount)} /16 cells contain records.`;
  } else {
    mapStatus.textContent =
      `${numberFormat.format(visibleCount)} /16 cells contain ` +
      `${registryNames[selectedRegistry]} addresses.`;
  }
}

// 15. Dall’indice ricostruiamo il primo e l’ultimo indirizzo del blocco da mostrare nel pannello.
function showCellDetails(cell) {
  const selectedRegistry = registryFilter.value;
  const start = cell.index * addressesPerCell;
  const end = start + addressesPerCell - 1;

  const lines = [
    `Block: ${numberToIp(start)}/16`,
    `From: ${numberToIp(start)}`,
    `To: ${numberToIp(end)}`
  ];

  // Con il filtro attivo isoliamo la quota del registro selezionato.
  if (selectedRegistry !== "all") {
    const count = cell.counts[selectedRegistry];
    const percentage = count / addressesPerCell * 100;

    lines.push(
      "",
      `Selected: ${registryNames[selectedRegistry]}`,
      `Addresses: ${numberFormat.format(count)}`,
      `Share of /16 cell: ${percentage.toFixed(2)}%`
    );
  }

  // Sommiamo i contributi di tutti i registri per descrivere la copertura complessiva.
  const coverage = cell.total / addressesPerCell * 100;

  lines.push(
    "",
    `Total registered: ${numberFormat.format(cell.total)}`,
    `Total cell coverage: ${coverage.toFixed(2)}%`,
    "",
    "Addresses by registry:"
  );

  // Elenchiamo anche gli altri contributi perché un solo colore può rappresentare una cella condivisa.
  for (const registry of registries) {
    lines.push(
      `${registryNames[registry]}: ` +
      numberFormat.format(cell.counts[registry])
    );
  }

  // Segnaliamo la prima e l’ultima cella per orientarsi lungo la curva.
  if (cell.index === 0) {
    lines.push("", "Start of the IPv4 address sequence.");
  }

  if (cell.index === size * size - 1) {
    lines.push("", "End of the IPv4 address sequence.");
  }

  cellDetails.textContent = lines.join("\n");
}

// 16. Dal puntatore risaliamo alla cella anche se il CSS ha ridimensionato la mappa.
function inspectCell(event) {
  if (!ready) return;

  const bounds = canvas.getBoundingClientRect();
  const style = getComputedStyle(canvas);

  // Sottraiamo i bordi per misurare solo la superficie disegnabile.
  const leftBorder = parseFloat(style.borderLeftWidth) || 0;
  const rightBorder = parseFloat(style.borderRightWidth) || 0;
  const topBorder = parseFloat(style.borderTopWidth) || 0;
  const bottomBorder = parseFloat(style.borderBottomWidth) || 0;

  const displayWidth = bounds.width - leftBorder - rightBorder;
  const displayHeight = bounds.height - topBorder - bottomBorder;

  if (displayWidth <= 0 || displayHeight <= 0) return;

  // Dividiamo per la dimensione visibile e moltiplichiamo per 256. A metà larghezza siamo nella colonna 128.
  const localX = event.clientX - bounds.left - leftBorder;
  const localY = event.clientY - bounds.top - topBorder;

  const x = Math.floor(localX / displayWidth * size);
  const y = Math.floor(localY / displayHeight * size);

  if (x < 0 || x >= size || y < 0 || y >= size) {
    return;
  }

  const index = cellAtPosition[y * size + x];
  const cell = cells[index];

  // Se la cella è nascosta dal filtro evitiamo di mostrare conteggi fuori selezione.
  if (!isCellVisible(cell)) {
    cellDetails.textContent = registryFilter.value === "all"
      ? "No allocated or assigned records in this cell."
      : "No addresses from the selected registry in this cell.";

    return;
  }

  showCellDetails(cell);
}

// 17. Movimento del puntatore e tocco richiamano la stessa funzione di ispezione.
canvas.addEventListener("pointermove", inspectCell);
canvas.addEventListener("click", inspectCell);

// 18. Al cambio di registro ridisegniamo e cancelliamo i dettagli della selezione precedente.
registryFilter.addEventListener("change", () => {
  if (!ready) return;

  drawMap();

  cellDetails.textContent =
    "Hover over or tap a colored cell to inspect it.";
});

// 19. Leggiamo i conteggi già aggregati inclusi nella pagina.
async function loadData() {
  records = [];
  ready = false;
  registryFilter.disabled = true;
  mapStatus.textContent = "Loading IPv4 records…";

  try {
    // await attende ogni risposta prima di passare al file successivo. Usiamo un server locale per le richieste fetch.
    for (const file of files) {
      const response = await fetch(`${dataFolder}${file}`);

      if (!response.ok) {
        throw new Error(`${file}: HTTP ${response.status}`);
      }

      const text = await response.text();
      const fileRecords = parseFile(text);

      for (const record of fileRecords) {
        records.push(record);
      }
    }

    // Se nessuna riga supera i controlli segnaliamo il problema invece di mostrare una mappa vuota.
    if (records.length === 0) {
      throw new Error("No allocated or assigned IPv4 records found");
    }

    // Controlliamo gli intervalli prima di sommarli, poi disegniamo una sola volta.
    checkOverlaps();
    buildCells();
    drawMap();

    // Ora tutti i dati sono disponibili e possiamo attivare il menu.
    ready = true;
    registryFilter.disabled = false;

    cellDetails.textContent =
      "Hover over or tap a colored cell to inspect it.";

  } catch (error) {
    // In caso di errore puliamo la mappa e mostriamo il motivo nel pannello e nella console.
    context.clearRect(0, 0, canvas.width, canvas.height);
    ready = false;
    registryFilter.disabled = true;

    mapStatus.textContent =
      `Unable to build the map: ${error.message}.`;

    console.error(error);
  }
}

// 20. Qui parte il programma. Per seguire il flusso di esecuzione torna a loadData nel blocco 19.
loadData();