import * as T from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"

export type Vec = [number, number, number]
type Paint = number | T.Material

export function modelTools() {
  const cube = new T.BoxGeometry()
  const ball = new T.SphereGeometry(1, 12, 8)
  const cylinder = new T.CylinderGeometry(1, 1, 1, 12)
  const cone = new T.ConeGeometry(1, 1, 10)
  const rounded = new RoundedBoxGeometry(1, 1, 1, 2, 0.12)
  const bough = new T.LatheGeometry(
    [
      [0, -0.49],
      [0.61, -0.48],
      [1, -0.41],
      [0.88, -0.26],
      [0.57, -0.02],
      [0.29, 0.24],
      [0, 0.51],
    ].map(([x, y]) => new T.Vector2(x, y)),
    18
  )
  const vertices = bough.getAttribute("position")
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i)
    const z = vertices.getZ(i)
    const angle = Math.atan2(z, x)
    const radius = Math.hypot(x, z)
    const extension =
      1 + Math.sin(angle * 5) * 0.105 + Math.cos(angle * 9) * 0.055
    vertices.setXYZ(
      i,
      x * extension,
      vertices.getY(i) + Math.sin(angle * 7) * radius * 0.069,
      z * extension
    )
  }
  bough.computeVertexNormals()
  const paints = new Map<number, T.MeshStandardMaterial>()

  function paint(color: Paint) {
    if (typeof color !== "number") return color
    let material = paints.get(color)
    if (!material) {
      material = new T.MeshStandardMaterial({ color, roughness: 0.89 })
      paints.set(color, material)
    }
    return material
  }

  function mesh(
    parent: T.Object3D,
    geometry: T.BufferGeometry,
    color: Paint,
    position: Vec,
    size: Vec = [1, 1, 1]
  ) {
    const object = new T.Mesh(geometry, paint(color))
    object.position.set(...position)
    object.scale.set(...size)
    parent.add(object)
    return object
  }

  return {
    mesh,
    foliage: (parent: T.Object3D, color: Paint, position: Vec, size: Vec) =>
      mesh(parent, bough, color, position, size),
    box: (parent: T.Object3D, color: Paint, position: Vec, size: Vec) =>
      mesh(parent, cube, color, position, size),
    round: (parent: T.Object3D, color: Paint, position: Vec, size: Vec) =>
      mesh(parent, rounded, color, position, size),
    ball: (parent: T.Object3D, color: Paint, position: Vec, size: Vec) =>
      mesh(parent, ball, color, position, size),
    log: (parent: T.Object3D, color: Paint, position: Vec, size: Vec) =>
      mesh(parent, cylinder, color, position, size),
    cone: (parent: T.Object3D, color: Paint, position: Vec, size: Vec) =>
      mesh(parent, cone, color, position, size),
    tube(
      parent: T.Object3D,
      color: Paint,
      points: Vec[],
      radius: number,
      segments = 18
    ) {
      const curve = new T.CatmullRomCurve3(
        points.map((point) => new T.Vector3(...point))
      )
      return mesh(
        parent,
        new T.TubeGeometry(curve, segments, radius, 6),
        color,
        [0, 0, 0]
      )
    },
  }
}

export type ModelTools = ReturnType<typeof modelTools>

export function group(parent: T.Object3D, position: Vec = [0, 0, 0]) {
  const g = new T.Group()
  parent.add(g)
  g.position.set(...position)
  return g
}

export function glow(color: number, intensity = 1) {
  return new T.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.65,
  })
}

export function random(seed: number) {
  let value = seed
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0
    return value / 4294967296
  }
}

export function surfaceDetail(
  kind: "wood" | "stone" | "snow" | "paper" | "fabric"
) {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext("2d")!
  const pixels = ctx.createImageData(128, 128)
  const rand = random(71)
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const knot = Math.hypot((x - 39) * 0.83, (y - 81) * 0.21)
      const grain =
        x +
        2 * Math.sin(y * 0.064) +
        1.2 * Math.sin(y * 0.16 + x * 0.11) +
        4.2 * Math.exp(-knot / 13) * Math.sin(knot * 0.42)
      const ripples =
        Math.sin(x * 0.31 + y * 0.24) * Math.cos(y * 0.36 - x * 0.29)
      const threads =
        Math.sin((x * Math.PI) / 2) * Math.cos((y * Math.PI) / 2) * 25
      const value =
        kind === "wood"
          ? 207 +
            Math.sin(grain * 0.38) * 21 +
            Math.cos(grain * 0.98) * 12 +
            rand() * 13 -
            77 * Math.exp(-knot / 2.15)
          : kind === "fabric"
            ? 140 + threads + rand() * 18
            : 144 + ripples * 25 + rand() * (kind === "stone" ? 72 : 31)
      const offset = (y * 128 + x) * 4
      pixels.data.set([value, value, value, 255], offset)
    }
  }
  ctx.putImageData(pixels, 0, 0)
  const texture = new T.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.anisotropy = 4
  return texture
}

export function makePine(
  parent: T.Object3D,
  m: ModelTools,
  position: Vec,
  height: number,
  snowy: boolean,
  seed: number
) {
  const tree = group(parent, position)
  const rand = random(seed)
  m.log(
    tree,
    0x5f3932,
    [0, height * 0.18, 0],
    [height * 0.043, height * 0.36, height * 0.043]
  )
  const colors = snowy
    ? [0x153d40, 0x1c4950, 0x255457, 0x30626a]
    : [0x123c30, 0x19503a, 0x246047, 0x387152]
  const whorls = snowy ? 6 : 9
  for (let i = 0; i < whorls; i++) {
    const ascent = i / (whorls - 1)
    const radius = height * (0.29 * (1 - ascent) ** 1.16 + 0.033)
    const elevation = height * (0.25 + 0.65 * ascent)
    const tier = Math.min(3, Math.floor(ascent * 4))
    const angleOffset = rand() * Math.PI
    const layer = m.foliage(
      tree,
      colors[tier],
      [0, elevation, 0],
      [radius * 0.72, height * 0.22, radius * 0.73]
    )
    layer.rotation.y = angleOffset
    const branches = (snowy ? 6 : 12) - Math.floor(ascent * 3)
    for (let branch = 0; branch < branches; branch++) {
      const angle =
        (branch / branches) * Math.PI * 2 + angleOffset + (rand() - 0.5) * 0.26
      const spread = radius * (0.54 + rand() * 0.22)
      const x = Math.cos(angle) * spread
      const z = Math.sin(angle) * spread
      const y = elevation - height * (0.035 + rand() * 0.05)
      const branchWidth = radius * (0.23 + rand() * 0.17)
      const sprig = m.foliage(
        tree,
        colors[(tier + (branch % 2)) % 4],
        [x, y, z],
        [branchWidth, height * 0.14, branchWidth * 0.7]
      )
      sprig.rotation.set(Math.sin(angle) * 0.49, angle, -Math.cos(angle) * 0.5)
      if (snowy && (branch + i) % 4 !== 0) {
        const snow = m.foliage(
          tree,
          branch % 2 ? 0xd0e0ec : 0xbed4e3,
          [x, y + height * 0.03, z],
          [branchWidth * 0.85, height * 0.092, branchWidth * 0.63]
        )
        snow.rotation.copy(sprig.rotation)
      }
      if (!snowy) {
        const tip = m.foliage(
          tree,
          colors[tier],
          [x * 1.25, y - height * 0.04, z * 1.25],
          [branchWidth * 0.54, height * 0.081, branchWidth * 0.47]
        )
        tip.rotation.copy(sprig.rotation)
      }
    }
  }
  return tree
}

export function star(
  parent: T.Object3D,
  m: ModelTools,
  color: Paint,
  position: Vec,
  radius: number
) {
  const shape = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const angle = Math.PI / 2 + (i * Math.PI) / 5
    const r = i % 2 ? radius * 0.46 : radius
    if (i === 0) shape.moveTo(Math.cos(angle) * r, Math.sin(angle) * r)
    else shape.lineTo(Math.cos(angle) * r, Math.sin(angle) * r)
  }
  shape.closePath()
  return m.mesh(
    parent,
    new T.ExtrudeGeometry(shape, {
      depth: radius * 0.26,
      bevelEnabled: true,
      bevelThickness: radius * 0.09,
      bevelSize: radius * 0.08,
      bevelSegments: 1,
    }),
    color,
    position
  )
}

const paper = [
  0xb92b46, 0x25685f, 0x445fa1, 0xd8a054, 0xb25473, 0x6c467a, 0xded2a4,
  0x994930,
]
const ribbons = [
  0xffd389, 0xf7e9cd, 0xfdba85, 0x355d4b, 0xf8d8b9, 0xe6c2ec, 0xbc3451,
  0xffc769,
]

export function makeGift(
  parent: T.Object3D,
  m: ModelTools,
  day: number,
  position: Vec,
  size = 1,
  paperGrain = surfaceDetail("paper")
) {
  const rand = random(day * 3637)
  const gift = group(parent, position)
  gift.userData.day = day
  gift.scale.setScalar(size)
  gift.rotation.y = (rand() - 0.5) * 0.65
  const palette = day % paper.length
  const width = 0.34 + rand() * 0.23 + (day % 4 === 0 ? 0.08 : 0)
  const height = 0.21 + rand() * 0.23 + (day % 5 === 0 ? 0.11 : 0)
  const depth = 0.3 + rand() * 0.16
  const ribbon = ribbons[palette]
  const material = new T.MeshStandardMaterial({
    color: paper[palette],
    emissive: 0xe92e49,
    emissiveIntensity: 0,
    roughness: 0.86,
    bumpMap: paperGrain,
    bumpScale: 0.012,
  })
  const body = group(gift)
  const closedBody = m.round(
    body,
    material,
    [0, height / 2, 0],
    [width, height, depth]
  )
  const interior = group(body)
  interior.visible = false
  const cardboard = new T.MeshStandardMaterial({
    color: 0xdec4a0,
    roughness: 0.97,
    bumpMap: paperGrain,
    bumpScale: 0.02,
  })
  m.box(interior, cardboard, [0, 0.012, 0], [width, 0.024, depth])
  const wall = 0.021
  for (const side of [-1, 1]) {
    m.box(
      interior,
      material,
      [side * (width - wall) * 0.5, height * 0.5, 0],
      [wall, height, depth]
    )
    m.box(
      interior,
      material,
      [0, height * 0.5, side * (depth - wall) * 0.5],
      [width - 2 * wall, height, wall]
    )
    m.box(
      interior,
      cardboard,
      [side * (width * 0.5 - wall), height * 0.96, 0],
      [0.009, 0.014, depth - wall]
    )
    m.box(
      interior,
      cardboard,
      [0, height * 0.96, side * (depth * 0.5 - wall)],
      [width - 2 * wall, 0.014, 0.009]
    )
  }
  m.box(
    body,
    ribbon,
    [0, height * 0.49, depth * 0.502],
    [width * 0.15, height * 0.94, 0.009]
  )
  m.box(
    body,
    ribbon,
    [width * 0.502, height * 0.49, 0],
    [0.009, height * 0.94, depth * 0.16]
  )
  if (day % 3 === 0) {
    for (const x of [-0.32, 0.29]) {
      for (const y of [0.26, 0.52, 0.78]) {
        m.ball(
          body,
          ribbon,
          [width * x, height * y, depth * 0.492],
          [0.014, 0.014, 0.008]
        )
      }
    }
  }
  const lid = group(gift, [0, height, 0])
  m.round(lid, material, [0, 0, 0], [width * 1.051, 0.068, depth * 1.053])
  m.box(lid, ribbon, [0, 0.034, 0], [width * 0.15, 0.009, depth * 1.053])
  m.box(lid, ribbon, [0, 0.038, 0], [width * 1.051, 0.009, depth * 0.16])
  for (const side of [-1, 1]) {
    const bow = m.mesh(
      lid,
      new T.TorusGeometry(0.072, 0.011, 5, 14),
      ribbon,
      [side * 0.07, 0.093, 0],
      [1.08, 0.53, 1]
    )
    bow.rotation.set(-0.46, 0, side * 0.4)
    const tail = m.box(
      lid,
      ribbon,
      [side * 0.067, 0.061, 0.055],
      [0.026, 0.012, 0.11]
    )
    tail.rotation.y = side * 0.59
  }
  m.ball(lid, ribbon, [0, 0.083, 0], [0.033, 0.024, 0.03])

  const label = document.createElement("canvas")
  label.width = 128
  label.height = 128
  const ctx = label.getContext("2d")
  if (ctx) {
    ctx.fillStyle = "#e9d1a9"
    ctx.beginPath()
    ctx.roundRect(9, 9, 110, 110, 21)
    ctx.fill()
    ctx.strokeStyle = "#ac7844"
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.fillStyle = "#9f774d"
    ctx.beginPath()
    ctx.arc(63, 20, 5, 0, Math.PI * 2)
    ctx.fill()
    ctx.font = "bold 72px Georgia"
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillStyle = "#492d36"
    ctx.fillText(String(day), 64, 68)
  }
  const tag = new T.CanvasTexture(label)
  tag.colorSpace = T.SRGBColorSpace
  const tagMaterial = new T.MeshStandardMaterial({
    map: tag,
    roughness: 0.95,
    transparent: true,
    depthWrite: false,
  })
  const tagPlane = new T.PlaneGeometry(0.154, 0.154)
  m.mesh(body, tagPlane, tagMaterial, [
    width * 0.21,
    height * 0.54,
    depth * 0.51,
  ])
  if (day % 2 === 0) {
    for (const side of [-1, 1]) {
      m.box(
        body,
        ribbon,
        [side * width * 0.502, height * 0.59, 0],
        [0.008, height * 0.12, depth]
      )
    }
  }
  m.mesh(lid, tagPlane, tagMaterial, [
    width * 0.22,
    0.057,
    depth * 0.24,
  ]).rotation.x = -Math.PI / 2
  return {
    gift,
    body,
    lid,
    height,
    material,
    size,
    setOpen(amount: number) {
      closedBody.visible = amount < 0.07
      interior.visible = !closedBody.visible
      lid.position.set(
        0,
        height + amount * (depth * 0.34),
        -amount * depth * 0.37
      )
      lid.rotation.set(-amount * 1.16, 0, amount * 0.13)
    },
  }
}

export function disposeScene(root: T.Object3D) {
  const geometries = new Set<T.BufferGeometry>()
  const materials = new Set<T.Material>()
  const textures = new Set<T.Texture>()
  root.traverse((object) => {
    const rendered = object as T.Mesh | T.Points | T.Sprite
    if (object instanceof T.InstancedMesh) object.dispose()
    if ("geometry" in rendered) geometries.add(rendered.geometry)
    if ("material" in rendered) {
      for (const material of [rendered.material].flat()) {
        materials.add(material)
        const map = (material as T.MeshBasicMaterial).map
        if (map) textures.add(map)
        const bump = (material as T.MeshStandardMaterial).bumpMap
        if (bump) textures.add(bump)
      }
    }
  })
  geometries.forEach((geometry) => geometry.dispose())
  materials.forEach((material) => material.dispose())
  textures.forEach((texture) => texture.dispose())
}

export function instanceStaticMeshes(
  root: T.Group,
  excluded: T.Object3D[] = []
) {
  const batches = new Map<
    string,
    T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[]
  >()
  const local = new T.Matrix4()
  root.updateWorldMatrix(true, true)
  const inverse = root.matrixWorld.clone().invert()

  function visit(object: T.Object3D) {
    if (excluded.includes(object)) return
    if (
      object instanceof T.Mesh &&
      !(object instanceof T.InstancedMesh) &&
      object.material instanceof T.MeshStandardMaterial
    ) {
      const key = `${object.geometry.id}:${object.material.uuid}:${Number(object.receiveShadow)}:${Number(object.castShadow)}`
      const existing = batches.get(key)
      if (existing) existing.push(object)
      else batches.set(key, [object])
    }
    object.children.forEach(visit)
  }

  visit(root)
  for (const meshes of batches.values()) {
    if (meshes.length < 4) continue
    const [first] = meshes
    const instances = new T.InstancedMesh(
      first.geometry,
      first.material,
      meshes.length
    )
    instances.receiveShadow = first.receiveShadow
    instances.castShadow = first.castShadow
    for (const [index, mesh] of meshes.entries()) {
      instances.setMatrixAt(
        index,
        local.multiplyMatrices(inverse, mesh.matrixWorld)
      )
      mesh.removeFromParent()
    }
    instances.computeBoundingSphere()
    root.add(instances)
  }
}
