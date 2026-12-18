// Le pareti condividono la stessa funzione per i titoli e scelgono i contenuti in base al piano.
import {drawRoomHeading} from './room-heading.js';
import {createLayerExhibitWall, getLayerExhibit} from './layer-exhibits.js?v=main-wall-heading';

// Prepara i livelli visitabili, la camera interna e i comandi per il movimento.
export function createExploration({THREE, model, surface, texture, planeTextures=new Map([[2,texture]]), orbitCamera, controls, onCamera, onLevel, barcodePatterns, layerStories, ownershipProjection}) {
  const enter=document.querySelector('#enter-vortex'), levelsUI=document.querySelector('#level-list');
  const rotation=document.querySelector('#rotation'), stretch=document.querySelector('#wall-height');
  // Conserviamo posizione, direzione dello sguardo e tasti premuti tra due fotogrammi.
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let inside=false, chosen=2, yaw=0, pitch=-.22, drag=null, wallFactor=1, shouldOrbit=!reduce, transition=null;
  const keys=new Set(), walls=[], originals=[];
  const galleryWalls = [];
  let galleryTime = 0;
  let entry = null;
  const entryDuration = 1.25;
  // Salviamo i materiali originali prima di modificare la trasparenza e ricaviamo i piani dalle quote dei vertici.
  model.updateMatrixWorld(true);
  model.traverse(object=>{if(object.material) originals.push({object,opacity:object.material.opacity,transparent:object.material.transparent,materialVisible:object.material.visible,objectVisible:object.visible});});
  const position=surface.geometry.getAttribute('position');
  const heights=[...new Set(Array.from({length:position.count},(_,i)=>position.getY(i).toFixed(7)))].map(Number).sort((a,b)=>b-a);
  const rooms=new THREE.Group();rooms.name='Vertical data rooms';surface.add(rooms);
  const interiorWall = new THREE.MeshBasicMaterial({color:0x101114,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
  const interiorFloor = new THREE.MeshBasicMaterial({color:0x171a19,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
  const interiorCeiling = new THREE.MeshBasicMaterial({color:0x0a0b0d,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});

  const barcodeGeometry = new THREE.PlaneGeometry(1, 1);
  // I materiali delle barre permettono di riconoscere le pareti durante la trasformazione.
  const barcodeMaterials = barcodePatterns.map(bands => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 4;
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    // Ogni intervallo definisce il colore di una parte della fascia sulla parete.
    for (const {start, end, color} of bands) {
      context.fillStyle = color;
      context.fillRect(12 + start, 0, end - start, canvas.height);
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = texture?.anisotropy ?? 1;
    return new THREE.MeshBasicMaterial({map});
  });

  // Costruisce il pannello che presenta la storia del livello sulla parete.
  function makeStoryPanel(story, playable) {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 380;
    const context = canvas.getContext('2d');
    context.fillStyle = '#101010';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#fff';
    context.font = '300 28px Roboto, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    const lines = [];
    let line = '';
    // Verifichiamo la larghezza delle parole prima di mandare a capo il testo del racconto.
    for (const word of story.split(' ')) {
      const next = line ? line + ' ' + word : word;
      if (line && context.measureText(next).width > 1080) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    lines.push(line);
    const lineHeight = Math.min(42, (canvas.height - (playable ? 160 : 52)) / lines.length);
    lines.forEach((text, index) => {
      context.fillText(text, canvas.width / 2, canvas.height / 2 + (index - (lines.length - 1) / 2) * lineHeight);
    });
    if (playable) {
      context.font = '600 34px monospace';
      context.fillText('OWNERSHIP', canvas.width / 2, 58);
      context.fillStyle = '#00ff00';
      context.font = '500 32px monospace';
      context.fillText('▶', canvas.width / 2, 342);
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Mesh(barcodeGeometry, new THREE.MeshBasicMaterial({map}));
  }

  // Chiude la stanza collegando gli angoli al centro della superficie.
  function roomCap(corners, center, ceiling){
    const vertices = [];
    for (let i = 0; i < corners.length; i++) {
      const a = corners[i];
      const b = corners[(i + 1) % corners.length];
      for (const point of ceiling ? [center,a,b] : [center,b,a]) {
        vertices.push(point.x, 0, point.z);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    return new THREE.Mesh(geometry,ceiling ? interiorCeiling : interiorFloor);
  }

  // Adatta dimensioni e posizione del pannello allo spazio della parete.
  function fitWallPanel(panel, width, height, base){
    const {image} = panel.material.map;
    const aspect = image.width / image.height;
    const panelWidth = Math.min(width, height * aspect) * .94;
    panel.scale.set(panelWidth, panelWidth / aspect, 1);
    panel.position.y = base + height / 2;
    panel.visible = height > 0;
  }
  // Per ogni quota creiamo una stanza, i materiali e il pulsante che permette di selezionarla.
  const levels=heights.map((height,index)=>{
    const unique=new Map();
    for(let i=0;i<position.count;i++)if(Math.abs(position.getY(i)-height)<1e-6){const p=new THREE.Vector3().fromBufferAttribute(position,i);unique.set(`${p.x.toFixed(7)},${p.z.toFixed(7)}`,p);}
    const corners=[...unique.values()];
    const center=corners.reduce((a,p)=>a.add(p),new THREE.Vector3()).multiplyScalar(1/corners.length);
    corners.sort((a,b)=>Math.atan2(a.z-center.z,a.x-center.x)-Math.atan2(b.z-center.z,b.x-center.x));
    const wallHeight=index===0?.0105:Math.min(.0115,(heights[index-1]-height)*.92);
    const edgeLength = corners[0].distanceTo(corners[1]);
    const roomWidth = Math.max(edgeLength * 2.2, .062);
    const roomCorners = corners.map(corner => center.clone().lerp(corner, roomWidth / edgeLength));
    const centerWorld = surface.localToWorld(center.clone());
    const direction = new THREE.Vector3();
    let frontEdge = 0;
    const wallHeadings = [];
    let bestAlignment = -Infinity;
    // Due angoli consecutivi del pavimento individuano la base di una parete.
    roomCorners.forEach((corner, edge) => {
      direction.copy(corner).lerp(roomCorners[(edge + 1) % roomCorners.length], .5);
      surface.localToWorld(direction).sub(centerWorld);
      direction.y = 0;
      direction.normalize();
      if (-direction.z > bestAlignment) {
        bestAlignment = -direction.z;
        frontEdge = edge;
      }
      wallHeadings.push(Math.atan2(-direction.x, -direction.z));
    });
    const interiorHeight = THREE.MathUtils.clamp(roomWidth * .42, .026, .048);
    const floor = roomCap(roomCorners, center, false);
    const ceiling = roomCap(roomCorners, center, true);
    rooms.add(floor, ceiling);
    const wallTexture=planeTextures.get(index);
    const exhibit = getLayerExhibit(index);
    const exhibitFront = exhibit?.accessibility ? (frontEdge + roomCorners.length - 1) % roomCorners.length : frontEdge;
    const titleEdge = (exhibitFront + (exhibit?.titleFace ?? 0)) % roomCorners.length;
    for(let edge=0;edge<roomCorners.length;edge++){
      const a=roomCorners[edge], b=roomCorners[(edge+1)%roomCorners.length];
      const vertices=[a.x,height,a.z,b.x,height,b.z,a.x,height+wallHeight,a.z,b.x,height,b.z,b.x,height+wallHeight,b.z,a.x,height+wallHeight,a.z];
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
      const material=new THREE.MeshBasicMaterial({color:0x8585ff,side:THREE.DoubleSide,transparent:true,opacity:.045,depthWrite:false});
      const wall=new THREE.Mesh(geometry,material);wall.renderOrder=4;rooms.add(wall);
      const border=new THREE.LineSegments(new THREE.EdgesGeometry(geometry),new THREE.LineBasicMaterial({color:0x00ff00,transparent:true,opacity:.25,depthWrite:false}));
      rooms.add(border);
      const width = a.distanceTo(b);
      const wallCenter = a.clone().lerp(b, .5);
      wallCenter.add(new THREE.Vector3().subVectors(center, wallCenter).normalize().multiplyScalar(.00012));
      const wallAngle = Math.atan2(a.z - b.z, b.x - a.x);
      const barcode = new THREE.Mesh(barcodeGeometry, barcodeMaterials[index]);
      barcode.position.copy(wallCenter);
      barcode.rotation.y = wallAngle;
      rooms.add(barcode);
      const storyPanel = !exhibit && index !== heights.length - 1 && !(index === 0 && ownershipProjection) && edge === frontEdge && layerStories[index] ? makeStoryPanel(layerStories[index], false) : null;
      // Se la stanza ha un pannello narrativo lo adattiamo alle misure della faccia.
      if (storyPanel) {
        storyPanel.position.copy(wallCenter);
        storyPanel.position.lerp(center, .005);
        storyPanel.rotation.y = wallAngle;
        rooms.add(storyPanel);
      }
      let panel = null;
      if (wallTexture) {
        panel = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
          map: wallTexture, side: THREE.DoubleSide, transparent: true, opacity: .72, depthWrite: false,
        }));
        panel.position.copy(wallCenter);
        panel.rotation.y = wallAngle;
        panel.renderOrder = 5;
        fitWallPanel(panel, width, wallHeight, height);
        rooms.add(panel);
      }
      let projectionPanel = null;
      // La prima stanza riceve la proiezione sincronizzata dei cavi e dei satelliti.
      if (index === 0 && ownershipProjection) {
        const order = (edge - frontEdge + roomCorners.length) % roomCorners.length;
        const canvas = ownershipProjection.addWall(width, interiorHeight, order, () => { projectionTexture.needsUpdate = true; });
        const projectionTexture = new THREE.CanvasTexture(canvas);
        projectionTexture.colorSpace = THREE.SRGBColorSpace;
        projectionTexture.anisotropy = texture?.anisotropy ?? 1;
        projectionPanel = new THREE.Mesh(barcodeGeometry, new THREE.MeshBasicMaterial({map: projectionTexture}));
        projectionPanel.position.copy(wallCenter).lerp(center, .012);
        projectionPanel.rotation.y = wallAngle;
        projectionPanel.visible = false;
        rooms.add(projectionPanel);
      }
      let galleryPanel = null;
      // L’ultimo piano ospita la galleria delle pagine web di Resistance.
      if (index === heights.length - 1) {
        const order = (edge - frontEdge + roomCorners.length) % roomCorners.length;
        const projection = createResistanceWall(THREE, order, texture?.anisotropy ?? 1);
        galleryPanel = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), projection.material);
        galleryPanel.userData.drawProjection = projection.draw;
        galleryPanel.position.copy(wallCenter);
        galleryPanel.rotation.y = wallAngle;
        galleryPanel.visible = false;
        rooms.add(galleryPanel);
        galleryWalls.push(galleryPanel);
      }
      let exhibitPanel = null;
      // Per i livelli dotati di una scheda espositiva prepariamo il contenuto della faccia corrente.
      if (exhibit) {
        const face = (edge - exhibitFront + roomCorners.length) % roomCorners.length;
        const art = createLayerExhibitWall(THREE, exhibit, face, texture?.anisotropy ?? 1);
        exhibitPanel = new THREE.Mesh(barcodeGeometry, art);
        exhibitPanel.position.copy(wallCenter);
        exhibitPanel.rotation.y = wallAngle;
        exhibitPanel.visible = false;
        rooms.add(exhibitPanel);
      }
      walls.push({wall,border,panel,barcode,storyPanel,projectionPanel,galleryPanel,exhibitPanel,width,height,wallHeight,interiorHeight,material,index});
    }
    const button=document.createElement('button');button.type='button';
    const number=document.createElement('span');number.textContent=String(index+1).padStart(2,'0');
    const name=document.createElement('span');name.textContent=exhibit?.title ?? (index === 0 ? 'Ownership' : 'Resistance');
    const state=document.createElement('small');state.textContent='● CONTENT';
    button.append(number,name,state);button.setAttribute('aria-label',`Select level ${index+1}: ${name.textContent}`);button.setAttribute('aria-current',String(index===chosen));
    // Il pulsante conserva l’indice del suo livello per selezionarlo al clic.
    button.addEventListener('click',()=>selectLevel(index));levelsUI.append(button);
    return {height,center,corners,heading: wallHeadings[titleEdge],roomWidth,interiorHeight,floor,ceiling,button};
  });
  ownershipProjection?.draw();
  if (ownershipProjection) document.fonts.load('300 54px Roboto').then(() => ownershipProjection.draw()).catch(() => {});
  // Il contorno segnala il piano selezionato. La camera prospettica serve invece per la visita interna.
  const selectionOutline=new THREE.LineLoop(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0x00ff00,depthTest:false,transparent:true,opacity:1}));
  selectionOutline.name='Selected plane outline';selectionOutline.renderOrder=20;rooms.add(selectionOutline);
  const eye=new THREE.PerspectiveCamera(76,1,.001,40);eye.rotation.order='YXZ';
  const worldCenter=index=>surface.localToWorld(levels[index].center.clone());
  // Applichiamo prima la rotazione orizzontale e poi quella verticale per orientare la camera interna.
  const face=()=>{eye.rotation.set(pitch,yaw,0,'YXZ');};
  // Ripristina i materiali del modello quando cambia la modalità di esplorazione.
  function setOriginalMaterials(active){
    for(const {object,opacity,transparent,materialVisible,objectVisible} of originals){
      if(object.userData.contentPlane!==undefined){object.visible=!active;continue;}
      // Material visibility hides each original mesh without hiding its wall children.
      object.material.visible=active?false:materialVisible;
      object.visible=objectVisible;
      object.material.transparent=active||transparent;
      object.material.opacity=active?0:Math.min(opacity,object.isLine?.15:.10);
      object.material.needsUpdate=true;
    }
  }
  // Stabilisce quali contenuti mostrare in base alla stanza e alla modalità attive.
  function refreshContentVisibility(){
    model.traverse(object=>{
      if(!object.isMesh||object.userData.contentPlane===undefined)return;
      object.visible=!inside;
      const active=object.userData.contentPlane===chosen;
      object.material.transparent=true;object.material.depthWrite=false;
      object.material.opacity=active?1:(inside?.10:.20);
    });
    updateRoomLayout();
    surface.material.visible=!inside;
    selectionOutline.visible=!inside;
  }
  // Ricalcola le pareti e i pannelli quando cambiano le dimensioni della stanza.
  function updateRoomLayout(){
    levels.forEach(({height,interiorHeight,floor,ceiling}, index) => {
      floor.visible = ceiling.visible = inside && index === chosen && wallFactor > 0;
      floor.position.y = height - interiorHeight * wallFactor / 2;
      ceiling.position.y = height + interiorHeight * wallFactor / 2;
    });
    for (const {wall,border,panel,barcode,storyPanel,projectionPanel,galleryPanel,exhibitPanel,width,height,wallHeight,interiorHeight,material,index} of walls) {
      const active = index === chosen;
      const enclosed = inside && active;
      const heightNow = (enclosed ? interiorHeight : wallHeight) * wallFactor;
      const base = enclosed ? height - heightNow / 2 : height;
      const shown = (!inside || active) && heightNow > 0;
      wall.visible = border.visible = shown;
      wall.material = enclosed ? interiorWall : material;
      material.opacity = active ? .09 : .025;
      border.material.opacity = active ? 1 : .28;
      const attr = wall.geometry.getAttribute('position');
      const top = [false,false,true,false,true,true];
      // Aggiorniamo le coordinate dei vertici quando il cursore modifica l’altezza delle pareti.
      for (let vertex = 0; vertex < attr.count; vertex++) {
        attr.setY(vertex, base + (top[vertex] ? heightNow : 0));
      }
      attr.needsUpdate = true;
      wall.geometry.computeBoundingSphere();
      border.geometry.dispose();
      border.geometry = new THREE.EdgesGeometry(wall.geometry);
      barcode.position.y = base + heightNow / 2;
      barcode.scale.set(width, heightNow, 1);
      const projecting = Boolean(projectionPanel);
      barcode.visible = enclosed && shown && !projecting && !galleryPanel && !exhibitPanel;
      for (const content of [galleryPanel, exhibitPanel]) {
        if (!content) continue;
        content.position.y = barcode.position.y;
        content.scale.set(width, heightNow, 1);
        content.visible = enclosed && shown;
      }
      if (storyPanel) {
        const storyWidth = Math.min(width * .78, heightNow * .78 * 1200 / 380);
        storyPanel.position.y = barcode.position.y;
        storyPanel.scale.set(storyWidth, storyWidth * 380 / 1200, 1);
        storyPanel.visible = barcode.visible;
      }
      if (panel) {
        fitWallPanel(panel, width, heightNow, base);
        panel.visible = shown && !inside;
        panel.material.opacity = active ? (inside ? 1 : .80) : .09;
      }
      if (projectionPanel) {
        projectionPanel.position.y = base + heightNow / 2;
        projectionPanel.scale.set(width, heightNow, 1);
        projectionPanel.visible = enclosed && shown && projecting;
      }
    }
  }

  // Aggiorna i comandi e il nome del livello scelto.
  function refreshLevel(){
    onLevel?.(chosen);
    levels.forEach((level,i)=>level.button.setAttribute('aria-current',String(i===chosen)));
    document.querySelector('#selected-level').value=`${String(chosen+1).padStart(2,'0')} / ${String(levels.length).padStart(2,'0')}`;
    document.querySelector('#level-menu-help').textContent=inside?'Choose a level to move between its walls.':'Select to highlight. INHABIT to go inside.';
    selectionOutline.geometry.dispose();
    // Ricostruiamo il profilo evidenziato usando gli angoli del livello corrente.
    selectionOutline.geometry=new THREE.BufferGeometry().setFromPoints(levels[chosen].corners.map(p=>p.clone().add(new THREE.Vector3(0,.00005,0))));
    refreshContentVisibility();
  }
  // Porta il livello in primo piano prima dell’ingresso nella stanza.
  function selectLevel(index){
    if(inside){enterLevel(index);return;}
    chosen=index;keys.clear();shouldOrbit=false;controls.autoRotate=false;
    const target=worldCenter(index),direction=orbitCamera.position.clone().sub(controls.target).normalize();
    if(!direction.lengthSq())direction.set(3.2,2.1,3.2).normalize();
    transition={target,position:target.clone().add(direction.multiplyScalar(5.2))};
    if(reduce){orbitCamera.position.copy(transition.position);controls.target.copy(transition.target);controls.update(0);transition=null;}
    refreshLevel();
  }
  // Le frecce cambiano livello. Il pulsante di ingresso usa il piano attualmente selezionato.
  document.querySelector('#level-prev').addEventListener('click',()=>selectLevel(Math.max(0,chosen-1)));
  document.querySelector('#level-next').addEventListener('click',()=>selectLevel(Math.min(levels.length-1,chosen+1)));
  document.querySelector('#level-overview').addEventListener('click',()=>document.querySelector('#reset-view').click());
  // Imposta la camera interna e avvia l’ingresso al piano scelto.
  function enterLevel(index, focus = true, animateEntry = false){
    transition=null;chosen=index;inside=true;keys.clear();drag=null;controls.enabled=false;controls.autoRotate=false;
    document.body.classList.add('inside');
    enter.hidden = true;
    eye.position.copy(worldCenter(index));
    entry = animateEntry && !reduce ? {height: eye.position.y, elapsed: 0} : null;
    yaw = levels[index].heading;
    pitch = entry ? -1.05 : 0;
    eye.zoom = entry ? .68 : 1;
    if (entry) eye.position.y += .65;
    face();
    onCamera(eye);
    setOriginalMaterials(true);
    refreshLevel();resize();if(focus)canvasFocus();
  }
  // Restituisce il focus al canvas per permettere la navigazione da tastiera.
  function canvasFocus(){document.querySelector('#field').focus({preventScroll:true});}
  // Ripristina la vista esterna e i relativi comandi.
  function exit(){
    transition=null;inside=false;keys.clear();drag=null;controls.enabled=true;controls.autoRotate=shouldOrbit;
    entry = null;
    document.body.classList.remove('inside');
    enter.hidden = false;
    onCamera(orbitCamera);
    setOriginalMaterials(false);

    refreshLevel();
  }
  // Ricalcola le dimensioni della superficie e la proiezione della camera per evitare deformazioni.
  function resize() {
    const field = document.querySelector('#field');
    eye.aspect = field.clientWidth / Math.max(1, field.clientHeight);
    const halfFov = Math.max(Math.tan(THREE.MathUtils.degToRad(38)), .88 / Math.max(.33, eye.aspect));
    eye.fov = THREE.MathUtils.radToDeg(2 * Math.atan(halfFov));
    eye.updateProjectionMatrix();
  }
  // Converte gli spostamenti richiesti in movimento rispetto alla direzione dello sguardo.
  function move(forward,side,vertical,dt){
    const speed=.32*dt;
    eye.position.x+=(-Math.sin(yaw)*forward+Math.cos(yaw)*side)*speed;
    eye.position.z+=(-Math.cos(yaw)*forward-Math.sin(yaw)*side)*speed;
    eye.position.y+=vertical*speed;
    eye.position.clamp(new THREE.Vector3(-1.25,-1.15,-1.25),new THREE.Vector3(1.25,1.28,1.25));
  }
  const field=document.querySelector('#field');
  // Memorizziamo il punto di pressione per trasformare lo spostamento del mouse in rotazione dello sguardo.
  field.addEventListener('pointerdown',e=>{if(!inside||e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch};field.setPointerCapture(e.pointerId);});
  field.addEventListener('pointermove',e=>{if(!inside||!drag||drag.id!==e.pointerId)return;yaw=drag.yaw-(e.clientX-drag.x)*.005;pitch=THREE.MathUtils.clamp(drag.pitch-(e.clientY-drag.y)*.005,-1.45,1.45);face();});
  // Al rilascio o alla perdita del puntatore azzeriamo il trascinamento.
  const stop=()=>{drag=null;};
  field.addEventListener('pointerup', stop);
  field.addEventListener('pointercancel',stop);
  field.addEventListener('lostpointercapture',stop);
  // La rotella e la tastiera agiscono sulla navigazione solo quando la scena è disponibile.
  field.addEventListener('wheel',e=>{if(!inside)return;e.preventDefault();move(0,0,-Math.sign(e.deltaY),.22);},{passive:false});
  window.addEventListener('storyboard-toggle',()=>{keys.clear();stop();});
  window.addEventListener('keydown',e=>{
    if(document.body.classList.contains('investigating'))return;
    if(e.key==='Escape'&&inside&&document.querySelector('#evidence').hidden){exit();return;}
    if(!inside||e.target.matches('input,button,summary')||!document.querySelector('#evidence').hidden)return;
    const k=e.key.toLowerCase();if(['w','a','s','d','q','e','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){e.preventDefault();keys.add(k);}
  });
  // Rimuoviamo i tasti rilasciati e svuotiamo l’elenco se la finestra perde il focus.
  window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur',()=>{keys.clear();stop();});document.addEventListener('visibilitychange',()=>{keys.clear();stop();});
  enter.disabled=false;enter.addEventListener('click',()=>enterLevel(chosen));
  controls.autoRotate=shouldOrbit;rotation.setAttribute('aria-pressed',String(shouldOrbit));
  // I controlli modificano la rotazione automatica e l’estensione delle pareti.
  rotation.addEventListener('click',()=>{shouldOrbit=!shouldOrbit;controls.autoRotate=!inside&&shouldOrbit;rotation.setAttribute('aria-pressed',String(shouldOrbit));rotation.textContent=shouldOrbit?'Orbit ↻':'Orbit paused';});
  stretch.addEventListener('input',()=>{
    wallFactor=Number(stretch.value)/100;document.querySelector('#wall-value').value=stretch.value+'%';
    updateRoomLayout();
  });
  const evidence=document.querySelector('#evidence'), info=document.querySelector('#data-info');
  // Mostra o nasconde le note sui dati della stanza.
  function showEvidence(show){evidence.hidden=!show;info.setAttribute('aria-expanded',String(show));keys.clear();if(show)document.querySelector('#close-evidence').focus();else info.focus();}
  info.addEventListener('click',()=>showEvidence(evidence.hidden));document.querySelector('#close-evidence').addEventListener('click',()=>showEvidence(false));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!evidence.hidden)showEvidence(false);});
  setOriginalMaterials(false);refreshLevel();
  // Restituiamo al visualizzatore i comandi necessari per visitare la stanza e aggiornarla nel tempo.
  return {exit,resize,roomFov: () => eye.fov,visit(index, focus, animateEntry){
    if (levels[index] && (!inside || chosen !== index)) enterLevel(index, focus, animateEntry);
  },update(dt, elapsed = dt){
    // Limitiamo gli aggiornamenti della galleria a 20 al secondo per evitare ridisegni inutili.
    if (inside && chosen === levels.length - 1 && !reduce) {
      const nextTime = galleryTime + dt;
      if (Math.floor(nextTime * 20) !== Math.floor(galleryTime * 20)) {
        galleryWalls.forEach(panel => panel.userData.drawProjection(nextTime));
      }
      galleryTime = nextTime;
    }
    if(!inside&&transition){
      const factor=1-Math.exp(-dt*8);
      orbitCamera.position.lerp(transition.position,factor);controls.target.lerp(transition.target,factor);controls.update(0);
      if(orbitCamera.position.distanceTo(transition.position)<.001&&controls.target.distanceTo(transition.target)<.001)transition=null;
    }
    // All’ingresso interpoliamo quota, zoom e inclinazione fino alla posizione di osservazione.
    if (entry) {
      entry.elapsed += elapsed;
      const progress = THREE.MathUtils.smoothstep(entry.elapsed, 0, entryDuration);
      eye.position.y = entry.height + .65 * (1 - progress);
      eye.zoom = THREE.MathUtils.lerp(.68, 1, progress);
      pitch = THREE.MathUtils.lerp(-1.05, -.10, progress);
      face();
      eye.updateProjectionMatrix();
      if (progress === 1) entry = null;
    } else if(inside&&evidence.hidden){
      move(Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown')),Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft')),Number(keys.has('e'))-Number(keys.has('q')),dt);
      let nearest=0;for(let i=1;i<levels.length;i++)if(Math.abs(worldCenter(i).y-eye.position.y)<Math.abs(worldCenter(nearest).y-eye.position.y))nearest=i;
      if(chosen!==nearest){
        chosen=nearest;
        const center = worldCenter(chosen);
        eye.position.x = center.x;
        eye.position.z = center.z;
        refreshLevel();
      }
    }
  }};
}

const resistancePages = [
  [
    {file: 'space-jam', frame: [0, 0, 1024, 384], crop: [.08, .04, .84, .92]},
    {file: 'under-construction', frame: [18, 76, 223, 302], motion: 1},
    {file: 'mind-gone-by', frame: [761, 117, 252, 235], motion: -1},
  ],
  [
    {file: 'declan', frame: [0, 0, 1024, 384]},
    {file: 'paint-comic', frame: [414, 166, 585, 202], crop: [0, 0, 1, .87], motion: 1},
    {file: 'goat-tower', frame: [686, 15, 326, 188], motion: -1},
  ],
  [
    {file: 'welcome-to-the-internet', frame: [0, 0, 1024, 384]},
    {file: 'neocities-directory', frame: [23, 88, 375, 272], crop: [.275, .115, .45, .885], motion: 1},
    {file: 'webtreasures', frame: [458, 151, 554, 136], crop: [0, .07, 1, .43], motion: -1},
    {file: 'webtreasures-browser', frame: [488, 298, 492, 74], crop: [0, .51, .78, .16], motion: 1},
  ],
  [
    {file: 'old-internet', frame: [0, 0, 1024, 384]},
    {file: 'guardian-jaguar', frame: [48, 82, 369, 292], crop: [.214, .188, .57, .742], motion: 1},
    {file: 'guardian-marks', frame: [601, 117, 392, 226], crop: [.287, .326, .347, .486], motion: -1},
  ],
];

// Prepara le immagini delle pagine web per la galleria Resistance.
function createResistanceWall(THREE, order, anisotropy, question) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const context = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  const material = new THREE.MeshBasicMaterial({map: texture, side: THREE.FrontSide});
  let lastTime = 0;
  let lastPowerTime = Infinity;
  // Carichiamo le immagini della galleria e ridisegniamo quando una nuova pagina è pronta.
  const pages = resistancePages[order].map(page => {
    const image = new Image();
    image.addEventListener('load', () => draw(lastTime, lastPowerTime), {once: true});
    image.src = new URL('../assets/content/resistance/pages/' + page.file + '.jpg', import.meta.url).href;
    return {...page, image};
  });

  // Aggiorniamo i ritagli delle pagine web e gli effetti temporali della parete Resistance.
  function draw(time = 0, powerTime = Infinity) {
    lastTime = time;
    lastPowerTime = powerTime;
    const {width, height} = canvas;
    const progress = THREE.MathUtils.smoothstep(powerTime, .35 + order * .06, .89 + order * .06);
    if (progress < 1) {
      context.fillStyle = '#00ff00';
      context.fillRect(0, 0, width, height);
      context.fillStyle = '#050505';
      context.textAlign = 'center';
      context.font = '700 56px Roboto, sans-serif';
      if (order === 0) context.fillText('RESISTANCE', width / 2, height / 2);
      if (question) {
        context.font = '400 20px Roboto, sans-serif';
        context.fillText(question.toUpperCase(), width / 2, height / 2 + (order === 0 ? 40 : 0), width * .88);
      }
      context.textAlign = 'start';
      if (progress === 0) {
        texture.needsUpdate = true;
        return;
      }
      context.save();
      context.beginPath();
      context.rect(0, height * (1 - progress) / 2, width, height * progress);
      context.clip();
    }
    context.fillStyle = '#101114';
    context.fillRect(0, 0, canvas.width, canvas.height);
    for (const {image, frame, crop = [0, 0, 1, 1], motion = 0} of pages) {
      // Attendiamo le dimensioni reali dell’immagine prima di calcolare il ritaglio da disegnare.
      if (!image.naturalWidth) continue;
      const [x, y, width, height] = frame;
      const [sx, sy, sw, sh] = crop.map((part, index) =>
        part * (index % 2 ? image.naturalHeight : image.naturalWidth));
      const scale = motion ? Math.min(width / sw, height / sh) : Math.max(width / sw, height / sh);
      const drift = motion * Math.sin(time * 1.65) * 2.5;
      const dw = sw * scale;
      const dh = sh * scale;
      context.save();
      context.beginPath();
      context.rect(x, y + drift, width, height);
      context.clip();
      context.drawImage(image, sx, sy, sw, sh, x + (width - dw) / 2, y + drift + (height - dh) / 2, dw, dh);
      context.restore();
    }

    // Riserviamo alla prima parete il titolo della galleria.
    if (order === 0) {
      drawRoomHeading(context, 'RESISTANCE', width, height);
    }
    if (progress < 1) {
      context.restore();
      const edge = height * (1 - progress) / 2;
      context.fillStyle = `rgba(216, 255, 216, ${.85 * (1 - progress)})`;
      context.fillRect(0, edge, width, 2);
      context.fillRect(0, height - edge - 2, width, 2);
    }
    texture.needsUpdate = true;
  }

  draw();
  if (order === 0) document.fonts.load('300 54px Roboto').then(() => draw(lastTime, lastPowerTime)).catch(() => {});
  return {material, draw};
}
