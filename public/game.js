import * as THREE from "three";

export async function initGame(canvas, callbacks = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8999a3);
  scene.fog = new THREE.Fog(0x8999a3, 22, 100);

  const camera = new THREE.PerspectiveCamera(72, 1, 0.1, 180);
  camera.position.set(0, 1.7, 7);

  const renderer = new THREE.WebGLRenderer({canvas, antialias:true, powerPreference:"high-performance"});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  scene.add(new THREE.HemisphereLight(0xc8d9e8, 0x343b3c, 2.0));
  const sun = new THREE.DirectionalLight(0xffe6c2, 3.0);
  sun.position.set(-12, 24, 10); sun.castShadow = true;
  sun.shadow.mapSize.set(1024,1024); scene.add(sun);

  const mat = (color, roughness=.8, metalness=.05) => new THREE.MeshStandardMaterial({color,roughness,metalness});
  const concrete = mat(0x777d7c), dark = mat(0x343d43), rust = mat(0x76513a), yellow = mat(0xc4a54d), targetMat = mat(0x9d4437,.55);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(110,110), mat(0x555d5b));
  floor.rotation.x=-Math.PI/2; floor.position.y=-.05; floor.receiveShadow=true; scene.add(floor);

  // Industrial training yard: hangars, concrete barriers, pipes, containers and lamps.
  function box(x,y,z,sx,sy,sz,material,shadow=true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),material);
    m.position.set(x,y,z); m.castShadow=shadow; m.receiveShadow=true; scene.add(m); return m;
  }
  for(let i=0;i<8;i++){
    const x=(i%4)*9-13.5, z=-13-Math.floor(i/4)*9;
    box(x,2.1,z,7,4.2,1.1,concrete);
    box(x,4.35,z,7.3,.25,1.3,dark);
    box(x-2.5,1.2,z+0.65,.35,2.4,rust);
    box(x+2.5,1.2,z+0.65,.35,2.4,rust);
  }
  for(let i=0;i<5;i++){
    box(-13+i*6,.75,-2,3.8,1.5,1.3,dark);
    box(-13+i*6,.78,3,3.8,1.55,1.2,concrete);
  }
  for(let i=0;i<6;i++){
    const x=-18+i*7;
    const pole= new THREE.Mesh(new THREE.CylinderGeometry(.07,.1,5,8),dark);
    pole.position.set(x,2.5,-8);pole.castShadow=true;scene.add(pole);
    const lamp=new THREE.Mesh(new THREE.BoxGeometry(.5,.12,.3),yellow);lamp.position.set(x,5,-8);scene.add(lamp);
  }
  // Ground markings.
  for(let i=0;i<8;i++) box(-18+i*5,.01,8,.12,.02,8,yellow,false);

  const targets=[];
  for(let i=0;i<3;i++){
    const group=new THREE.Group();
    const body=new THREE.Mesh(new THREE.BoxGeometry(.8,1.25,.18),targetMat);body.position.y=.9;body.castShadow=true;group.add(body);
    const head=new THREE.Mesh(new THREE.SphereGeometry(.24,12,10),mat(0xb78d72));head.position.y=1.68;group.add(head);
    group.position.set(-7+i*7,0,-18-(i%2)*3);scene.add(group);
    targets.push({group,health:100,alive:true,phase:i});
  }

  const player={health:100,yaw:0,pitch:0,speed:5.5};
  let magazine=30,reserve=90,locked=false,keys={},lastShot=0,shots=0,disposed=false;
  const raycaster=new THREE.Raycaster();
  const clock=new THREE.Clock();
  let fpsFrames=0,fpsTime=0;
  const weapon = new THREE.Group();
  const gunBody=new THREE.Mesh(new THREE.BoxGeometry(.18,.16,.72),mat(0x252b30,.45,.65));
  gunBody.position.set(.32,-.25,-.55);weapon.add(gunBody);
  const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.55,10),dark);
  barrel.rotation.x=Math.PI/2;barrel.position.set(.32,-.22,-.98);weapon.add(barrel);
  camera.add(weapon);scene.add(camera);

  function resize(){
    const w=canvas.clientWidth||800,h=canvas.clientHeight||450;
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  }
  const ro=new ResizeObserver(resize);ro.observe(canvas.parentElement);resize();

  function notifyAmmo(){callbacks.onAmmo?.(magazine,reserve)}
  function notifyHealth(){callbacks.onHealth?.(player.health)}
  function aliveCount(){return targets.filter(t=>t.alive).length}
  function notifyTargets(){callbacks.onTargets?.(aliveCount())}
  function shoot(){
    const now=performance.now(); if(now-lastShot<150)return;lastShot=now;
    if(magazine<=0){callbacks.onToast?.("Magazine empty — press R to reload");return}
    magazine--;shots++;notifyAmmo();
    raycaster.setFromCamera(new THREE.Vector2(0,0),camera);
    const hit=raycaster.intersectObjects(targets.filter(t=>t.alive).flatMap(t=>t.group.children),false)[0];
    if(hit){
      const target=targets.find(t=>t.alive&&t.group.children.includes(hit.object));
      if(target){target.health-=34;if(target.health<=0){target.alive=false;target.group.visible=false;notifyTargets();callbacks.onToast?.("Target neutralized")}else callbacks.onToast?.("Hit confirmed")}
    }
  }
  function reload(){
    if(magazine===30||reserve<=0)return;
    const amount=Math.min(30-magazine,reserve);magazine+=amount;reserve-=amount;notifyAmmo();callbacks.onToast?.("Reloaded");
  }
  function onKey(e,down){
    keys[e.code]=down;
    if(down&&e.code==="KeyR")reload();
    if(["Space","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.code))e.preventDefault();
  }
  function onMouseMove(e){
    if(locked){player.yaw-=e.movementX*.0022;player.pitch-=e.movementY*.0022;}
  }
  function onMouseDown(e){if(locked&&e.button===0)shoot()}
  function onPointerLock(){locked=document.pointerLockElement===canvas}
  document.addEventListener("keydown",e=>onKey(e,true));
  document.addEventListener("keyup",e=>onKey(e,false));
  document.addEventListener("mousemove",onMouseMove);
  document.addEventListener("mousedown",onMouseDown);
  document.addEventListener("pointerlockchange",onPointerLock);
  canvas.addEventListener("click",()=>{if(!locked)canvas.requestPointerLock?.()});
  const listenerRefs={};
  // Keyboard fallback camera when pointer lock is unavailable.
  function animate(){
    if(disposed)return;
    requestAnimationFrame(animate);
    const dt=Math.min(clock.getDelta(),.05);
    const forward=new THREE.Vector3(-Math.sin(player.yaw),0,-Math.cos(player.yaw));
    const right=new THREE.Vector3(Math.cos(player.yaw),0,-Math.sin(player.yaw));
    const move=new THREE.Vector3();
    if(keys.KeyW)move.add(forward);if(keys.KeyS)move.sub(forward);
    if(keys.KeyD)move.add(right);if(keys.KeyA)move.sub(right);
    if(move.lengthSq())camera.position.addScaledVector(move.normalize(),player.speed*dt);
    if(!locked){
      if(keys.ArrowLeft)player.yaw+=dt*1.6;if(keys.ArrowRight)player.yaw-=dt*1.6;
      if(keys.ArrowUp)player.pitch=Math.min(.8,player.pitch+dt);if(keys.ArrowDown)player.pitch=Math.max(-.8,player.pitch-dt);
    }
    player.pitch=THREE.MathUtils.clamp(player.pitch,-1.25,1.25);
    camera.rotation.order="YXZ";camera.rotation.y=player.yaw;camera.rotation.x=player.pitch;
    targets.forEach(t=>{if(t.alive)t.group.position.y=Math.sin(clock.elapsedTime*1.2+t.phase)*.08});
    renderer.render(scene,camera);
    fpsFrames++;fpsTime+=dt;
    if(fpsTime>=1){const fps=Math.round(fpsFrames/fpsTime);const el=document.getElementById("fps-label");if(el)el.textContent=`FPS: ${fps}`;fpsFrames=0;fpsTime=0}
  }
  animate();notifyAmmo();notifyHealth();notifyTargets();

  return {
    renderer,scene,camera,player,
    enter:async()=>{canvas.focus?.();try{await canvas.requestPointerLock?.()}catch{}},
    reset:()=>{player.health=100;player.yaw=0;player.pitch=0;camera.position.set(0,1.7,7);magazine=30;reserve=90;targets.forEach(t=>{t.health=100;t.alive=true;t.group.visible=true});notifyAmmo();notifyHealth();notifyTargets()},
    getAmmo:()=>({magazine,reserve}),
    getHealth:()=>player.health,
    getTargetCount:()=>aliveCount(),
    dispose:()=>{disposed=true;ro.disconnect();renderer.dispose();document.removeEventListener("mousemove",onMouseMove);document.removeEventListener("mousedown",onMouseDown);document.removeEventListener("pointerlockchange",onPointerLock)}
  };
}
