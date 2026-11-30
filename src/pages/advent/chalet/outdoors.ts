import * as T from "three"
import {
  glow,
  group,
  instanceStaticMeshes,
  makePine,
  random,
  surfaceDetail,
} from "./models"
import type { ModelTools, Vec } from "./models"

export const TRAIL: Vec[] = [
  [4.4, 0, 20],
  [3.6, 0, 15],
  [2.7, 0, 10],
  [0.8, 0, 5.6],
  [-0.1, 0, 2.6],
  [0, 0, 0.4],
]
const CHIMNEY: Vec = [-2.65, 6.82, -4.2]

export function softTexture() {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext("2d")
  if (ctx) {
    const gradient = ctx.createRadialGradient(32, 32, 1, 32, 32, 31)
    gradient.addColorStop(0, "#fff")
    gradient.addColorStop(0.28, "rgba(255,255,255,.72)")
    gradient.addColorStop(1, "rgba(255,255,255,0)")
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 64, 64)
  }
  return new T.CanvasTexture(canvas)
}

export function buildOutdoors(scene: T.Scene, m: ModelTools) {
  const outdoors = group(scene)
  const rand = random(90820)
  const flakeTexture = softTexture()
  const snowDetail = surfaceDetail("snow")
  snowDetail.repeat.set(38, 38)
  const snowGround = new T.MeshStandardMaterial({
    color: 0xaabfd1,
    bumpMap: snowDetail,
    bumpScale: 0.045,
    roughness: 0.92,
  })
  m.box(outdoors, snowGround, [0, -0.21, 0], [140, 0.4, 140])
  const treeShadow = new T.MeshBasicMaterial({
    map: flakeTexture,
    color: 0x3b526c,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  })
  const shadowPlane = new T.PlaneGeometry(1, 1)

  const sky = m.mesh(
    outdoors,
    new T.SphereGeometry(87, 24, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        zenith: { value: new T.Color(0x07172c) },
        horizon: { value: new T.Color(0x6e91a6) },
      },
      vertexShader: `
      varying vec3 vSky;
      void main() {
        vSky = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
      fragmentShader: `
      uniform vec3 zenith;
      uniform vec3 horizon;
      varying vec3 vSky;
      void main() {
        float height = smoothstep(-0.09, 0.53, normalize(vSky).y);
        gl_FragColor = vec4(mix(horizon, zenith, height), 1.0);
        #include <colorspace_fragment>
      }
    `,
    }),
    [0, 0, 0]
  )
  sky.renderOrder = -10

  const moon = new T.MeshBasicMaterial({ color: 0xf8e6be, fog: false })
  m.ball(outdoors, moon, [-18.5, 16.6, -42], [1.43, 1.43, 1.43])
  const moonHalo = new T.Sprite(
    new T.SpriteMaterial({
      map: flakeTexture,
      color: 0xcde6ff,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      fog: false,
    })
  )
  moonHalo.position.set(-18.5, 16.6, -43.4)
  moonHalo.scale.set(9.2, 9.2, 1)
  outdoors.add(moonHalo)
  const stars = new Float32Array(165 * 3)
  for (let i = 0; i < stars.length; i += 3) {
    stars[i] = (rand() - 0.5) * 118
    stars[i + 1] = 4 + rand() * 38
    stars[i + 2] = -49 - rand() * 10
  }
  const skyPoints = new T.BufferGeometry()
  skyPoints.setAttribute("position", new T.BufferAttribute(stars, 3))
  outdoors.add(
    new T.Points(
      skyPoints,
      new T.PointsMaterial({
        color: 0xe4e7da,
        size: 0.23,
        map: flakeTexture,
        fog: false,
        transparent: true,
        opacity: 0.66,
        depthWrite: false,
      })
    )
  )

  for (const side of [-1, 1]) {
    for (let i = 0; i < 25; i++) {
      const z = -20 + rand() * 36
      const x = side * (6.3 + rand() * 17)
      const height = 2.4 + rand() * 5.1
      makePine(outdoors, m, [x, 0, z], height, true, i * 219 + side)
      if (z > -1 && Math.abs(x) < 14) {
        const shade = m.mesh(
          outdoors,
          shadowPlane,
          treeShadow,
          [x + 0.32, 0.003, z - 0.28],
          [height * 0.87, height * 0.67, 1]
        )
        shade.rotation.set(-Math.PI / 2, 0, -0.35)
      }
    }
    for (let i = 0; i < 12; i++) {
      makePine(
        outdoors,
        m,
        [side * (1.4 + i * 2.6), -0.06, -12 - rand() * 15],
        3.4 + rand() * 5.5,
        true,
        i * 17 + side
      )
    }
  }
  makePine(outdoors, m, [-6.4, 0, 7.6], 5.1, true, 26)
  makePine(outdoors, m, [7.2, 0, 6.3], 5.6, true, 94)
  makePine(outdoors, m, [-4.6, 0, 6.1], 2.35, true, 83)

  const trailCurve = new T.CatmullRomCurve3(
    TRAIL.map((point) => new T.Vector3(...point))
  )
  const positions: number[] = []
  const indices: number[] = []
  for (let i = 0; i <= 56; i++) {
    const t = i / 56
    const p = trailCurve.getPoint(t)
    const tangent = trailCurve.getTangent(t)
    const width = 0.97 + 0.15 * Math.sin(t * 25) + 0.09 * rand()
    for (const side of [-1, 1]) {
      positions.push(
        p.x - tangent.z * width * side,
        0.012,
        p.z + tangent.x * width * side
      )
    }
    if (i < 56)
      indices.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3)
  }
  const trail = new T.BufferGeometry()
  trail.setAttribute("position", new T.Float32BufferAttribute(positions, 3))
  trail.setIndex(indices)
  trail.computeVertexNormals()
  const path = m.mesh(
    outdoors,
    trail,
    new T.MeshStandardMaterial({
      color: 0x748d9c,
      side: T.DoubleSide,
      roughness: 1,
    }),
    [0, 0, 0]
  )
  path.receiveShadow = true

  for (let i = 0; i < 29; i++) {
    const p = trailCurve.getPoint(i / 29)
    const tangent = trailCurve.getTangent(i / 29)
    const side = i % 2 ? -1 : 1
    const footprint = m.ball(
      outdoors,
      0x607b8d,
      [p.x - tangent.z * side * 0.27, 0.015, p.z + tangent.x * side * 0.27],
      [0.083, 0.008, 0.16]
    )
    footprint.rotation.y = Math.atan2(tangent.x, tangent.z) + side * 0.14
    const distance = 1.1 + rand() * 0.2
    m.ball(
      outdoors,
      0xb8cbd7,
      [
        p.x + tangent.z * side * distance,
        0.007,
        p.z - tangent.x * side * distance,
      ],
      [0.33, 0.04 + rand() * 0.055, 0.29]
    )
  }
  for (let i = 0; i < 29; i++) {
    const side = rand() > 0.5 ? 1 : -1
    m.ball(
      outdoors,
      0xb3cad8,
      [side * (3.8 + rand() * 15), -0.035, 1 + rand() * 17],
      [0.35 + rand() * 0.87, 0.09 + rand() * 0.14, 0.32 + rand() * 0.53]
    )
  }

  const golden = glow(0xffbd6d, 1.45)
  for (const step of [0.25, 0.5, 0.76, 0.92]) {
    const p = trailCurve.getPoint(step)
    for (const side of [-1, 1]) {
      const post = group(outdoors, [p.x + side * 1.42, 0, p.z])
      m.box(post, 0x493435, [0, 0.29, 0], [0.11, 0.58, 0.11])
      m.box(post, 0x77464a, [0, 0.57, 0], [0.26, 0.07, 0.26])
      m.round(post, golden, [0, 0.69, 0], [0.16, 0.19, 0.16])
      m.cone(post, 0x3e343e, [0, 0.83, 0], [0.21, 0.15, 0.21]).rotation.y =
        Math.PI / 4
      const lanternGlow = new T.Sprite(
        new T.SpriteMaterial({
          map: flakeTexture,
          color: 0xffb668,
          opacity: 0.45,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
        })
      )
      lanternGlow.position.y = 0.7
      lanternGlow.scale.set(1.05, 1.05, 1)
      post.add(lanternGlow)
    }
  }

  const snowData = Array.from({ length: 370 }, () => ({
    x: (rand() - 0.5) * 28,
    y: rand() * 10,
    z: 0.4 + rand() * 24,
    speed: 0.25 + rand() * 0.52,
    drift: rand() * 7,
  }))
  const flakePositions = new Float32Array(snowData.length * 3)
  const snowGeometry = new T.BufferGeometry()
  const snowAttribute = new T.BufferAttribute(flakePositions, 3)
  snowGeometry.setAttribute("position", snowAttribute)
  const snow = new T.Points(
    snowGeometry,
    new T.PointsMaterial({
      color: 0xf3f9ff,
      map: flakeTexture,
      size: 0.12,
      opacity: 0.82,
      transparent: true,
      depthWrite: false,
    })
  )
  snow.frustumCulled = false
  outdoors.add(snow)

  const smoke = Array.from({ length: 12 }, () => {
    const puff = new T.Sprite(
      new T.SpriteMaterial({
        map: flakeTexture,
        color: 0xbbc9d4,
        opacity: 0,
        depthWrite: false,
        transparent: true,
      })
    )
    outdoors.add(puff)
    return puff
  })

  instanceStaticMeshes(outdoors)
  return {
    outdoors,
    animate(time: number) {
      snowData.forEach((flake, i) => {
        flakePositions[i * 3] =
          flake.x + Math.sin(time * 0.8 + flake.drift) * 0.35
        flakePositions[i * 3 + 1] =
          (flake.y + 10 - ((time * flake.speed) % 10)) % 10
        flakePositions[i * 3 + 2] = flake.z
      })
      snowAttribute.needsUpdate = true
      smoke.forEach((puff, i) => {
        const age = (time / 8.5 + i / smoke.length) % 1
        puff.position.set(
          CHIMNEY[0] + 2.5 * age * age + Math.sin(age * 9) * 0.2,
          CHIMNEY[1] + 3.2 * age,
          CHIMNEY[2] - 0.92 * age
        )
        const size = 0.31 + 2.1 * age
        puff.scale.set(size * 1.25, size, 1)
        puff.material.opacity = Math.sin(age * Math.PI) * 0.29
      })
    },
  }
}

export function buildCabin(scene: T.Scene, m: ModelTools) {
  const cabin = group(scene)
  const front = group(cabin)
  const wood = 0x442f30
  const trim = 0x754734
  const windowLight = glow(0xffb366, 1.35)
  const paneLight = glow(0xffd08a, 2.1)
  const woodGrain = surfaceDetail("wood")
  const logColors = [0x825246, 0x73483d, 0x91604c, 0x795045, 0x8a5947].map(
    (color) =>
      new T.MeshStandardMaterial({
        color,
        map: woodGrain,
        bumpMap: woodGrain,
        bumpScale: 0.034,
        roughness: 0.84,
      })
  )
  const roofSnow = new T.MeshStandardMaterial({
    color: 0xd6e4ec,
    bumpMap: surfaceDetail("snow"),
    bumpScale: 0.064,
    roughness: 0.9,
  })

  for (let row = 0; row < 12; row++) {
    const y = 0.2 + row * 0.283
    const color = logColors[row % logColors.length]
    for (const sign of [-1, 1]) {
      const width = row < 10 ? 4.24 : 5.12
      const x = sign * (5.03 - width / 2)
      m.log(front, color, [x, y, 0], [0.15, width + 0.29, 0.15]).rotation.z =
        Math.PI / 2
      m.log(
        cabin,
        logColors[(row + 2) % logColors.length],
        [sign * 5.06, y, -4.1],
        [0.15, 8.66, 0.15]
      ).rotation.x = Math.PI / 2
    }
    m.log(cabin, color, [0, y, -8.2], [0.15, 10.46, 0.15]).rotation.z =
      Math.PI / 2
  }

  for (let i = -13; i <= 13; i++) {
    const x = i * 0.39
    const height = (5.28 - Math.abs(x)) * 0.51
    m.box(
      front,
      logColors[Math.abs(i + 2) % logColors.length],
      [x, 3.36 + height / 2, -0.01],
      [0.4, height, 0.28]
    )
  }
  for (const side of [-1, 1]) {
    const roof = group(cabin, [side * 2.76, 4.52, -4.02])
    roof.rotation.z = -side * 0.473
    m.box(roof, 0x412f36, [0, 0, 0], [6.21, 0.29, 9.28])
    m.round(roof, roofSnow, [0, 0.22, 0], [6.2, 0.27, 9.24])
    for (let i = 0; i < 12; i++) {
      const z = -4.42 + i * 0.78
      const tail = m.ball(
        roof,
        roofSnow,
        [side * 2.88, 0.21, z],
        [0.34 + (i % 3) * 0.12, 0.14, 0.57]
      )
      tail.rotation.y = Math.sin(i * 7) * 0.2
    }
    for (let i = 0; i < 13; i++) {
      const z = -4.55 + i * 0.73
      m.box(roof, 0xbbd1dd, [0.05, 0.358, z], [6.04, 0.027, 0.035])
    }
    m.box(roof, 0x70504b, [0, -0.1, 4.68], [6.22, 0.25, 0.21])
    for (let i = 0; i < 13; i++) {
      const height = 0.1 + (0.25 * ((i * 19) % 11)) / 11
      m.cone(
        roof,
        0xbed9e5,
        [side * (0.65 + i * 0.18), -0.02 - height / 2, 4.77],
        [0.047, height, 0.044]
      ).rotation.z = Math.PI
    }
  }
  const rand = random(4319)
  for (let row = 0; row < 11; row++) {
    for (let col = 0; col < 3; col++) {
      m.round(
        cabin,
        [0x5a4b4b, 0x795b50, 0x675450][(row + col) % 3],
        [CHIMNEY[0] + (col - 1) * 0.31, 4.36 + row * 0.217, CHIMNEY[2]],
        [0.306, 0.207, 0.88]
      )
    }
  }
  m.box(cabin, 0x604442, [CHIMNEY[0], 6.66, CHIMNEY[2]], [1.08, 0.18, 1.06])
  m.round(cabin, 0xc9dce8, [CHIMNEY[0], 6.77, CHIMNEY[2]], [1.1, 0.1, 1.08])
  m.box(cabin, 0x251d24, CHIMNEY, [0.61, 0.018, 0.61])

  const windows = group(front, [0, 0, 0.19])
  for (const x of [-2.95, 2.95]) {
    const window = group(windows, [x, 1.81, 0])
    m.round(window, wood, [0, 0, 0], [1.65, 1.67, 0.19])
    m.box(window, windowLight, [0, 0, 0.112], [1.33, 1.38, 0.05])
    m.box(window, paneLight, [-0.26, 0, 0.143], [0.49, 1.33, 0.01])
    for (const y of [-0.73, 0, 0.73])
      m.box(window, trim, [0, y, 0.185], [1.61, 0.088, 0.11])
    for (const bar of [-0.72, 0, 0.72])
      m.box(window, trim, [bar, 0, 0.185], [0.087, 1.51, 0.11])
    m.round(window, 0xb9cedc, [0, -0.78, 0.22], [1.74, 0.14, 0.35])
    for (const side of [-1, 1]) {
      const shutter = group(window, [side * 1.03, 0, -0.01])
      shutter.rotation.y = -side * 0.21
      m.box(shutter, 0x254745, [0, 0, 0], [0.43, 1.43, 0.09])
      for (let louver = 0; louver < 8; louver++) {
        m.box(
          shutter,
          0x365b50,
          [0, -0.6 + louver * 0.17, 0.068],
          [0.34, 0.06, 0.05]
        ).rotation.x = 0.24
      }
    }
  }

  m.box(front, 0x785244, [0, 0.04, 0.55], [2.43, 0.15, 1.55])
  m.box(front, 0x927467, [0, 0.005, 1.26], [2.65, 0.13, 0.43])
  m.box(front, wood, [0, 2.74, 0.07], [2.06, 0.22, 0.52])
  for (const side of [-1, 1])
    m.box(front, trim, [side * 0.93, 1.43, 0.08], [0.23, 2.67, 0.48])

  const door = group(front, [-0.83, 0.13, 0.16])
  const doorPanel = m.box(door, 0x764230, [0.82, 1.23, 0], [1.64, 2.45, 0.18])
  for (let i = 0; i < 7; i++) {
    m.box(
      door,
      logColors[i % 5],
      [0.12 + i * 0.233, 1.23, 0.1],
      [0.221, 2.42, 0.047]
    )
  }
  for (const y of [0.29, 1.94])
    m.box(door, wood, [0.82, y, 0.13], [1.62, 0.15, 0.07])
  m.ball(door, 0xcd9c50, [1.37, 1.04, 0.18], [0.072, 0.072, 0.063])
  const wreath = group(door, [0.82, 1.59, 0.16])
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2
    const position: Vec = [
      Math.cos(a) * 0.28,
      Math.sin(a) * 0.28,
      rand() * 0.04,
    ]
    m.ball(
      wreath,
      i % 2 ? 0x274d3d : 0x416b4a,
      position,
      [0.098, 0.108, 0.05]
    ).rotation.z = a
    if (i % 3 === 0)
      m.ball(
        wreath,
        0xaf2c43,
        [position[0], position[1], 0.061],
        [0.031, 0.032, 0.031]
      )
  }
  for (const side of [-1, 1]) {
    const loop = m.ball(
      wreath,
      0xbe2b37,
      [side * 0.084, -0.25, 0.073],
      [0.101, 0.048, 0.037]
    )
    loop.rotation.z = side * Math.PI * 0.19
  }

  const fairyLights = [
    glow(0xffd595, 2.3),
    glow(0xf15255, 1.6),
    glow(0x89d6ac, 1.6),
  ]
  for (let i = 0; i < 25; i++) {
    const x = -5.35 + i * 0.446
    const y = 3.33 + (5.4 - Math.abs(x)) * 0.505
    m.ball(front, fairyLights[i % 3], [x, y, 0.5], [0.058, 0.076, 0.054])
  }

  const porchLight = new T.PointLight(0xffa957, 17, 9, 2)
  porchLight.position.set(0, 2.48, 1.24)
  cabin.add(porchLight)
  const spill = new T.PointLight(0xff924a, 0, 9, 2)
  spill.position.set(0, 1.36, 0.3)
  cabin.add(spill)
  instanceStaticMeshes(front, [door])
  instanceStaticMeshes(cabin, [front])
  return { front, door, doorPanel, spill }
}
