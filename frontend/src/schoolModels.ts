// 3D предмети, които се учат в училище. Всеки се сглобява от прости форми
// (кутии, цилиндри, сфери, тори), затова няма файлове с модели за зареждане.
// build() връща THREE.Group; update(t), ако го има, анимира модела (t = секунди).

import * as THREE from 'three'

export interface SchoolModel {
  name: string
  subject: string
  build: () => THREE.Group
}

type Vec = [number, number, number]

function material(color: THREE.ColorRepresentation, options: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05, ...options })
}

const metal = (color: THREE.ColorRepresentation = '#c9ced6') => material(color, { metalness: 0.85, roughness: 0.28 })
const glass = (color: THREE.ColorRepresentation = '#bfe6ff', opacity = 0.35) =>
  material(color, { transparent: true, opacity, roughness: 0.05, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide })
const glow = (color: THREE.ColorRepresentation, intensity = 0.9) => material(color, { emissive: color, emissiveIntensity: intensity })

function mesh(geometry: THREE.BufferGeometry, mat: THREE.Material, position: Vec = [0, 0, 0], rotation: Vec = [0, 0, 0]) {
  const result = new THREE.Mesh(geometry, mat)
  result.position.set(...position)
  result.rotation.set(...rotation)
  return result
}

function group(...children: THREE.Object3D[]) {
  const result = new THREE.Group()
  result.add(...children)
  return result
}

// Цилиндър между две точки (за крака, пръчки, оси)
function rod(from: Vec, to: Vec, radius: number, mat: THREE.Material, segments = 12) {
  const start = new THREE.Vector3(...from)
  const end = new THREE.Vector3(...to)
  const length = start.distanceTo(end)
  const result = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, segments), mat)
  result.position.copy(start).add(end).multiplyScalar(0.5)
  result.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.sub(start).normalize())
  return result
}

const PI = Math.PI

// ---------------------------------------------------------------------

function notebook() {
  const cover = material('#3b6fd8')
  const pages = material('#fbfaf5', { roughness: 0.9 })
  const ring = metal()
  const result = group(
    mesh(new THREE.BoxGeometry(1.7, 0.08, 2.2), cover, [0, -0.08, 0]),
    mesh(new THREE.BoxGeometry(1.62, 0.12, 2.12), pages, [0.02, 0.02, 0]),
    mesh(new THREE.BoxGeometry(1.7, 0.05, 2.2), cover, [0, 0.105, 0]),
    mesh(new THREE.BoxGeometry(0.9, 0.01, 0.4), material('#ffffff'), [0.2, 0.135, -0.45]),
  )
  for (let index = 0; index < 9; index++) {
    result.add(mesh(new THREE.TorusGeometry(0.1, 0.014, 8, 20), ring, [-0.82, 0.02, -0.92 + index * 0.23], [0, PI / 2, 0]))
  }
  for (let line = 0; line < 3; line++) {
    result.add(mesh(new THREE.BoxGeometry(0.7, 0.012, 0.025), material('#9db4ea'), [0.2, 0.135, -0.5 + line * 0.07 + 0.05]))
  }
  return result
}

function laptop() {
  const shell = metal('#9aa3ad')
  const base = group(
    mesh(new THREE.BoxGeometry(2.2, 0.09, 1.5), shell),
    mesh(new THREE.BoxGeometry(1.9, 0.01, 0.75), material('#2b2f36'), [0, 0.05, -0.2]),
    mesh(new THREE.BoxGeometry(0.6, 0.01, 0.35), material('#7d868f'), [0, 0.05, 0.45]),
  )
  const lid = group(
    mesh(new THREE.BoxGeometry(2.2, 1.45, 0.06), shell, [0, 0.725, 0]),
    mesh(new THREE.BoxGeometry(2.0, 1.25, 0.01), glow('#3d7dff', 0.55), [0, 0.74, 0.035]),
    mesh(new THREE.BoxGeometry(1.2, 0.08, 0.012), glow('#a8ffcf', 0.8), [-0.2, 1.0, 0.04]),
    mesh(new THREE.BoxGeometry(0.9, 0.08, 0.012), glow('#ffd36b', 0.8), [-0.35, 0.82, 0.04]),
    mesh(new THREE.BoxGeometry(1.4, 0.08, 0.012), glow('#ffffff', 0.6), [-0.05, 0.64, 0.04]),
  )
  lid.position.set(0, 0.04, -0.75)
  lid.rotation.x = -0.32
  return group(base, lid)
}

function globe() {
  const earth = new THREE.Group()
  earth.add(mesh(new THREE.SphereGeometry(0.9, 48, 32), material('#2f7fd1', { roughness: 0.4 })))
  const land = material('#4caf50', { roughness: 0.8 })
  // "континенти": сплескани сфери върху повърхността
  const patches: [number, number, number][] = [
    [0.5, 0.3, 0.45], [0.2, -0.2, 0.38], [-0.7, 0.4, 0.5], [-1.1, -0.3, 0.3], [1.6, 0.5, 0.55],
    [2.2, -0.4, 0.33], [2.9, 0.2, 0.42], [-2.2, 0.8, 0.3], [0.9, -0.9, 0.25],
  ]
  for (const [lon, lat, size] of patches) {
    const patch = mesh(new THREE.SphereGeometry(size, 20, 12), land)
    patch.scale.set(1, 1, 0.12)
    const direction = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon))
    patch.position.copy(direction.multiplyScalar(0.84))
    patch.lookAt(0, 0, 0)
    earth.add(patch)
  }
  earth.rotation.z = 0.41 // наклонът на земната ос, 23,5°
  const brass = metal('#c9a227')
  return group(
    earth,
    mesh(new THREE.TorusGeometry(1.0, 0.03, 10, 64, PI * 1.25), brass, [0, 0, 0], [0, PI / 2, 0.41 - PI * 0.62]),
    rod([0, -1.0, 0], [0, -1.35, 0], 0.05, brass),
    mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.12, 32), material('#5a3a22'), [0, -1.4, 0]),
  )
}

function setSquare() {
  const shape = new THREE.Shape()
  shape.moveTo(0, 0).lineTo(2.2, 0).lineTo(0, 1.6).lineTo(0, 0)
  const hole = new THREE.Path()
  hole.moveTo(0.35, 0.25).lineTo(1.25, 0.25).lineTo(0.35, 0.9).lineTo(0.35, 0.25)
  shape.holes.push(hole)
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 })
  geometry.center()
  const result = group(mesh(geometry, glass('#58c4ff', 0.55)))
  const ticks = material('#0b3a66')
  for (let index = 1; index < 20; index++) {
    const long = index % 5 === 0
    result.add(mesh(new THREE.BoxGeometry(0.012, long ? 0.12 : 0.07, 0.07), ticks, [-1.1 + index * 0.1, -0.8 + (long ? 0.06 : 0.035), 0]))
  }
  return result
}

function pencil() {
  const body = mesh(new THREE.CylinderGeometry(0.13, 0.13, 2.0, 6), material('#ffc928'))
  const wood = mesh(new THREE.ConeGeometry(0.13, 0.38, 6), material('#e8c39a'), [0, -1.19, 0], [PI, 0, 0])
  const lead = mesh(new THREE.ConeGeometry(0.045, 0.13, 12), material('#2b2b2b'), [0, -1.32, 0], [PI, 0, 0])
  const ferrule = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.2, 20), metal(), [0, 1.1, 0])
  const eraser = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.22, 20), material('#ff8fa3'), [0, 1.31, 0])
  const result = group(body, wood, lead, ferrule, eraser)
  result.rotation.z = -0.7
  return result
}

function scissors() {
  const steel = metal()
  const handle = material('#e53935', { roughness: 0.4 })
  function half(side: 1 | -1) {
    const shape = new THREE.Shape()
    shape.moveTo(0, 0).lineTo(1.6, side * 0.04).lineTo(1.6, side * 0.02).lineTo(0, -side * 0.13).lineTo(0, 0)
    const blade = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false }), steel)
    const shank = rod([0, -side * 0.05, 0.015], [-0.55, -side * 0.28, 0.015], 0.045, steel)
    const ring = mesh(new THREE.TorusGeometry(0.26, 0.07, 12, 32), handle, [-0.78, -side * 0.38, 0.015])
    ring.scale.set(1, 0.75, 1)
    const result = group(blade, shank, ring)
    result.rotation.z = side * 0.22
    result.position.z = side * 0.02
    return result
  }
  return group(half(1), half(-1), mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 16), steel, [0, 0, 0.02], [PI / 2, 0, 0]))
}

function telescope() {
  const tube = group(
    mesh(new THREE.CylinderGeometry(0.17, 0.23, 1.9, 32), material('#f4f6fa', { roughness: 0.35 })),
    mesh(new THREE.TorusGeometry(0.235, 0.035, 10, 32), metal('#c9a227'), [0, 0.95, 0], [PI / 2, 0, 0]),
    mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 32), glass('#9fd3ff', 0.6), [0, 0.95, 0]),
    mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.35, 16), material('#222'), [0, -1.1, 0]),
    mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 16), material('#f4f6fa'), [0.2, 0.55, 0], [0, 0, PI / 2]),
    mesh(new THREE.BoxGeometry(0.5, 0.06, 0.06), material('#1f2a44'), [0, -0.2, 0]),
  )
  tube.rotation.z = -1.0
  tube.position.y = 0.35
  const legs = material('#3a3f47')
  const top: Vec = [0, 0.05, 0]
  return group(
    tube,
    mesh(new THREE.SphereGeometry(0.1, 16, 12), metal('#555'), top),
    rod(top, [0.75, -1.3, 0.35], 0.035, legs),
    rod(top, [-0.65, -1.3, 0.45], 0.035, legs),
    rod(top, [0, -1.3, -0.75], 0.035, legs),
  )
}

function barometer() {
  const result = group(
    mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.18, 48), material('#6b3f1f', { roughness: 0.45 }), [0, 0, 0], [PI / 2, 0, 0]),
    mesh(new THREE.TorusGeometry(0.92, 0.05, 12, 64), metal('#d4af37'), [0, 0, 0.1]),
    mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.02, 48), material('#fffaf0'), [0, 0, 0.09], [PI / 2, 0, 0]),
    mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.01, 48), glass('#ffffff', 0.18), [0, 0, 0.16], [PI / 2, 0, 0]),
    mesh(new THREE.SphereGeometry(0.06, 16, 12), metal('#333'), [0, 0, 0.12]),
  )
  const ink = material('#2a2a2a')
  for (let index = 0; index <= 20; index++) {
    const angle = PI * 1.25 - (index / 20) * PI * 1.5
    const long = index % 5 === 0
    const tick = mesh(new THREE.BoxGeometry(0.02, long ? 0.16 : 0.09, 0.01), ink, [Math.cos(angle) * 0.72, Math.sin(angle) * 0.72, 0.11])
    tick.rotation.z = angle - PI / 2
    result.add(tick)
  }
  const arc = mesh(new THREE.TorusGeometry(0.55, 0.035, 8, 40, PI * 0.5), material('#d84a3a'), [0, 0, 0.105], [0, 0, PI * 0.25])
  const needle = mesh(new THREE.BoxGeometry(0.03, 0.75, 0.01), material('#1d3d8f'), [0.2, 0.26, 0.13], [0, 0, -0.65])
  result.add(arc, needle)
  return result
}

function human() {
  const skin = material('#f1c27d')
  const shirt = material('#2e8b57')
  const trousers = material('#2c3e70')
  return group(
    mesh(new THREE.SphereGeometry(0.3, 32, 24), skin, [0, 1.15, 0]),
    mesh(new THREE.SphereGeometry(0.31, 32, 16, 0, PI * 2, 0, PI / 2.2), material('#4a2c17'), [0, 1.2, -0.02]),
    mesh(new THREE.CapsuleGeometry(0.33, 0.55, 8, 16), shirt, [0, 0.38, 0]),
    rod([0.38, 0.7, 0], [0.62, 0.05, 0.1], 0.09, shirt),
    rod([-0.38, 0.7, 0], [-0.62, 0.05, 0.1], 0.09, shirt),
    mesh(new THREE.SphereGeometry(0.1, 16, 12), skin, [0.64, -0.02, 0.11]),
    mesh(new THREE.SphereGeometry(0.1, 16, 12), skin, [-0.64, -0.02, 0.11]),
    mesh(new THREE.CapsuleGeometry(0.12, 0.75, 8, 16), trousers, [0.16, -0.55, 0]),
    mesh(new THREE.CapsuleGeometry(0.12, 0.75, 8, 16), trousers, [-0.16, -0.55, 0]),
    mesh(new THREE.BoxGeometry(0.2, 0.1, 0.32), material('#222'), [0.16, -1.05, 0.06]),
    mesh(new THREE.BoxGeometry(0.2, 0.1, 0.32), material('#222'), [-0.16, -1.05, 0.06]),
  )
}

function train() {
  const red = material('#c62828', { roughness: 0.35 })
  const black = material('#1d1d1d', { roughness: 0.6 })
  const gold = metal('#d4af37')
  const result = group(
    mesh(new THREE.BoxGeometry(2.4, 0.2, 0.9), black, [0, -0.25, 0]),
    mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.4, 32), red, [0.4, 0.2, 0], [0, 0, PI / 2]),
    mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.08, 32), gold, [1.08, 0.2, 0], [0, 0, PI / 2]),
    mesh(new THREE.BoxGeometry(0.8, 0.95, 0.9), red, [-0.8, 0.33, 0]),
    mesh(new THREE.BoxGeometry(0.95, 0.08, 1.0), black, [-0.8, 0.84, 0]),
    mesh(new THREE.BoxGeometry(0.4, 0.35, 0.92), glass('#bde3ff', 0.7), [-0.8, 0.45, 0]),
    mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.5, 20), black, [0.85, 0.75, 0]),
    mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.1, 20), black, [0.85, 1.03, 0]),
    mesh(new THREE.SphereGeometry(0.14, 16, 12), gold, [0.25, 0.65, 0]),
    mesh(new THREE.ConeGeometry(0.42, 0.4, 4), black, [1.35, -0.3, 0], [0, PI / 4, -PI / 2]),
  )
  for (const x of [-0.8, -0.1, 0.6]) {
    for (const z of [-0.47, 0.47]) {
      result.add(mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 24), red, [x, -0.42, z], [PI / 2, 0, 0]))
      result.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 12), gold, [x, -0.42, z * 1.03], [PI / 2, 0, 0]))
    }
  }
  return result
}

function sun() {
  const core = mesh(new THREE.SphereGeometry(0.8, 48, 32), glow('#ffb300', 1.1))
  const rays = new THREE.Group()
  const rayMaterial = glow('#ffd54f', 0.9)
  const count = 26
  for (let index = 0; index < count; index++) {
    // равномерно разпределени по сферата (спирала на Фибоначи)
    const y = 1 - (index / (count - 1)) * 2
    const radius = Math.sqrt(1 - y * y)
    const theta = index * 2.399963
    const direction = new THREE.Vector3(Math.cos(theta) * radius, y, Math.sin(theta) * radius)
    const ray = mesh(new THREE.ConeGeometry(0.13, 0.45, 12), rayMaterial)
    ray.position.copy(direction.clone().multiplyScalar(1.0))
    ray.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction)
    rays.add(ray)
  }
  const result = group(core, rays)
  result.userData.update = (time: number) => {
    const pulse = 1 + Math.sin(time * 2.4) * 0.06
    rays.scale.setScalar(pulse)
    rays.rotation.y = time * 0.25
  }
  return result
}

function sword() {
  const blade = new THREE.Shape()
  blade.moveTo(-0.11, 0).lineTo(0.11, 0).lineTo(0.11, 1.85).lineTo(0, 2.1).lineTo(-0.11, 1.85).lineTo(-0.11, 0)
  const geometry = new THREE.ExtrudeGeometry(blade, { depth: 0.03, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 })
  geometry.translate(0, 0, -0.015)
  const gold = metal('#d4af37')
  const result = group(
    mesh(geometry, metal('#dfe5ec'), [0, -0.5, 0]),
    mesh(new THREE.BoxGeometry(0.03, 1.7, 0.075), metal('#aab3bd'), [0, 0.4, 0]),
    mesh(new THREE.BoxGeometry(0.85, 0.1, 0.12), gold, [0, -0.52, 0]),
    mesh(new THREE.SphereGeometry(0.08, 16, 12), gold, [0.44, -0.52, 0]),
    mesh(new THREE.SphereGeometry(0.08, 16, 12), gold, [-0.44, -0.52, 0]),
    mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.55, 16), material('#5d3a1a', { roughness: 0.9 }), [0, -0.85, 0]),
    mesh(new THREE.SphereGeometry(0.12, 20, 16), gold, [0, -1.18, 0]),
    mesh(new THREE.SphereGeometry(0.045, 12, 8), material('#c62828', { roughness: 0.2 }), [0, -0.52, 0.07]),
  )
  result.rotation.z = 0.5
  return result
}

function crown() {
  const gold = metal('#e6b422')
  const result = group(
    mesh(new THREE.CylinderGeometry(0.9, 0.85, 0.5, 48, 1, true), material('#e6b422', { metalness: 0.85, roughness: 0.28, side: THREE.DoubleSide })),
    mesh(new THREE.TorusGeometry(0.86, 0.05, 10, 64), gold, [0, -0.25, 0], [PI / 2, 0, 0]),
    mesh(new THREE.TorusGeometry(0.9, 0.04, 10, 64), gold, [0, 0.25, 0], [PI / 2, 0, 0]),
    mesh(new THREE.CylinderGeometry(0.84, 0.82, 0.3, 40), material('#8e1b2b', { roughness: 0.8 }), [0, -0.1, 0]),
  )
  const gems = ['#d32f2f', '#1e88e5', '#43a047', '#8e24aa']
  for (let index = 0; index < 8; index++) {
    const angle = (index / 8) * PI * 2
    const x = Math.cos(angle)
    const z = Math.sin(angle)
    const spike = mesh(new THREE.ConeGeometry(0.17, 0.55, 4), gold, [x * 0.88, 0.5, z * 0.88])
    spike.rotation.y = -angle
    result.add(spike, mesh(new THREE.SphereGeometry(0.07, 16, 12), gold, [x * 0.88, 0.8, z * 0.88]))
    result.add(mesh(new THREE.SphereGeometry(0.08, 16, 12), material(gems[index % 4], { roughness: 0.1, metalness: 0.3 }),
      [Math.cos(angle + PI / 8) * 0.9, 0, Math.sin(angle + PI / 8) * 0.9]))
  }
  return result
}

function multimeter() {
  const result = group(
    mesh(new THREE.BoxGeometry(1.25, 2.0, 0.35), material('#f2b705', { roughness: 0.6 })),
    mesh(new THREE.BoxGeometry(1.05, 1.8, 0.05), material('#2b2f36'), [0, 0, 0.18]),
    mesh(new THREE.BoxGeometry(0.85, 0.42, 0.03), glow('#a5d6a7', 0.35), [0, 0.6, 0.21]),
    mesh(new THREE.BoxGeometry(0.55, 0.12, 0.01), material('#1b3b1d'), [0, 0.6, 0.225]),
    mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 32), material('#111'), [0, -0.1, 0.23], [PI / 2, 0, 0]),
    mesh(new THREE.BoxGeometry(0.07, 0.36, 0.04), material('#eeeeee'), [0.06, -0.02, 0.29], [0, 0, -0.5]),
    mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 16), material('#c62828'), [-0.32, -0.7, 0.22], [PI / 2, 0, 0]),
    mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 16), material('#111'), [0, -0.7, 0.22], [PI / 2, 0, 0]),
    mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 16), material('#c62828'), [0.32, -0.7, 0.22], [PI / 2, 0, 0]),
  )
  const white = material('#ffffff')
  for (let index = 0; index < 8; index++) {
    const angle = (index / 8) * PI * 2
    result.add(mesh(new THREE.BoxGeometry(0.04, 0.04, 0.01), white, [Math.cos(angle) * 0.4, -0.1 + Math.sin(angle) * 0.4, 0.21]))
  }
  // сонди
  result.add(rod([0.55, -1.15, 0.2], [0.95, -0.2, 0.3], 0.04, material('#c62828')))
  result.add(rod([0.95, -0.2, 0.3], [1.02, 0.05, 0.32], 0.012, metal()))
  result.add(rod([-0.55, -1.15, 0.2], [-0.95, -0.2, 0.3], 0.04, material('#111')))
  result.add(rod([-0.95, -0.2, 0.3], [-1.02, 0.05, 0.32], 0.012, metal()))
  return result
}

function guitar() {
  const wood = material('#c97a2b', { roughness: 0.4 })
  const dark = material('#3e2312')
  const result = group(
    mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.28, 48), wood, [0, -0.6, 0], [PI / 2, 0, 0]),
    mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.28, 48), wood, [0, 0.15, 0], [PI / 2, 0, 0]),
    mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 32), material('#1a0d05'), [0, -0.15, 0.141], [PI / 2, 0, 0]),
    mesh(new THREE.TorusGeometry(0.22, 0.02, 8, 32), material('#f5deb3'), [0, -0.15, 0.142]),
    mesh(new THREE.BoxGeometry(0.2, 1.5, 0.1), dark, [0, 1.2, 0.08]),
    mesh(new THREE.BoxGeometry(0.28, 0.4, 0.08), dark, [0, 2.1, 0.06]),
    mesh(new THREE.BoxGeometry(0.4, 0.07, 0.05), dark, [0, -0.85, 0.16]),
  )
  const string = metal('#eeeeee')
  for (let index = 0; index < 6; index++) {
    const x = -0.075 + index * 0.03
    result.add(rod([x, -0.85, 0.19], [x * 0.85, 1.95, 0.14], 0.005, string, 6))
  }
  for (let index = 0; index < 6; index++) {
    result.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 10), metal(), [index < 3 ? -0.2 : 0.2, 1.97 + (index % 3) * 0.12, 0.06], [0, 0, PI / 2]))
  }
  result.rotation.z = -0.45
  return result
}

function musicNotes() {
  const ink = material('#1c1c28', { roughness: 0.25, metalness: 0.2 })
  function note(x: number, height: number) {
    const head = mesh(new THREE.SphereGeometry(0.26, 32, 20), ink, [x, 0, 0], [0, 0, 0.45])
    head.scale.set(1.3, 0.9, 0.7)
    const stem = mesh(new THREE.BoxGeometry(0.06, height, 0.06), ink, [x + 0.3, height / 2, 0])
    return group(head, stem)
  }
  const beam = mesh(new THREE.BoxGeometry(1.15, 0.16, 0.08), ink, [0.85, 1.75, 0], [0, 0, 0.12])
  const result = group(note(0, 1.7), note(1.1, 1.85), beam)
  result.position.set(-0.6, -0.8, 0)
  return group(result)
}

function microscope() {
  const body = material('#e9edf2', { roughness: 0.35 })
  const dark = material('#2c3440')
  return group(
    mesh(new THREE.BoxGeometry(1.1, 0.14, 1.3), dark, [0, -1.0, 0.1]),
    mesh(new THREE.TorusGeometry(0.75, 0.11, 16, 40, PI * 0.9), body, [0.15, -0.25, -0.35], [0, PI / 2, PI * 0.55]),
    mesh(new THREE.BoxGeometry(0.8, 0.06, 0.7), dark, [0, -0.35, 0.25]),
    mesh(new THREE.BoxGeometry(0.45, 0.015, 0.2), glass('#ffffff', 0.7), [0, -0.31, 0.25]),
    rod([0, 0.45, 0.0], [0, 1.1, -0.35], 0.11, body),
    rod([0, 1.1, -0.35], [0, 1.4, -0.52], 0.075, dark),
    rod([0, 0.45, 0.0], [0, 0.05, 0.25], 0.13, body),
    rod([0, 0.05, 0.25], [0, -0.2, 0.25], 0.045, metal()),
    rod([0.08, 0.05, 0.22], [0.13, -0.15, 0.2], 0.035, metal('#d4af37')),
    mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 24), dark, [0.3, -0.5, -0.4], [0, 0, PI / 2]),
    mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 24), dark, [-0.3, -0.5, -0.4], [0, 0, PI / 2]),
  )
}

function flask() {
  const profile = [
    [0.02, -1.0], [0.85, -1.0], [0.9, -0.95], [0.3, 0.5], [0.24, 0.6], [0.24, 1.05], [0.29, 1.1],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  const liquid = [[0.0, -0.97], [0.82, -0.97], [0.55, -0.25], [0.0, -0.25]].map(([x, y]) => new THREE.Vector2(x, y))
  const surface = mesh(new THREE.CircleGeometry(0.55, 40), glow('#7cff6b', 0.4), [0, -0.25, 0], [-PI / 2, 0, 0])
  const result = group(
    mesh(new THREE.LatheGeometry(profile, 48), glass('#d8f1ff', 0.3)),
    mesh(new THREE.LatheGeometry(liquid, 48), material('#3ddc84', { transparent: true, opacity: 0.85, emissive: '#1fa55a', emissiveIntensity: 0.35 })),
    surface,
  )
  const bubbles = material('#c8ffd0', { transparent: true, opacity: 0.8 })
  for (const [x, y, z, r] of [[0.15, -0.5, 0.1, 0.06], [-0.2, -0.7, -0.1, 0.05], [0.05, 0.1, 0, 0.045], [-0.05, 0.4, 0.04, 0.035]]) {
    result.add(mesh(new THREE.SphereGeometry(r, 12, 8), bubbles, [x, y, z]))
  }
  return result
}

function atom() {
  const nucleus = new THREE.Group()
  const proton = material('#e53935', { roughness: 0.3 })
  const neutron = material('#90a4ae', { roughness: 0.3 })
  for (let index = 0; index < 12; index++) {
    const direction = new THREE.Vector3(Math.sin(index * 2.4) * 0.9, Math.cos(index * 1.7), Math.sin(index * 3.1)).normalize()
    nucleus.add(mesh(new THREE.SphereGeometry(0.15, 20, 14), index % 2 ? proton : neutron,
      direction.multiplyScalar(0.14 + (index % 3) * 0.04).toArray() as Vec))
  }
  const orbitMaterial = glow('#80d8ff', 0.6)
  const electronMaterial = glow('#40c4ff', 1.2)
  const orbits: { pivot: THREE.Group; electron: THREE.Mesh; speed: number }[] = []
  const result = group(nucleus)
  ;[[PI / 2, 0], [PI / 2, PI / 3], [PI / 2, -PI / 3]].forEach(([tilt, turn], index) => {
    const pivot = new THREE.Group()
    pivot.rotation.set(tilt + 0.25 * index, turn, 0)
    pivot.add(mesh(new THREE.TorusGeometry(1.1, 0.012, 8, 96), orbitMaterial))
    const electron = mesh(new THREE.SphereGeometry(0.08, 16, 12), electronMaterial)
    pivot.add(electron)
    orbits.push({ pivot, electron, speed: 1.4 + index * 0.35 })
    result.add(pivot)
  })
  result.userData.update = (time: number) => {
    orbits.forEach(({ electron, speed }, index) => {
      const angle = time * speed + index * 2
      electron.position.set(Math.cos(angle) * 1.1, Math.sin(angle) * 1.1, 0)
    })
  }
  return result
}

function dna() {
  const result = new THREE.Group()
  const strandA = material('#42a5f5', { roughness: 0.3 })
  const strandB = material('#ef5350', { roughness: 0.3 })
  const bases = ['#ffca28', '#66bb6a', '#ab47bc', '#26c6da'].map((color) => material(color))
  const steps = 22
  for (let index = 0; index < steps; index++) {
    const y = -1.3 + (index / (steps - 1)) * 2.6
    const angle = index * 0.55
    const a: Vec = [Math.cos(angle) * 0.6, y, Math.sin(angle) * 0.6]
    const b: Vec = [Math.cos(angle + PI) * 0.6, y, Math.sin(angle + PI) * 0.6]
    result.add(mesh(new THREE.SphereGeometry(0.1, 16, 12), strandA, a))
    result.add(mesh(new THREE.SphereGeometry(0.1, 16, 12), strandB, b))
    result.add(rod(a, [0, y, 0], 0.035, bases[index % 4], 8))
    result.add(rod([0, y, 0], b, 0.035, bases[(index + 2) % 4], 8))
  }
  const holder = group(result)
  holder.userData.update = (time: number) => { result.rotation.y = time * 0.6 }
  return holder
}

function drawingCompass() {
  const steel = metal()
  const hinge: Vec = [0, 1.0, 0]
  return group(
    rod(hinge, [-0.55, -1.0, 0], 0.05, steel),
    rod(hinge, [0.55, -0.75, 0], 0.05, steel),
    mesh(new THREE.ConeGeometry(0.03, 0.25, 12), steel, [-0.6, -1.15, 0], [0, 0, -0.27 + PI]),
    rod([0.55, -0.75, 0], [0.62, -1.0, 0], 0.07, material('#ffc928'), 6),
    mesh(new THREE.ConeGeometry(0.035, 0.12, 6), material('#333'), [0.635, -1.07, 0], [0, 0, PI + 0.27]),
    mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.14, 24), metal('#d4af37'), hinge, [PI / 2, 0, 0]),
    rod([0, 1.05, 0], [0, 1.45, 0], 0.05, material('#1d3d8f')),
    rod([-0.25, -0.05, 0], [0.25, 0.05, 0], 0.02, steel, 8),
  )
}

function magnet() {
  const red = material('#d32f2f', { roughness: 0.4 })
  const blue = material('#1e5bd8', { roughness: 0.4 })
  const steel = metal()
  const result = group(
    mesh(new THREE.TorusGeometry(0.6, 0.26, 20, 48, PI), red, [0, 0.3, 0]),
    mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.9, 32), red, [0.6, -0.15, 0]),
    mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.9, 32), blue, [-0.6, -0.15, 0]),
    mesh(new THREE.CylinderGeometry(0.265, 0.265, 0.25, 32), steel, [0.6, -0.72, 0]),
    mesh(new THREE.CylinderGeometry(0.265, 0.265, 0.25, 32), steel, [-0.6, -0.72, 0]),
  )
  // половината дъга откъм синия крак е синя (южният полюс)
  result.add(mesh(new THREE.TorusGeometry(0.6, 0.262, 20, 48, PI / 2), blue, [0, 0.3, 0], [0, 0, PI / 2]))
  return result
}

function prism() {
  const result = group(mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.0, 3), glass('#e3f6ff', 0.35), [0, 0, 0], [PI / 2, 0, 0]))
  result.add(mesh(new THREE.BoxGeometry(1.3, 0.04, 0.04), glow('#ffffff', 1.2), [-0.95, -0.05, 0], [0, 0, 0.25]))
  const colors = ['#ff1744', '#ff9100', '#ffea00', '#00e676', '#00b0ff', '#3d5afe', '#d500f9']
  colors.forEach((color, index) => {
    const angle = -0.35 - index * 0.07
    const ray = mesh(new THREE.BoxGeometry(1.4, 0.035, 0.035), glow(color, 1.2))
    ray.position.set(0.25 + Math.cos(angle) * 0.7, 0.05 + Math.sin(angle) * 0.7, 0)
    ray.rotation.z = angle
    result.add(ray)
  })
  return result
}

function abacus() {
  const wood = material('#8d5a2b', { roughness: 0.6 })
  const rodMaterial = metal('#bbbbbb')
  const result = group(
    mesh(new THREE.BoxGeometry(2.4, 0.14, 0.3), wood, [0, 0.95, 0]),
    mesh(new THREE.BoxGeometry(2.4, 0.14, 0.3), wood, [0, -0.95, 0]),
    mesh(new THREE.BoxGeometry(0.14, 2.04, 0.3), wood, [-1.15, 0, 0]),
    mesh(new THREE.BoxGeometry(0.14, 2.04, 0.3), wood, [1.15, 0, 0]),
  )
  const colors = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5'].map((color) => material(color, { roughness: 0.35 }))
  for (let row = 0; row < 5; row++) {
    const y = 0.68 - row * 0.34
    result.add(rod([-1.1, y, 0], [1.1, y, 0], 0.02, rodMaterial, 8))
    const moved = (row * 3) % 6
    for (let bead = 0; bead < 6; bead++) {
      const x = bead < moved ? -0.95 + bead * 0.2 : 0.0 + bead * 0.2
      const shape = mesh(new THREE.SphereGeometry(0.12, 20, 14), colors[row], [x, y, 0])
      shape.scale.set(0.75, 1, 1)
      result.add(shape)
    }
  }
  return result
}

function apple() {
  const profile: THREE.Vector2[] = []
  for (let index = 0; index <= 32; index++) {
    const t = (index / 32) * PI
    const r = Math.sin(t) * (0.95 + 0.1 * Math.cos(t * 2))
    profile.push(new THREE.Vector2(Math.max(r, 0.001), -Math.cos(t) * 0.85 + (t < 0.4 || t > PI - 0.25 ? 0.12 * Math.sin(t * 5) : 0)))
  }
  const leaf = new THREE.Shape()
  leaf.moveTo(0, 0).quadraticCurveTo(0.25, 0.2, 0.5, 0).quadraticCurveTo(0.25, -0.2, 0, 0)
  const leafMesh = mesh(new THREE.ShapeGeometry(leaf), material('#43a047', { side: THREE.DoubleSide }), [0.05, 1.0, 0], [0.3, 0, 0.5])
  return group(
    mesh(new THREE.LatheGeometry(profile, 48), material('#d62828', { roughness: 0.3 })),
    rod([0, 0.75, 0], [0.08, 1.15, 0], 0.035, material('#5d3a1a'), 8),
    leafMesh,
  )
}

function magnifier() {
  const result = group(
    mesh(new THREE.TorusGeometry(0.7, 0.08, 16, 64), material('#263238', { roughness: 0.3 }), [0, 0.35, 0]),
    mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.05, 48), glass('#cfefff', 0.35), [0, 0.35, 0], [PI / 2, 0, 0]),
    rod([0, -0.43, 0], [0, -0.7, 0], 0.07, metal()),
    rod([0, -0.7, 0], [0, -1.5, 0], 0.11, material('#6d4c41', { roughness: 0.6 })),
  )
  result.rotation.z = 0.6
  return result
}

function palette() {
  const shape = new THREE.Shape()
  shape.absellipse(0, 0, 1.2, 0.9, 0, PI * 2, false, 0)
  const thumb = new THREE.Path()
  thumb.absellipse(-0.6, -0.3, 0.17, 0.14, 0, PI * 2, true, 0)
  shape.holes.push(thumb)
  const board = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.02 }),
    material('#d7a86e', { roughness: 0.7 }), [0, 0, 0])
  const result = group(board)
  const paints: [string, number, number][] = [['#e53935', -0.2, 0.55], ['#fdd835', 0.35, 0.55], ['#43a047', 0.8, 0.25],
    ['#1e88e5', 0.75, -0.25], ['#8e24aa', 0.25, -0.55], ['#ffffff', -0.25, -0.6]]
  for (const [color, x, y] of paints) {
    const blob = mesh(new THREE.SphereGeometry(0.17, 20, 12), material(color, { roughness: 0.25 }), [x, y, 0.1])
    blob.scale.set(1, 0.85, 0.4)
    result.add(blob)
  }
  result.add(rod([-0.9, 0.9, 0.25], [0.6, -0.1, 0.25], 0.04, material('#1d3d8f')))
  result.add(mesh(new THREE.ConeGeometry(0.06, 0.25, 12), material('#e53935'), [0.72, -0.18, 0.25], [0, 0, 2.15]))
  result.rotation.x = -0.4
  return result
}

function basketball() {
  const seam = material('#1a1a1a')
  return group(
    mesh(new THREE.SphereGeometry(1, 48, 32), material('#e8702a', { roughness: 0.75 })),
    mesh(new THREE.TorusGeometry(1.005, 0.018, 8, 96), seam),
    mesh(new THREE.TorusGeometry(1.005, 0.018, 8, 96), seam, [0, 0, 0], [0, PI / 2, 0]),
    mesh(new THREE.TorusGeometry(0.72, 0.018, 8, 96), seam, [0.69, 0, 0], [0, PI / 2, 0]),
    mesh(new THREE.TorusGeometry(0.72, 0.018, 8, 96), seam, [-0.69, 0, 0], [0, PI / 2, 0]),
  )
}

export const schoolModels: SchoolModel[] = [
  { name: 'Тетрадка', subject: 'Български език и литература', build: notebook },
  { name: 'Лаптоп', subject: 'Информационни технологии', build: laptop },
  { name: 'Глобус', subject: 'География', build: globe },
  { name: 'Триъгълник', subject: 'Математика', build: setSquare },
  { name: 'Молив', subject: 'Всеки предмет', build: pencil },
  { name: 'Ножица', subject: 'Технологии и предприемачество', build: scissors },
  { name: 'Телескоп', subject: 'Астрономия', build: telescope },
  { name: 'Барометър', subject: 'Физика', build: barometer },
  { name: 'Човек', subject: 'Биология', build: human },
  { name: 'Парен локомотив', subject: 'История', build: train },
  { name: 'Слънце', subject: 'Астрономия', build: sun },
  { name: 'Меч', subject: 'История', build: sword },
  { name: 'Корона', subject: 'История', build: crown },
  { name: 'Мултицет', subject: 'Физика', build: multimeter },
  { name: 'Китара', subject: 'Музика', build: guitar },
  { name: 'Ноти', subject: 'Музика', build: musicNotes },
  { name: 'Микроскоп', subject: 'Биология', build: microscope },
  { name: 'Колба', subject: 'Химия', build: flask },
  { name: 'Атом', subject: 'Химия и физика', build: atom },
  { name: 'ДНК', subject: 'Биология', build: dna },
  { name: 'Пергел', subject: 'Математика', build: drawingCompass },
  { name: 'Магнит', subject: 'Физика', build: magnet },
  { name: 'Призма', subject: 'Физика (оптика)', build: prism },
  { name: 'Сметало', subject: 'Математика', build: abacus },
  { name: 'Ябълката на Нютон', subject: 'Физика', build: apple },
  { name: 'Лупа', subject: 'Човекът и природата', build: magnifier },
  { name: 'Палитра', subject: 'Изобразително изкуство', build: palette },
  { name: 'Баскетболна топка', subject: 'Физическо възпитание', build: basketball },
]

// Центрира модела и го мащабира, така че най-дългата му страна да е size
export function fitModel(model: THREE.Object3D, size = 2.6) {
  const box = new THREE.Box3().setFromObject(model)
  const dimensions = box.getSize(new THREE.Vector3())
  const scale = size / Math.max(dimensions.x, dimensions.y, dimensions.z)
  const center = box.getCenter(new THREE.Vector3())
  const wrapper = new THREE.Group()
  model.position.sub(center)
  wrapper.add(model)
  wrapper.scale.setScalar(scale)
  return wrapper
}

export function disposeModel(model: THREE.Object3D) {
  model.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.geometry.dispose()
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      materials.forEach((entry) => entry.dispose())
    }
  })
}
