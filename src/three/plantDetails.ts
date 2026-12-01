import * as THREE from 'three';

type Placement = { at: [number,number,number]; size: [number,number,number]; rotation?: [number,number,number] };
/** Local enclosure coordinates, before the plant's industrial scale is applied. */
export function addPlantDetails(housing: THREE.Object3D, rooftop: THREE.Object3D) {
  const cube = new THREE.BoxGeometry(1,1,1);
  const enamel = new THREE.MeshStandardMaterial({color:'#d0d1c9',metalness:.35,roughness:.4});
  const aluminum = new THREE.MeshStandardMaterial({color:'#a0aaac',metalness:.75,roughness:.32});
  const graphite = new THREE.MeshStandardMaterial({color:'#28333c',metalness:.45,roughness:.64});
  const indicator = new THREE.MeshStandardMaterial({color:'#204452',emissive:'#36bdae',emissiveIntensity:.35,roughness:.3});
  const batch = (name:string, placements:Placement[], material:THREE.Material, parent:THREE.Object3D) => {
    const mesh=new THREE.InstancedMesh(cube,material,placements.length);mesh.name=name;
    const dummy=new THREE.Object3D();
    placements.forEach(({at,size,rotation},i)=>{dummy.position.set(...at);dummy.scale.set(...size);dummy.rotation.set(...(rotation??[0,0,0]));dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});
    mesh.castShadow=true;mesh.receiveShadow=true;mesh.computeBoundingSphere();parent.add(mesh);return mesh;
  };
  const frames:Placement[]=[], seams:Placement[]=[], bolts:Placement[]=[];
  for (const z of [-1.39,1.39]) {
    // Three radiator bays with inset dark coils and independent painted frames.
    for (const x of [-1.12,0,1.12]) {
      frames.push({at:[x,-.55,z],size:[1.08,.08,.1]},{at:[x,.55,z],size:[1.08,.08,.1]});
      for(const side of [-1,1]) frames.push({at:[x+side*.5,0,z],size:[.065,1.1,.1]});
      for(let row=0;row<19;row++) seams.push({at:[x,-.48+row*.053,z-.015*Math.sign(z)],size:[.94,.012,.025]});
      for(const side of [-1,1]) for(const y of [-.5,.5]) bolts.push({at:[x+side*.46,y,z+.06*Math.sign(z)],size:[.028,.028,.012]});
    }
    frames.push({at:[0,-.73,z],size:[3.7,.12,.15]});
  }
  batch('plant-radiator-frames',frames,enamel,housing);
  batch('plant-coil-horizontal-fins',seams,graphite,housing);
  batch('plant-fasteners',bolts,aluminum,housing);
  const cabinets=new THREE.Group();cabinets.name='plant-service-cabinets';housing.add(cabinets);
  batch('plant-controller-housing',[
    {at:[2.13,-.05,1.01],size:[.5,1.1,.5]},
    {at:[2.13,.535,1.01],size:[.57,.07,.56]},
    {at:[2.13,-.63,1.01],size:[.56,.08,.57]},
  ],enamel,cabinets);
  batch('plant-controller-door',[
    {at:[2.13,-.05,1.269],size:[.43,.97,.018]},
    {at:[2.285,-.05,1.295],size:[.018,.17,.025]},
    ...Array.from({length:5},(_,i):Placement=>({at:[2.13,-.4+i*.045,1.284],size:[.29,.014,.015]})),
  ],graphite,cabinets);
  batch('plant-controller-display',[{at:[2.13,.24,1.284],size:[.23,.14,.015]}],indicator,cabinets);
  // Low grated access tread along the service face, inside the concrete platform.
  const tread:Placement[] = [
    {at:[0,-.70,1.57],size:[3.7,.06,.045]},
    {at:[0,-.70,1.93],size:[3.7,.06,.045]},
  ];
  for(let slat=0;slat<54;slat++) tread.push({at:[-1.82+slat*3.64/53,-.67,1.75],size:[.035,.045,.4]});
  batch('plant-service-walkway',tread,aluminum,housing);
  // Dense radial guards remain static while the rotor turns below them.
  const spokes:Placement[]=[];
  for(const x of [-1.08,0,1.08]) for(let spoke=0;spoke<12;spoke++) spokes.push({at:[x,1.895,.25],size:[.012,.012,.85],rotation:[0,spoke*Math.PI/12,0]});
  batch('plant-fan-safety-mesh',spokes,aluminum,rooftop);
  const roofSeams:Placement[]=[];
  for(const x of [-.54,.54]) roofSeams.push({at:[x,1.648,0],size:[.025,.015,2.5]});
  batch('plant-roof-panel-seams',roofSeams,graphite,rooftop);
}
