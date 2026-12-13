import * as THREE from 'three';
import { KillerClassDef } from '../types/game';
import { ProceduralTextureSet } from './textures';

export interface HumanoidRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  flashlightSpot?: THREE.SpotLight;
  flashlightLens?: THREE.Mesh;
  weaponGroup?: THREE.Group;
}

const SURVIVOR_PALETTES = [
  { jacket: 0x3b638f, pants: 0x262933, pack: 0x735235, skin: 0xdab494 },
  { jacket: 0x8f3a3a, pants: 0x23252c, pack: 0x4b5c43, skin: 0xc89a78 },
  { jacket: 0x3f7556, pants: 0x2c2824, pack: 0x6b563a, skin: 0xe3bfa1 },
  { jacket: 0x8f6b32, pants: 0x20242d, pack: 0x3d485c, skin: 0xb78462 },
];

export function addContactShadow(parent: THREE.Object3D, shadowTex: THREE.Texture, radius = 1.1): void {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.52,
  });
  const plane = new THREE.Mesh(geo, mat);
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = 0.02;
  parent.add(plane);
}

export function buildSurvivorMesh(
  paletteIdx: number,
  shadowTex: THREE.Texture,
  withFlashlight = true
): HumanoidRig {
  const pal = SURVIVOR_PALETTES[paletteIdx % SURVIVOR_PALETTES.length];
  const root = new THREE.Group();
  addContactShadow(root, shadowTex, 0.9);

  const body = new THREE.Group();
  body.position.y = 0.9;
  root.add(body);

  const jacketMat = new THREE.MeshStandardMaterial({ color: pal.jacket, roughness: 0.78, metalness: 0.04 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pal.pants, roughness: 0.85, metalness: 0.02 });
  const packMat = new THREE.MeshStandardMaterial({ color: pal.pack, roughness: 0.82, metalness: 0.05 });
  const skinMat = new THREE.MeshStandardMaterial({ color: pal.skin, roughness: 0.6, metalness: 0.02 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x2c2017, roughness: 0.55, metalness: 0.12 });
  const buckleMat = new THREE.MeshStandardMaterial({ color: 0xc9ab4b, roughness: 0.25, metalness: 0.88 });

  // Torso + Jacket + Belt + Backpack + Bedroll (composite parts)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.82, 0.42), jacketMat);
  torso.position.y = 0.41;
  torso.castShadow = true;
  body.add(torso);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.12, 0.46), leatherMat);
  belt.position.y = 0.06;
  body.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.08), buckleMat);
  buckle.position.set(0, 0.06, -0.24);
  body.add(buckle);

  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.26), packMat);
  backpack.position.set(0, 0.42, 0.32);
  backpack.castShadow = true;
  body.add(backpack);

  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.58, 10), new THREE.MeshStandardMaterial({ color: 0xa87a44, roughness: 0.88 }));
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 0.78, 0.32);
  body.add(bedroll);

  // Head + Hair + Eyes
  const head = new THREE.Group();
  head.position.y = 0.88;
  body.add(head);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.48), skinMat);
  skull.position.y = 0.24;
  skull.castShadow = true;
  head.add(skull);

  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.18, 0.52), new THREE.MeshStandardMaterial({ color: 0x221a15, roughness: 0.9 }));
  hair.position.set(0, 0.45, 0.02);
  head.add(hair);

  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111116, roughness: 0.3 });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.04), eyeMat);
  eyeL.position.set(-0.11, 0.27, -0.24);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.11;
  head.add(eyeL, eyeR);

  // Arms + Gloves + Flashlight
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.52, 0.75, 0);
  body.add(leftArm);
  const armGeo = new THREE.BoxGeometry(0.24, 0.62, 0.24);
  const sleeveL = new THREE.Mesh(armGeo, jacketMat);
  sleeveL.position.y = -0.26;
  sleeveL.castShadow = true;
  const gloveL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.22), leatherMat);
  gloveL.position.y = -0.62;
  leftArm.add(sleeveL, gloveL);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.52, 0.75, 0);
  body.add(rightArm);
  const sleeveR = new THREE.Mesh(armGeo, jacketMat);
  sleeveR.position.y = -0.26;
  sleeveR.castShadow = true;
  const gloveR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.22), leatherMat);
  gloveR.position.y = -0.62;
  rightArm.add(sleeveR, gloveR);

  let flashlightSpot: THREE.SpotLight | undefined;
  let flashlightLens: THREE.Mesh | undefined;

  if (withFlashlight) {
    const flashGroup = new THREE.Group();
    flashGroup.position.set(0, -0.65, -0.18);
    flashGroup.rotation.x = Math.PI / 2;
    rightArm.add(flashGroup);

    const flashBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.42, 10),
      new THREE.MeshStandardMaterial({ color: 0x202228, roughness: 0.35, metalness: 0.75 })
    );
    flashGroup.add(flashBody);

    const flashHead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.07, 0.14, 10),
      new THREE.MeshStandardMaterial({ color: 0x3b3f4a, roughness: 0.25, metalness: 0.85 })
    );
    flashHead.position.y = -0.24;
    flashGroup.add(flashHead);

    const lensMat = new THREE.MeshStandardMaterial({
      color: 0xfff5cc,
      emissive: 0xffe8a3,
      emissiveIntensity: 1.4,
      roughness: 0.1,
    });
    flashlightLens = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 10), lensMat);
    flashlightLens.position.y = -0.32;
    flashGroup.add(flashlightLens);

    flashlightSpot = new THREE.SpotLight(0xfff1d0, 38, 42, Math.PI / 4.2, 0.45, 1.4);
    flashlightSpot.position.set(0, -0.34, 0);
    const target = new THREE.Object3D();
    target.position.set(0, -14, 0);
    flashGroup.add(target);
    flashlightSpot.target = target;
    flashGroup.add(flashlightSpot);
  }

  // Legs + Hiking Boots
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.2, 0.02, 0);
  body.add(leftLeg);
  const legGeo = new THREE.BoxGeometry(0.28, 0.64, 0.28);
  const legL = new THREE.Mesh(legGeo, pantsMat);
  legL.position.y = -0.32;
  legL.castShadow = true;
  const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 0.34), leatherMat);
  bootL.position.set(0, -0.74, -0.02);
  leftLeg.add(legL, bootL);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.2, 0.02, 0);
  body.add(rightLeg);
  const legR = new THREE.Mesh(legGeo, pantsMat);
  legR.position.y = -0.32;
  legR.castShadow = true;
  const bootR = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 0.34), leatherMat);
  bootR.position.set(0, -0.74, -0.02);
  rightLeg.add(legR, bootR);

  return { root, body, head, leftArm, rightArm, leftLeg, rightLeg, flashlightSpot, flashlightLens };
}

export function buildKillerMesh(cls: KillerClassDef, shadowTex: THREE.Texture): HumanoidRig {
  const root = new THREE.Group();
  addContactShadow(root, shadowTex, 1.15);

  const body = new THREE.Group();
  body.position.y = 1.05;
  body.scale.setScalar(1.16);
  root.add(body);

  const coatMat = new THREE.MeshStandardMaterial({ color: cls.coatColor, roughness: 0.86, metalness: 0.05 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x2e1e14, roughness: 0.5, metalness: 0.15 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x858890, roughness: 0.25, metalness: 0.9 });
  const maskMat = new THREE.MeshStandardMaterial({ color: cls.maskColor, roughness: 0.42, metalness: 0.08 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x7e7a74, roughness: 0.7 });

  // Coat + Coat Tail + Belt + Pouch + Chains
  const coat = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.9, 0.5), coatMat);
  coat.position.y = 0.45;
  coat.castShadow = true;
  body.add(coat);

  const coatTail = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.58, 0.52), coatMat);
  coatTail.position.set(0, -0.22, 0.03);
  body.add(coatTail);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.13, 0.54), leatherMat);
  belt.position.y = 0.08;
  body.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.08), new THREE.MeshStandardMaterial({ color: 0x968246, roughness: 0.28, metalness: 0.85 }));
  buckle.position.set(0, 0.08, -0.27);
  body.add(buckle);

  // Class signature torso details
  if (cls.apron) {
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 1.08, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xbcb29c, roughness: 0.9 })
    );
    apron.position.set(0, 0.15, -0.28);
    body.add(apron);
    [-0.24, 0.24].forEach((hx) => {
      const hook = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.06), metalMat);
      hook.position.set(hx, 0.65, -0.32);
      body.add(hook);
    });
  }

  if (cls.spikes) {
    [-0.56, 0.56].forEach((sx) => {
      for (let i = -1; i <= 1; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.34, 6), metalMat);
        spike.position.set(sx, 0.98, i * 0.15);
        spike.rotation.z = sx < 0 ? 0.35 : -0.35;
        body.add(spike);
      }
    });
  }

  // Head + Hood + Mask + Eyes
  const head = new THREE.Group();
  head.position.y = 0.96;
  body.add(head);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), skinMat);
  skull.position.y = 0.25;
  skull.castShadow = true;
  head.add(skull);

  if (cls.hood) {
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.58, 0.58), coatMat);
    hood.position.set(0, 0.28, 0.04);
    head.add(hood);
  }

  const mask = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.12), maskMat);
  mask.position.set(0, 0.25, -0.25);
  head.add(mask);

  const eyeMat = cls.glow
    ? new THREE.MeshStandardMaterial({ color: 0xff2a36, emissive: 0xff1e2d, emissiveIntensity: 3.0 })
    : new THREE.MeshStandardMaterial({ color: 0x090707, roughness: 0.4 });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.06), eyeMat);
  eyeL.position.set(-0.11, 0.28, -0.31);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.11;
  head.add(eyeL, eyeR);

  if (cls.glow) {
    const eyeLight = new THREE.PointLight(0xff2838, 2.5, 7);
    eyeLight.position.set(0, 0.28, -0.45);
    head.add(eyeLight);
  }

  // Arms + Weapon
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.56, 0.8, 0);
  body.add(leftArm);
  const sleeveL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.68, 0.28), coatMat);
  sleeveL.position.y = -0.28;
  sleeveL.castShadow = true;
  const gloveL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.22, 0.25), leatherMat);
  gloveL.position.y = -0.68;
  leftArm.add(sleeveL, gloveL);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.56, 0.8, 0);
  body.add(rightArm);
  const sleeveR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.68, 0.28), coatMat);
  sleeveR.position.y = -0.28;
  sleeveR.castShadow = true;
  const gloveR = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.22, 0.25), leatherMat);
  gloveR.position.y = -0.68;
  rightArm.add(sleeveR, gloveR);

  // Weapon attached to rightArm
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -0.72, -0.15);
  weaponGroup.rotation.x = Math.PI / 2;
  rightArm.add(weaponGroup);

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.42, 8), leatherMat);
  weaponGroup.add(handle);

  if (cls.weapon === 'bat') {
    const bat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.05, 1.05, 10),
      new THREE.MeshStandardMaterial({ color: 0x5d3d23, roughness: 0.75 })
    );
    bat.position.y = -0.65;
    weaponGroup.add(bat);
    for (let i = 0; i < 4; i++) {
      const nail = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.16, 5), metalMat);
      nail.position.set(i % 2 === 0 ? 0.09 : -0.09, -0.75 - i * 0.1, 0);
      nail.rotation.z = i % 2 === 0 ? -Math.PI / 2 : Math.PI / 2;
      weaponGroup.add(nail);
    }
  } else if (cls.weapon === 'nightfang') {
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 1.18, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x20152e, emissive: 0xb92244, emissiveIntensity: 1.6, metalness: 0.8, roughness: 0.2 })
    );
    blade.position.y = -0.72;
    weaponGroup.add(blade);
  } else {
    const bladeLen = cls.weapon === 'machete' ? 1.12 : 0.72;
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, bladeLen, cls.weapon === 'machete' ? 0.22 : 0.12),
      metalMat
    );
    blade.position.y = -0.25 - bladeLen / 2;
    weaponGroup.add(blade);
    const blood = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, bladeLen * 0.45, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x7a0810, roughness: 0.35 })
    );
    blood.position.y = -0.45 - bladeLen * 0.35;
    weaponGroup.add(blood);
  }

  // Legs + Boots
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.22, 0.02, 0);
  body.add(leftLeg);
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.68, 0.32), coatMat);
  legL.position.y = -0.34;
  legL.castShadow = true;
  const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.38), leatherMat);
  bootL.position.set(0, -0.78, -0.02);
  leftLeg.add(legL, bootL);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.22, 0.02, 0);
  body.add(rightLeg);
  const legR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.68, 0.32), coatMat);
  legR.position.y = -0.34;
  legR.castShadow = true;
  const bootR = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.38), leatherMat);
  bootR.position.set(0, -0.78, -0.02);
  rightLeg.add(legR, bootR);

  return { root, body, head, leftArm, rightArm, leftLeg, rightLeg, weaponGroup };
}

export function buildGeneratorProp(tex: ProceduralTextureSet): {
  group: THREE.Group;
  orb: THREE.Mesh;
  beacon: THREE.Mesh;
  coil: THREE.Mesh;
  light: THREE.PointLight;
} {
  const group = new THREE.Group();
  addContactShadow(group, tex.contactShadow, 2.2);

  const padMat = new THREE.MeshStandardMaterial({ map: tex.concrete, roughness: 0.9, metalness: 0.05 });
  const bodyMat = new THREE.MeshStandardMaterial({ map: tex.rustMetal, roughness: 0.6, metalness: 0.72 });
  const motorMat = new THREE.MeshStandardMaterial({ color: 0x262a32, roughness: 0.45, metalness: 0.85 });

  const basePad = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, 2.4), padMat);
  basePad.position.y = 0.125;
  basePad.receiveShadow = true;
  group.add(basePad);

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.5, 1.5), bodyMat);
  body.position.y = 1.0;
  body.castShadow = true;
  group.add(body);

  const motor = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.75, 1.05), motorMat);
  motor.position.y = 2.05;
  motor.castShadow = true;
  group.add(motor);

  const coil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.38, 0.85, 12),
    new THREE.MeshStandardMaterial({ color: 0x3ecfff, emissive: 0x1ba8e0, emissiveIntensity: 0.8, roughness: 0.25, metalness: 0.6 })
  );
  coil.position.set(0.55, 2.15, 0);
  group.add(coil);

  const orbMat = new THREE.MeshStandardMaterial({ color: 0xeb4141, emissive: 0xeb4141, emissiveIntensity: 2.2 });
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 12), orbMat);
  orb.position.set(-0.55, 2.75, 0);
  group.add(orb);

  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xeb4141, transparent: true, opacity: 0.18, depthWrite: false });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 16, 8), beaconMat);
  beacon.position.set(-0.55, 10.6, 0);
  group.add(beacon);

  const light = new THREE.PointLight(0xeb4141, 4.5, 14);
  light.position.set(-0.55, 3.0, 0);
  group.add(light);

  return { group, orb, beacon, coil, light };
}

export function buildSignalTowerProp(tex: ProceduralTextureSet): {
  group: THREE.Group;
  orb: THREE.Mesh;
  beacon: THREE.Mesh;
  light: THREE.PointLight;
} {
  const group = new THREE.Group();
  addContactShadow(group, tex.contactShadow, 1.6);

  const steelMat = new THREE.MeshStandardMaterial({ map: tex.rustMetal, roughness: 0.45, metalness: 0.85 });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 2.2), new THREE.MeshStandardMaterial({ map: tex.concrete, roughness: 0.9 }));
  pad.position.y = 0.12;
  group.add(pad);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.36, 5.2, 8), steelMat);
  mast.position.y = 2.7;
  mast.castShadow = true;
  group.add(mast);

  const dish = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.55, 12), steelMat);
  dish.position.set(0, 4.9, 0.25);
  dish.rotation.x = Math.PI * 0.65;
  group.add(dish);

  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xffb32c, emissive: 0xff9f1a, emissiveIntensity: 2.2 })
  );
  orb.position.y = 5.55;
  group.add(orb);

  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.2, 16, 8),
    new THREE.MeshBasicMaterial({ color: 0xffb32c, transparent: true, opacity: 0.16, depthWrite: false })
  );
  beacon.position.y = 13.4;
  group.add(beacon);

  const light = new THREE.PointLight(0xffb32c, 4.0, 13);
  light.position.y = 5.7;
  group.add(light);

  return { group, orb, beacon, light };
}

export function buildMedkitProp(shadowTex: THREE.Texture): { group: THREE.Group; light: THREE.PointLight } {
  const group = new THREE.Group();
  addContactShadow(group, shadowTex, 0.85);

  const box = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.55, 0.82),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.1 })
  );
  box.position.y = 0.28;
  box.castShadow = true;
  group.add(box);

  const crossMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.7 });
  const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.08, 0.14), crossMat);
  c1.position.y = 0.57;
  const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.44), crossMat);
  c2.position.y = 0.57;
  group.add(c1, c2);

  const light = new THREE.PointLight(0x4ade80, 2.2, 7);
  light.position.y = 0.9;
  group.add(light);

  return { group, light };
}

export function buildChestProp(tex: ProceduralTextureSet): {
  group: THREE.Group;
  lid: THREE.Group;
  glow: THREE.PointLight;
} {
  const group = new THREE.Group();
  addContactShadow(group, tex.contactShadow, 1.15);

  const woodMat = new THREE.MeshStandardMaterial({ map: tex.woodPlanks, roughness: 0.8, metalness: 0.05 });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0x525866, roughness: 0.35, metalness: 0.85 });

  const box = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.75, 1.05), woodMat);
  box.position.y = 0.38;
  box.castShadow = true;
  group.add(box);

  const bandL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 1.09), bandMat);
  bandL.position.set(-0.55, 0.38, 0);
  const bandR = bandL.clone();
  bandR.position.x = 0.55;
  group.add(bandL, bandR);

  const lid = new THREE.Group();
  lid.position.set(0, 0.76, -0.52);
  const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.24, 1.08), woodMat);
  lidMesh.position.set(0, 0.12, 0.52);
  lid.add(lidMesh);
  group.add(lid);

  const glow = new THREE.PointLight(0xfacc15, 2.5, 8);
  glow.position.y = 1.25;
  group.add(glow);

  return { group, lid, glow };
}

export function buildLockerProp(tex: ProceduralTextureSet): {
  group: THREE.Group;
  door: THREE.Group;
} {
  const group = new THREE.Group();
  addContactShadow(group, tex.contactShadow, 1.2);

  const woodMat = new THREE.MeshStandardMaterial({ map: tex.woodPlanks, color: 0x6b4b32, roughness: 0.78, metalness: 0.05 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x737985, roughness: 0.3, metalness: 0.85 });

  const back = new THREE.Mesh(new THREE.BoxGeometry(1.7, 3.2, 0.16), woodMat);
  back.position.set(0, 1.6, -0.72);
  back.castShadow = true;
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.2, 1.6), woodMat);
  sideL.position.set(-0.78, 1.6, 0);
  sideL.castShadow = true;
  const sideR = sideL.clone();
  sideR.position.x = 0.78;
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.16, 1.6), woodMat);
  top.position.set(0, 3.2, 0);
  group.add(back, sideL, sideR, top);

  const door = new THREE.Group();
  door.position.set(-0.76, 1.6, 0.76);
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.04, 0.12), woodMat);
  doorPanel.position.set(0.76, 0, 0);
  doorPanel.castShadow = true;
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.12), metalMat);
  handle.position.set(1.32, 0, 0.08);
  door.add(doorPanel, handle);
  group.add(door);

  return { group, door };
}

export function buildCarPartProp(
  tex: ProceduralTextureSet,
  kind: 'engine' | 'fuel' | 'tire'
): {
  group: THREE.Group;
  orb: THREE.Mesh;
  beacon: THREE.Mesh;
  light: THREE.PointLight;
} {
  const group = new THREE.Group();
  addContactShadow(group, tex.contactShadow, 1.4);

  const colorHex = kind === 'engine' ? 0x46d7ff : kind === 'fuel' ? 0xff8232 : 0x69eb91;

  const pedestal = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.25, 1.8),
    new THREE.MeshStandardMaterial({ map: tex.concrete, roughness: 0.9 })
  );
  pedestal.position.y = 0.125;
  group.add(pedestal);

  if (kind === 'engine') {
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.9, 1.0),
      new THREE.MeshStandardMaterial({ color: 0x738091, roughness: 0.45, metalness: 0.8 })
    );
    block.position.y = 0.7;
    block.castShadow = true;
    const coil = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.3, 0.55),
      new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 1.4 })
    );
    coil.position.y = 1.25;
    group.add(block, coil);
  } else if (kind === 'fuel') {
    const can = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.95, 1.05),
      new THREE.MeshStandardMaterial({ color: 0xcd262a, roughness: 0.45, metalness: 0.15 })
    );
    can.position.y = 0.72;
    can.castShadow = true;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.2, 8),
      new THREE.MeshStandardMaterial({ color: 0xffcd41, emissive: 0xffcd41, emissiveIntensity: 0.8 })
    );
    cap.position.set(0, 1.25, -0.25);
    group.add(can, cap);
  } else {
    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.75, 0.55, 16),
      new THREE.MeshStandardMaterial({ color: 0x1c1c20, roughness: 0.9 })
    );
    tire.rotation.z = Math.PI / 2;
    tire.position.y = 0.98;
    tire.castShadow = true;
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.38, 0.58, 12),
      new THREE.MeshStandardMaterial({ color: 0xbec8d7, roughness: 0.3, metalness: 0.85 })
    );
    rim.rotation.z = Math.PI / 2;
    rim.position.y = 0.98;
    group.add(tire, rim);
  }

  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 12, 12),
    new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 2.2 })
  );
  orb.position.y = 2.05;
  group.add(orb);

  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.16, 14, 8),
    new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.2, depthWrite: false })
  );
  beacon.position.y = 9.0;
  group.add(beacon);

  const light = new THREE.PointLight(colorHex, 3.8, 13);
  light.position.y = 2.2;
  group.add(light);

  return { group, orb, beacon, light };
}

export function buildCrashedJeepProp(tex: ProceduralTextureSet): {
  group: THREE.Group;
  hood: THREE.Mesh;
  missingWheel: THREE.Group;
  headlights: THREE.PointLight[];
  orb: THREE.Mesh;
  beacon: THREE.Mesh;
  light: THREE.PointLight;
} {
  const group = new THREE.Group();
  addContactShadow(group, tex.contactShadow, 4.2);

  const greenMat = new THREE.MeshStandardMaterial({ color: 0x2e4234, roughness: 0.65, metalness: 0.25 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1a1c22, roughness: 0.55, metalness: 0.7 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x96bed2, transparent: true, opacity: 0.55, roughness: 0.15 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.5, 7.6), darkMetal);
  chassis.position.y = 0.85;
  chassis.castShadow = true;
  group.add(chassis);

  // Tilted crashed hood (straightened when engine is installed)
  const hood = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.6, 2.3), greenMat);
  hood.position.set(0, 1.55, -2.5);
  hood.rotation.x = 0.22;
  hood.rotation.z = -0.06;
  hood.castShadow = true;
  group.add(hood);

  const cabinBody = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.0, 4.4), greenMat);
  cabinBody.position.set(0, 1.45, 1.3);
  cabinBody.castShadow = true;
  group.add(cabinBody);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.0, 0.12), glassMat);
  windshield.position.set(0, 2.35, -1.2);
  windshield.rotation.x = -0.25;
  group.add(windshield);

  // Roll bars
  [-1.45, 1.45].forEach((rx) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.1, 0.18), darkMetal);
    bar.position.set(rx, 2.35, 1.4);
    group.add(bar);
  });
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(3.08, 0.18, 0.18), darkMetal);
  topBar.position.set(0, 3.35, 1.4);
  group.add(topBar);

  // 4 Wheels (front-left missing until Tire installed)
  const missingWheel = new THREE.Group();
  missingWheel.visible = false;

  const wheelCoords: [number, number, boolean][] = [
    [-1.8, -2.2, true],
    [1.8, -2.2, false],
    [-1.8, 2.2, false],
    [1.8, 2.2, false],
  ];
  wheelCoords.forEach(([wx, wz, isMissing]) => {
    const wg = isMissing ? missingWheel : new THREE.Group();
    wg.position.set(wx, 0.72, wz);
    const wMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.55, 14), tireMat);
    wMesh.rotation.z = Math.PI / 2;
    wMesh.castShadow = true;
    wg.add(wMesh);
    group.add(wg);
  });

  // Dim damaged headlights (brighten when started!)
  const headlights: THREE.PointLight[] = [];
  [-1.1, 1.1].forEach((hx) => {
    const hl = new THREE.PointLight(0xffcf96, 1.2, 16);
    hl.position.set(hx, 1.35, -3.9);
    group.add(hl);
    headlights.push(hl);
  });

  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xffb941, emissive: 0xffb941, emissiveIntensity: 2.3 })
  );
  orb.position.set(0, 3.9, -1.5);
  group.add(orb);

  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.22, 16, 8),
    new THREE.MeshBasicMaterial({ color: 0xffb941, transparent: true, opacity: 0.22, depthWrite: false })
  );
  beacon.position.set(0, 11.8, -1.5);
  group.add(beacon);

  const light = new THREE.PointLight(0xffb941, 4.5, 16);
  light.position.set(0, 4.1, -1.5);
  group.add(light);

  return { group, hood, missingWheel, headlights, orb, beacon, light };
}
