const datasetUrl = new URL('../assets/content/layer-exhibits/geopolitics/eurepoc-1.3.2.json', import.meta.url);
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC',
});
let datasetRequest;

// Recupera i dati degli incidenti prima di costruire l’indice consultabile.
export function loadGeopoliticsDataset() {
  datasetRequest ??= fetch(datasetUrl).then(response => {
    if (!response.ok) throw new Error('EuRepoC data unavailable');
    return response.json();
  });
  return datasetRequest;
}

// Collega la ricerca, la paginazione e l’apertura dell’indice agli elementi della pagina.
export function connectGeopoliticsIndex() {
  const button = document.querySelector('#geopolitics-index-open');
  const dialog = document.querySelector('#geopolitics-index');
  const search = dialog.querySelector('input');
  const summary = dialog.querySelector('output');
  const table = dialog.querySelector('tbody');
  const previous = dialog.querySelector('#geopolitics-index-previous');
  const next = dialog.querySelector('#geopolitics-index-next');
  const pageSize = 40;
  let catalogue;
  let results = [];
  let page = 0;

  // Estrae solo la porzione dei risultati che appartiene alla pagina corrente.
  function renderPage() {
    const start = page * pageSize;
    const rows = results.slice(start, start + pageSize).map(({record: [id, date, name, country, type]}) => {
      const row = document.createElement('tr');
      for (const value of [date ? dateFormat.format(new Date(date)) : 'Date unknown', name, country || '—', type || '—']) {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.append(cell);
      }
      row.dataset.incidentId = String(id);
      return row;
    });
    table.replaceChildren(...rows);
    const count = results.length.toLocaleString('en');
    summary.value = rows.length ? `${start + 1}–${start + rows.length} of ${count} incidents` : 'No matching incidents';
    previous.disabled = page === 0;
    next.disabled = start + pageSize >= results.length;
  }

  // Riduce i risultati in base alla ricerca e riparte dalla prima pagina.
  function filter() {
    if (!catalogue) return;
    const terms = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    results = catalogue.filter(({searchText}) => terms.every(term => searchText.includes(term)));
    page = 0;
    renderPage();
  }

  // Apriamo il dialogo subito e scarichiamo il catalogo solo alla prima richiesta.
  button.addEventListener('click', async () => {
    dialog.showModal();
    if (catalogue) return;
    try {
      const {incidents} = await loadGeopoliticsDataset();
      // Prepariamo un testo ricercabile per ogni incidente così il filtro può confrontare più parole insieme.
      catalogue = incidents.map(record => ({record, searchText: record.join(' ').toLowerCase()}));
      filter();
    } catch {
      summary.value = 'The incident index could not be loaded.';
    }
  });
  // Una nuova ricerca aggiorna i risultati. Le frecce cambiano pagina mantenendo il filtro.
  search.addEventListener('input', filter);
  previous.addEventListener('click', () => {
    if (page > 0) {
      page--;
      renderPage();
    }
  });
  next.addEventListener('click', () => {
    if ((page + 1) * pageSize < results.length) {
      page++;
      renderPage();
    }
  });

  return visible => { button.hidden = !visible; };
}
