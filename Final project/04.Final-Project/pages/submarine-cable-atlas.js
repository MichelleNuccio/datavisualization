// The first plane shares its live canvas engine with the blue desktop workspace.
// Carica i dati JSON e riusa il motore grafico del desktop dei cavi sul primo piano.
export async function createCableAtlas(canvas){
  const root=new URL('../assets/content/submarine-cables/',import.meta.url),ctx=canvas.getContext('2d');
  ctx.fillStyle='#0000ff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#f3f1dd';ctx.font='24px monospace';ctx.fillText('01 / OPENING SUBMARINE NETWORKS',25,42);
  // Verifichiamo la risposta prima di passare i dati al modulo condiviso con il desktop.
  const response=await fetch(new URL('cables.json',root));if(!response.ok)throw Error('Cable data unavailable');const data=await response.json();
  const {createCableScene}=await import(new URL('../cable-desktop/cable-scene.js?v=runtime-2',import.meta.url).href);
  createCableScene({canvas,data});
}
