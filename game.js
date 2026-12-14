import * as THREE from "three";

const $ = (id) => document.getElementById(id);
const game = $("game");
const menu = $("menu");
const hud = $("hud");
const journal = $("journal");
const result = $("result");

const evidenceTypes = [
  ["EMF Nivel 5","EMF"],
  ["Temperatura helada","TEMPERATURA"],
  ["Escritura espectral","ESCRITURA"],
  ["Orbes de luz","CÁMARA"],
  ["Huellas UV","UV"],
  ["Respuestas en radio","RADIO"]
];

const entities = [
  {name:"La Sombra", clues:["EMF Nivel 5","Temperatura helada","Escritura espectral"]},
  {name:"El Susurrador", clues:["Temperatura helada","Respuestas en radio","Escritura espectral"]},
  {name:"La Huésped", clues:["EMF Nivel 5","Orbes de luz","Huellas UV"]},
  {name:"El Eco", clues:["Respuestas en radio","Orbes de luz","Escritura espectral"]},
  {name:"El Vigilante", clues:["EMF Nivel 5","Temperatura helada","Huellas UV"]},
  {name:"La Coleccionista", clues:["Huellas UV","Orbes de luz","Respuestas en radio"]}
];

let scene, camera, renderer, clock, yaw = 0, pitch = 0;
let keys = {}, sanity = 100, activeTool = -1, started = false, journalOpen = false;
let ghost, ghostType, ghostClues, found = new Set(), hunt = false, huntTimer = 0;
let furniture = [], evidenceObjects = [], currentRoom = "Vestíbulo";

const rooms = [
  {name:"Vestíbulo", x:0,z:0,w:12,d:10},
  {name:"Salón", x:-10,z:0,w:8,d:10},
  {name:"Dormitorio", x:10,z:-7,w:8,d:8},
  {name:"Cocina", x:10,z:7,w:8,d:8},
  {name:"Pasillo", x:0,z:-12,w:12,d:6}
];

function init3D() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x080b0b);
  scene.fog = new THREE.FogExp2(0x080b0b, 0.035);
  camera = new THREE.PerspectiveCamera(72, innerWidth/innerHeight, 0.1, 100);
  camera.position.set(0,1.65,3);
  renderer = new THREE.WebGLRenderer({antialias:true});
  renderer.setSize(innerWidth,innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  game.appendChild(renderer.domElement);
  clock = new THREE.Clock();

  const hemi = new THREE.HemisphereLight(0x7a9a9b,0x080808,.16);
  scene.add(hemi);

  buildHouse();
  ghost = buildGhost();
  createEvidenceStations();
  animate();
}

function mat(color, rough=0.85) {
  return new THREE.MeshStandardMaterial({color, roughness:rough});
}

function box(w,h,d,x,y,z,color,cast=true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(color));
  mesh.position.set(x,y,z); mesh.castShadow=cast; mesh.receiveShadow=true;
  scene.add(mesh); furniture.push(mesh); return mesh;
}

function buildHouse() {
  const floorMat = mat(0x202526);
  rooms.forEach(r=>{
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(r.w,r.d),floorMat);
    floor.rotation.x=-Math.PI/2; floor.position.set(r.x,0,r.z); floor.receiveShadow=true; scene.add(floor);
  });
  // Outer and interior walls
  const walls = [
    [-6,0,0,0.25,3,10], [6,0,0,0.25,3,10],
    [0,0,5,12,3,0.25], [0,0,-5,12,3,0.25],
    [-14,0,0,.25,3,10], [-6,0,-5,16,.25,.25],
    [6,0,-3,0.25,3,4], [6,0,-11,0.25,3,2],
    [6,0,3,0.25,3,4], [14,0,7,.25,3,8],
    [6,0,11,16,3,.25], [6,0,3,8,3,.25],
    [0,0,-9,12,3,.25], [6,0,-15,12,3,.25]
  ];
  walls.forEach(w=>box(w[3],w[4],w[5],w[0],w[4]/2,w[2],0x343a39));
  // doorway gaps represented with low furniture-free openings
  addFurniture();
}

function addFurniture() {
  box(3,1.1,1,-9,0.55,-2,0x4a3525);
  box(2,.9,2,-11,0.45,3,0x5a4a37);
  box(3,1.7,.55,10,0.85,-10.5,0x4b4338);
  box(1.8,1,.8,12,0.5,7,0x69523b);
  box(3,.8,1,0,0.4,-12,0x50463a);
  box(1.5,.2,1,0,1.05,-12,0x7b704d);
  box(.8,2.2,.8,-5,1.1,4,0x252b2b);
  // wall marks
  for(let i=0;i<18;i++){
    const s=new THREE.Mesh(new THREE.PlaneGeometry(.12+.2*Math.random(),.25+.5*Math.random()),new THREE.MeshBasicMaterial({color:0x181c1c}));
    s.position.set((Math.random()*10-5),1.2+Math.random()*1.2,(Math.random()>.5?4.86:-4.86)); scene.add(s);
  }
}

function buildGhost() {
  const group=new THREE.Group();
  const body=new THREE.Mesh(new THREE.CapsuleGeometry(.38,1.1,5,10),new THREE.MeshStandardMaterial({color:0x9aaaa9,transparent:true,opacity:.46,roughness:.2}));
  body.position.y=1.05; body.castShadow=true; group.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.32,12,10),new THREE.MeshStandardMaterial({color:0x9aa8a7,transparent:true,opacity:.5}));
  head.position.y=2.05; group.add(head);
  const glow=new THREE.PointLight(0x8cd6d8,0.8,4); glow.position.y=1.5; group.add(glow);
  group.position.set(-11,0,-3); scene.add(group); return group;
}

function createEvidenceStations() {
  const spots=[
    [-9,0.7,2,"EMF Nivel 5"],
    [11,1,-8,"Escritura espectral"],
    [12,.75,7,"Temperatura helada"],
    [0,1,-12,"Respuestas en radio"],
    [-11,.8,-2,"Huellas UV"],
    [10,1,-5,"Orbes de luz"]
  ];
  spots.forEach((p,i)=>{
    const geo=i===0?new THREE.CylinderGeometry(.12,.15,.18,8):new THREE.BoxGeometry(.28,.12,.25);
    const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:i===0?0x7b9b82:0x4a5352,emissive:i%2?0x102526:0x000000}));
    mesh.position.set(p[0],p[1],p[2]); mesh.userData.label=p[3]; mesh.castShadow=true; scene.add(mesh); evidenceObjects.push(mesh);
  });
}

function beginContract() {
  menu.classList.add("hidden"); hud.classList.remove("hidden"); started=true;
  ghostType=entities[Math.floor(Math.random()*entities.length)];
  ghostClues=new Set(ghostType.clues);
  evidenceTypes.forEach((e,i)=>{
    const div=document.createElement("div"); div.className="evidence"; div.dataset.name=e[0];
    div.textContent=`${i+1}. ${e[0]}`; $("evidenceList").appendChild(div);
  });
  $("guess").disabled=false;
  renderer.domElement.requestPointerLock?.();
  // Hide evidence stations whose clue is not in this ghost set
  evidenceObjects.forEach(o=>{ if(!ghostClues.has(o.userData.label)) o.visible=false; });
  $("entities").innerHTML="";
  entities.forEach((e,i)=>{
    const b=document.createElement("button"); b.className="entity";
    b.innerHTML=`<strong>${e.name}</strong><small>${e.clues.join(" · ")}</small>`;
    b.onclick=()=>submitGuess(e); $("entities").appendChild(b);
  });
  huntTimer=28;
}

function submitGuess(entity) {
  journalOpen=false; journal.classList.add("hidden"); ended=true;
  const correct=entity.name===ghostType.name;
  $("resultEyebrow").textContent=correct?"CONTRATO CUMPLIDO":"CONTRATO FRACASADO";
  $("resultTitle").textContent=correct?`Identificaste a ${ghostType.name}`:`Era ${ghostType.name}`;
  $("resultText").textContent=correct?`Pruebas correctas: ${found.size} de 3. Sobreviviste la residencia.`:`${found.size} pruebas recogidas. La entidad no fue identificada correctamente.`;
  result.classList.remove("hidden"); document.exitPointerLock?.();
}

let ended=false;
$("start").onclick=beginContract;
$("restart").onclick=()=>location.reload();
$("guess").onclick=()=>{ if(!journalOpen){journalOpen=true;journal.classList.remove("hidden");document.exitPointerLock?.()} };
$("closeJournal").onclick=()=>{journalOpen=false;journal.classList.add("hidden");renderer.domElement.requestPointerLock?.()};

addEventListener("resize",()=>{
  camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth,innerHeight);
});
addEventListener("keydown",e=>{
  keys[e.code]=true;
  if(e.code==="KeyF") toggleFlashlight();
  if(["Digit1","Digit2","Digit3","Digit4"].includes(e.code)) setTool(+e.code.slice(-1)-1);
  if(e.code==="KeyJ"&&!ended&&!journalOpen){journalOpen=true;journal.classList.remove("hidden");document.exitPointerLock?.()}
  if(e.code==="Escape"&&journalOpen){journalOpen=false;journal.classList.add("hidden")}
});
addEventListener("keyup",e=>keys[e.code]=false);
addEventListener("mousemove",e=>{
  if(document.pointerLockElement===renderer.domElement&&!ended&&!journalOpen){
    yaw-=e.movementX*.0022; pitch-=e.movementY*.0022; pitch=Math.max(-1.2,Math.min(1.2,pitch));
  }
});
addEventListener("click",()=>{
  if(started&&!ended&&!journalOpen&&document.pointerLockElement!==renderer.domElement) renderer.domElement.requestPointerLock?.();
});

let flashlight;
function toggleFlashlight(){
  if(!flashlight){flashlight=new THREE.SpotLight(0xeafaff,4,18,Math.PI/7,.55,1); camera.add(flashlight); flashlight.position.set(.2,-.1,0); flashlight.target.position.set(0,0,-4); camera.add(flashlight.target); scene.add(camera)}
  flashlight.visible=!flashlight.visible;
  $("toolName").textContent=flashlight.visible?"LINTERNA":"VACÍO";
  $("toolStatus").textContent=flashlight.visible?"Haz de luz activo":"Selecciona una herramienta";
  activeTool=-1;
}

const toolInfo=[
  ["◉","MEDIDOR EMF","Lectura espectral activa"],
  ["▣","CÁMARA","Detectando orbes"],
  ["≋","RADIO","Escaneando frecuencias"],
  ["✣","LUZ UV","Buscando huellas"]
];
function setTool(i){
  activeTool=i;
  $("toolIcon").textContent=toolInfo[i][0]; $("toolName").textContent=toolInfo[i][1]; $("toolStatus").textContent=toolInfo[i][2];
}

function isBlocked(next) {
  for(const r of rooms){
    if(Math.abs(next.x-r.x)<r.w/2-.25 && Math.abs(next.z-r.z)<r.d/2-.25) return false;
  }
  return true;
}

function updateMovement(dt) {
  if(!started||ended||journalOpen) return;
  const forward=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
  const right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
  const move=new THREE.Vector3();
  if(keys.KeyW) move.add(forward); if(keys.KeyS) move.sub(forward);
  if(keys.KeyD) move.add(right); if(keys.KeyA) move.sub(right);
  if(move.lengthSq()>0){
    move.normalize().multiplyScalar(dt*3.2);
    const next=camera.position.clone().add(move);
    if(!isBlocked(next)) camera.position.copy(next);
  }
  camera.rotation.set(pitch,yaw,0,"YXZ");
  detectRoom();
  detectEvidence();
  detectTool();
}

function detectRoom(){
  let foundRoom="Vacío";
  rooms.forEach(r=>{if(Math.abs(camera.position.x-r.x)<r.w/2&&Math.abs(camera.position.z-r.z)<r.d/2) foundRoom=r.name});
  if(foundRoom!==currentRoom){currentRoom=foundRoom;$("roomName").textContent=currentRoom}
}

function detectEvidence(){
  let label="";
  evidenceObjects.forEach(o=>{
    if(o.visible&&camera.position.distanceTo(o.position)<1.35) label=`E ${o.userData.label}`;
  });
  $("prompt").style.opacity=label?1:0; $("prompt").textContent=label?`[E] Recoger ${label.slice(2)}`:"";
  if(label&&keys.KeyE){
    const o=evidenceObjects.find(x=>x.visible&&camera.position.distanceTo(x.position)<1.35);
    if(o){collectEvidence(o.userData.label,o)}
  }
}

function collectEvidence(label,o){
  found.add(label); o.visible=false;
  [...$("evidenceList").children].forEach(d=>{if(d.dataset.name===label)d.classList.add("found")});
  if(found.has(label)) sanity=Math.max(0,sanity-2);
}

function detectTool(){
  if(activeTool===0){
    const dist=camera.position.distanceTo(ghost.position);
    $("toolStatus").textContent=dist<5?"NIVEL 5 - ALTA ACTIVIDAD":dist<9?"NIVEL 3 - ACTIVIDAD":"NIVEL 1 - SILENCIO";
  }
  if(activeTool===3&&ghost.position.distanceTo(camera.position)<5) $("toolStatus").textContent="HUELLAS DETECTADAS";
  if(activeTool===2&&ghost.position.distanceTo(camera.position)<6) $("toolStatus").textContent="Respuesta débil: «...quedate...»";
}

function updateGhost(dt){
  if(!started||ended||journalOpen) return;
  huntTimer-=dt;
  if(huntTimer<=0&&found.size>0&&!hunt){hunt=true; huntTimer=25;$("danger").classList.add("danger-show")}
  if(hunt){
    const dir=camera.position.clone().sub(ghost.position); dir.y=0;
    if(dir.length()>1.2){
      dir.normalize();
      ghost.position.add(dir.multiplyScalar(dt*(sanity<40?2.2:1.45)));
    }
    ghost.lookAt(camera.position.x,1,camera.position.z);
    if(ghost.position.distanceTo(camera.position)<1.35) submitGuess({name:"ninguna"});
  }else{
    ghost.position.x=-11+Math.sin(performance.now()*0.00025)*3;
    ghost.position.z=-3+Math.cos(performance.now()*0.00031)*2;
  }
  sanity-=dt*(hunt?1.1:.12); sanity=Math.max(0,sanity);
  $("sanityBar").style.width=`${sanity}%`;
  $("sanityBar").style.background=sanity<35?"#d46d62":"#83dce8";
  if(huntTimer<=-8&&hunt){hunt=false;huntTimer=24+Math.random()*20;$("danger").classList.remove("danger-show")}
}

function animate(){
  requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),.05);
  updateMovement(dt); updateGhost(dt);
  renderer.render(scene,camera);
}

init3D();
