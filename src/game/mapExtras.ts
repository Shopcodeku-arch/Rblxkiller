import * as THREE from 'three';
import { addContactShadow } from './models';

export function buildCampfireProp(shadowTex: THREE.Texture): {
  group: THREE.Group;
  light: THREE.PointLight;
  flames: THREE.Mesh[];
} {
  const group = new THREE.Group();
  addContactShadow(group, shadowTex, 2.0);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x454952, roughness: 0.9 });
  const logMat = new THREE.MeshStandardMaterial({ color: 0x3b2414, roughness: 0.95 });

  // Stone ring
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), stoneMat);
    stone.position.set(Math.cos(a) * 1.15, 0.2, Math.sin(a) * 1.15);
    stone.scale.set(1.1, 0.7, 1.0);
    group.add(stone);
  }

  // Crossed logs
  for (let i = 0; i < 4; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.8, 7), logMat);
    log.position.y = 0.26;
    log.rotation.z = Math.PI / 2 - 0.18;
    log.rotation.y = (i / 4) * Math.PI;
    group.add(log);
  }

  // Flame cones
  const flames: THREE.Mesh[] = [];
  const f1 = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 1.35, 6),
    new THREE.MeshBasicMaterial({ color: 0xff6e20 })
  );
  f1.position.y = 0.75;
  const f2 = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.95, 6),
    new THREE.MeshBasicMaterial({ color: 0xffd046 })
  );
  f2.position.y = 0.65;
  group.add(f1, f2);
  flames.push(f1, f2);

  const light = new THREE.PointLight(0xff7f2a, 8, 22);
  light.position.y = 1.6;
  group.add(light);

  return { group, light, flames };
}
