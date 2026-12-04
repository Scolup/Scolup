import * as T from "three"
import { CHALET_GIFTS } from "@/features/advent/calendar"
import {
  glow,
  group,
  instanceStaticMeshes,
  makeGift,
  makePine,
  random,
  star,
  surfaceDetail,
} from "./models"
import type { ModelTools, Vec } from "./models"
import { softTexture } from "./outdoors"

const TREE_SPOT: Vec = [-3.02, 0, -6.92]
const JOSE_SPOT: Vec = [2.46, 0, -5.94]

const GROUND = 0.108
const GIFT_SPOTS = [
  { x: -1.02, z: 0.62, angle: 0.26, scale: 0.9 },
  { x: 0.04, z: 1.94, angle: -0.22, scale: 0.84 },
  { x: 0.97, z: 0.52, angle: 0.21, scale: 1.01 },
  { x: -0.61, z: 1.48, angle: -0.16, scale: 0.82 },
  { x: 0.57, z: 1.43, angle: 0.31, scale: 1.12 },
]

function buildJose(room: T.Group, m: ModelTools) {
  const rocking = group(room, JOSE_SPOT)
  rocking.rotation.y = -0.08
  const oak = 0x7a4431
  const end = 0xa16542

  for (const side of [-1, 1]) {
    const x = side * 0.59
    m.tube(
      rocking,
      oak,
      [
        [x, 0.23, -0.84],
        [x, 0.105, -0.55],
        [x, 0.077, 0],
        [x, 0.12, 0.58],
        [x, 0.26, 0.82],
      ],
      0.073
    )
    m.box(rocking, oak, [x, 0.41, 0.4], [0.13, 0.66, 0.14]).rotation.x = -0.13
    m.box(rocking, oak, [x, 0.47, -0.42], [0.13, 0.73, 0.14]).rotation.x = 0.12
    m.box(rocking, oak, [x, 1.01, -0.49], [0.13, 1.46, 0.13]).rotation.x = -0.19
    m.log(rocking, end, [x, 0.94, 0.41], [0.077, 0.55, 0.077])
    m.round(rocking, end, [x, 1.19, 0.02], [0.19, 0.11, 1.13])
  }
  for (let i = 0; i < 6; i++) {
    m.box(
      rocking,
      i % 2 ? end : oak,
      [-0.48 + i * 0.192, 1.2, -0.53],
      [0.113, 1.04, 0.085]
    ).rotation.x = -0.18
  }
  m.round(rocking, end, [0, 0.71, -0.02], [1.28, 0.15, 1.02])
  m.round(rocking, 0x31594e, [0, 0.83, 0.01], [1.05, 0.18, 0.88])
  m.round(rocking, 0xa96241, [0, 1.67, -0.59], [1.36, 0.16, 0.14])
  const figure = group(rocking, [0, 1.74, 0.04])
  const wornGlasses = group(figure, [0, -0.25, 0.07])
  const heldPaper = group(figure, [0, -0.6, 0.22])
  const restingLeft = group(figure, [-0.69, -0.54, 0.03])
  const restingRight = group(figure, [0.69, -0.54, 0.03])

  const sideTable = group(room, [3.59, 0, -5.89])
  m.log(sideTable, 0x935538, [0, 0.77, 0], [0.43, 0.095, 0.43])
  m.log(sideTable, oak, [0, 0.37, 0], [0.085, 0.74, 0.085])
  m.log(sideTable, end, [0, 0.058, 0], [0.33, 0.088, 0.33])
  m.round(sideTable, 0x417269, [0.12, 0.89, -0.06], [0.19, 0.23, 0.19])
  m.log(sideTable, 0x522e25, [0.12, 1.005, -0.06], [0.082, 0.009, 0.082])
  m.mesh(
    sideTable,
    new T.TorusGeometry(0.068, 0.022, 8, 12),
    0x417269,
    [0.236, 0.9, -0.06]
  )

  const tableGlasses = group(sideTable, [-0.16, 0.84, -0.02])
  const tablePaper = group(sideTable, [-0.06, 0.825, 0.15])
  const glasses = new T.Vector3()
  const paper = new T.Vector3()
  const leftHand = new T.Vector3()
  const rightHand = new T.Vector3()
  const rest = new T.Vector3()
  const grip = new T.Vector3()
  let greetingProgress = 0

  return {
    rocking,
    figure,
    glasses,
    paper,
    leftHand,
    rightHand,
    removeGlasses: 0,
    lowerPaper: 0,
    paperFold: 0,
    resetReading() {
      greetingProgress = 0
    },
    animate(time: number, dt: number, greeting: boolean, reduced: boolean) {
      greetingProgress = reduced
        ? Number(greeting)
        : T.MathUtils.clamp(
            greetingProgress + dt * (greeting ? 0.39 : -1),
            0,
            1
          )
      const progress = greetingProgress
      this.paperFold = T.MathUtils.smoothstep(progress, 0.05, 0.26)
      this.lowerPaper = T.MathUtils.smoothstep(progress, 0.27, 0.52)
      this.removeGlasses = T.MathUtils.smoothstep(progress, 0.68, 0.91)
      rocking.rotation.x = reduced ? 0 : Math.sin(time * 2.24) * 0.058

      // World coordinates keep the resting props attached to the table.
      wornGlasses
        .getWorldPosition(glasses)
        .lerp(tableGlasses.getWorldPosition(rest), this.removeGlasses)
      glasses.y += Math.sin(this.removeGlasses * Math.PI) * 0.08
      heldPaper
        .getWorldPosition(paper)
        .lerp(tablePaper.getWorldPosition(rest), this.lowerPaper)
      paper.y += Math.sin(this.lowerPaper * Math.PI) * 0.1

      // Both hands are on the newspaper. One follows the folding edge and
      // the other carries the folded paper, then reaches for the glasses.
      const rightGrip = T.MathUtils.lerp(0.43, 0.18, this.lowerPaper)
      const leftEdge = Math.PI * this.paperFold * 0.96
      const leftPaperGrip = 1 - T.MathUtils.smoothstep(progress, 0.25, 0.43)
      const rightPaperGrip = 1 - T.MathUtils.smoothstep(progress, 0.52, 0.6)
      restingLeft
        .getWorldPosition(leftHand)
        .lerp(
          grip.set(
            paper.x - 0.43 * Math.cos(leftEdge),
            paper.y,
            paper.z + 0.03 + 0.25 * Math.sin(leftEdge)
          ),
          leftPaperGrip
        )
      restingRight
        .getWorldPosition(rightHand)
        .lerp(
          grip.set(paper.x + rightGrip, paper.y, paper.z + 0.03),
          rightPaperGrip
        )
      const glassesGrip =
        T.MathUtils.smoothstep(progress, 0.57, 0.68) *
        (1 - T.MathUtils.smoothstep(progress, 0.91, 1))
      rightHand.lerp(
        grip.set(
          glasses.x + T.MathUtils.lerp(0.36, 0.15, this.removeGlasses),
          glasses.y,
          glasses.z + 0.025
        ),
        glassesGrip
      )
    },
  }
}

function buildFireplace(room: T.Group, m: ModelTools) {
  const fireplace = group(room, [0.1, 0, -7.92])
  const stoneTexture = surfaceDetail("stone")
  const warmStone = [0x705957, 0x827069, 0x64514f, 0x9b8270, 0x77615b].map(
    (color) =>
      new T.MeshStandardMaterial({
        color,
        bumpMap: stoneTexture,
        bumpScale: 0.047,
        roughness: 0.94,
      })
  )
  for (let row = 0; row < 13; row++) {
    for (let col = -3; col <= 3; col++) {
      if (row < 5 && Math.abs(col) < 2) continue
      const width = row > 7 ? 0.255 : 0.32
      const stagger = row >= 5 ? (row % 2 ? 0.094 : -0.014) : 0
      m.round(
        fireplace,
        warmStone[(row * 7 + col + 3) % warmStone.length],
        [
          col * width + stagger,
          0.205 + row * 0.232,
          0.15 + Math.sin(row * 13 + col * 17) * 0.018,
        ],
        [width - 0.011, 0.223, 0.62]
      )
    }
  }
  m.round(fireplace, 0x251c1a, [0, 0.71, -0.17], [1.14, 1.21, 0.075])
  for (let index = 0; index < 9; index++) {
    const angle = ((index + 0.5) * Math.PI) / 9
    const brick = m.round(
      fireplace,
      warmStone[index % warmStone.length],
      [Math.cos(angle) * 0.65, 0.72 + Math.sin(angle) * 0.5, 0.418],
      [0.204, 0.176, 0.22]
    )
    brick.rotation.z = angle - Math.PI / 2
  }
  m.round(fireplace, 0x918075, [0, 0.08, 0.41], [2.48, 0.16, 1.16])
  m.round(fireplace, 0x784c33, [0, 1.57, 0.35], [2.53, 0.17, 0.83])
  m.round(fireplace, 0x9d6f4b, [0, 1.68, 0.37], [2.57, 0.095, 0.88])
  for (const angle of [0.08, -0.21, 0.27]) {
    m.log(
      fireplace,
      0x442823,
      [angle, 0.24, 0.39 + angle * 0.6],
      [0.079, 0.86, 0.085]
    ).rotation.set(angle, 0, 1.44)
  }
  const flameTexture = softTexture()
  const flames = Array.from({ length: 9 }, (_, i) => {
    const inner = i > 4
    const flame = new T.Sprite(
      new T.SpriteMaterial({
        map: flameTexture,
        color: inner ? 0xffcb65 : 0xf86424,
        opacity: inner ? 0.89 : 0.67,
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      })
    )
    flame.position.set(((i % 5) - 2) * 0.155, 0.41, 0.44 + (i % 3) * 0.042)
    fireplace.add(flame)
    return flame
  })
  const embers = Array.from({ length: 15 }, (_, index) =>
    m.ball(
      fireplace,
      glow(0xff9d53, 1.1),
      [0, 0.38 + index * 0.004, 0.59],
      [0.012, 0.013, 0.012]
    )
  )
  const hearth = new T.PointLight(0xff9a53, 14, 8, 2)
  hearth.position.set(0, 0.75, 0.96)
  fireplace.add(hearth)
  const orangeHalo = new T.Sprite(
    new T.SpriteMaterial({
      map: flameTexture,
      color: 0xff6f20,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
  )
  orangeHalo.position.set(0, 0.57, 0.66)
  orangeHalo.scale.set(2.04, 1.6, 1)
  fireplace.add(orangeHalo)

  const trim = glow(0xffb65e, 0.87)
  for (let i = 0; i < 23; i++) {
    const x = -1.15 + i * 0.103
    const y = 1.63 - (1 - (x / 1.2) ** 2) * 0.25
    m.ball(
      fireplace,
      i % 2 ? 0x255343 : 0x3d654d,
      [x, y, 0.79],
      [0.123, 0.079, 0.083]
    )
    if (i % 3 === 1)
      m.ball(fireplace, trim, [x, y - 0.021, 0.861], [0.038, 0.037, 0.038])
  }
  for (const x of [-0.82, 0.82]) {
    const stocking = group(fireplace, [x, 1.38, 0.77])
    stocking.rotation.z = x * 0.18
    m.round(stocking, 0xa92440, [0, -0.15, 0], [0.19, 0.39, 0.15])
    m.round(stocking, 0xa92440, [0.086, -0.319, 0.025], [0.32, 0.18, 0.16])
    m.round(stocking, 0xffedcb, [0, -0.021, 0], [0.23, 0.09, 0.174])
  }

  for (const x of [-0.91, -0.68, 0.85]) {
    const height = x === -0.68 ? 0.2 : 0.27
    m.log(
      fireplace,
      0xf0d7ac,
      [x, 1.74 + height / 2, 0.46],
      [0.056, height, 0.056]
    )
    m.ball(fireplace, trim, [x, 1.79 + height, 0.46], [0.025, 0.05, 0.025])
  }
  star(fireplace, m, glow(0xeec481, 0.45), [0, 2.38, 0.49], 0.24)
  instanceStaticMeshes(fireplace)

  return (time: number) => {
    flames.forEach((flame, index) => {
      const flicker =
        (Math.sin(time * (4.5 + index * 0.41) + index * 0.86) + 1) / 2
      flame.material.rotation = Math.sin(time * 2.7 + index) * 0.31
      flame.position.y = 0.38 + flicker * 0.2 + (index % 3) * 0.044
      flame.scale.set(0.36 - flicker * 0.09, 0.51 + flicker * 0.44, 1)
    })
    embers.forEach((ember, index) => {
      const age = (time * (0.58 + index * 0.022) + index * 0.176) % 1
      ember.position.set(
        Math.sin(time * 2 + index) * (0.16 + 0.28 * age),
        0.29 + age * 1.05,
        0.57
      )
      ember.scale.setScalar(Math.sin(Math.PI * age) * 0.019)
    })
    hearth.intensity =
      13 + Math.sin(time * 5.5) * 1.0 + Math.sin(time * 9.7) * 0.6
    orangeHalo.material.opacity = 0.15 + Math.sin(time * 4.8) * 0.025
  }
}

export function buildInterior(scene: T.Scene, m: ModelTools) {
  const room = group(scene)
  const rand = random(39610)
  const woodGrain = surfaceDetail("wood")
  const planks = [0x71503c, 0x826040, 0x865d47, 0x6d5141, 0x78543e].map(
    (color) =>
      new T.MeshStandardMaterial({
        color,
        map: woodGrain,
        bumpMap: woodGrain,
        bumpScale: 0.04,
        roughness: 0.81,
      })
  )
  for (let i = 0; i < 24; i++) {
    const x = -4.9 + i * 0.426
    const seam = 1.62 + (i % 4) * 0.47
    const boundaries = [0.04, -seam, -seam - 2.66, -8.15]
    for (let j = 0; j < boundaries.length - 1; j++) {
      const z = (boundaries[j] + boundaries[j + 1]) / 2
      const length = boundaries[j] - boundaries[j + 1] - 0.014
      const color = planks[Math.floor(rand() * planks.length)]
      const board = m.box(room, color, [x, 0.034, z], [0.418, 0.092, length])
      board.receiveShadow = true
      if ((i + j) % 3 === 0) {
        m.ball(
          room,
          0x554436,
          [x - 0.12, 0.081, boundaries[j] - 0.072],
          [0.012, 0.003, 0.012]
        )
        m.ball(
          room,
          0x554436,
          [x + 0.12, 0.081, boundaries[j] - 0.072],
          [0.012, 0.003, 0.012]
        )
      }
    }
  }
  for (const side of [-1, 1]) {
    m.box(room, 0x55342c, [side * 4.95, 0.19, -4.1], [0.17, 0.25, 8.19])
    for (const z of [-7.76, -4.86, -1.95]) {
      m.box(room, 0x654434, [side * 4.89, 1.68, z], [0.27, 3.25, 0.28])
      m.box(room, 0x614130, [0, 3.24, z], [10.08, 0.24, 0.28])
    }
  }
  m.box(room, 0x4e352c, [0, 0.2, -8.02], [10.03, 0.26, 0.17])
  m.box(room, 0x72503e, [0, 3.42, -4.11], [10.18, 0.22, 8.25])
  const weave = surfaceDetail("fabric")
  weave.repeat.set(7, 6)
  const rugWool = new T.MeshStandardMaterial({
    color: 0x774838,
    bumpMap: weave,
    bumpScale: 0.024,
    roughness: 1,
  })
  const rug = m.log(room, 0xa35842, [1.15, 0.095, -4.62], [2.66, 0.035, 1.75])
  rug.rotation.y = 0.41
  m.log(room, 0xcea375, [1.15, 0.118, -4.62], [2.34, 0.018, 1.53]).rotation.y =
    0.41
  const rugCenter = m.log(
    room,
    rugWool,
    [1.15, 0.133, -4.62],
    [2.2, 0.018, 1.4]
  )
  rugCenter.rotation.y = 0.41
  rugCenter.receiveShadow = true
  for (let i = 0; i < 22; i++) {
    const angle = (i * Math.PI * 2) / 22
    const tassel = m.box(
      room,
      0xbe895f,
      [1.15 + Math.cos(angle) * 2.48, 0.12, -4.62 + Math.sin(angle) * 1.64],
      [0.085, 0.025, 0.16]
    )
    tassel.rotation.y = Math.PI * 0.5 - angle
  }

  const tree = makePine(room, m, TREE_SPOT, 3.05, false, 2026)
  const skirt = new T.MeshStandardMaterial({
    color: 0x584638,
    roughness: 0.98,
    bumpMap: surfaceDetail("fabric"),
    bumpScale: 0.032,
  })
  m.log(tree, skirt, [0.02, 0.092, 0.64], [1.68, 0.022, 1.64]).rotation.y = 0.15
  const skirtSeam = new T.TorusGeometry(1, 0.008, 4, 80)
  m.mesh(
    tree,
    skirtSeam,
    0xb59770,
    [0.02, 0.105, 0.64],
    [1.53, 1.52, 1]
  ).rotation.x = -Math.PI / 2
  const topper = star(tree, m, glow(0xffd388, 1.42), [0, 2.92, 0.015], 0.202)
  topper.rotation.y = 0.16
  const colors = [0xb93d51, 0xebb67f, 0xd67949, 0x8dbab6, 0xf1d3a1]
  const bulbs = [
    glow(0xffd58b, 2.2),
    glow(0xe74357, 1.35),
    glow(0x81cda5, 1.45),
  ]
  const wire: Vec[] = []
  for (let i = 0; i < 61; i++) {
    const ratio = i / 60
    const angle = i * 0.38
    const radius = 0.81 - ratio * 0.67
    const x = Math.cos(angle) * radius
    const z = Math.sin(angle) * radius
    const y = 0.62 + ratio * 2.04
    wire.push([x, y, z])
    if (i % 2 === 0) {
      m.ball(
        tree,
        bulbs[(i / 2) % bulbs.length],
        [x, y, z],
        [0.033, 0.052, 0.033]
      )
    }
    if (i % 4 === 1) {
      m.ball(
        tree,
        colors[i % colors.length],
        [x * 1.02, y - 0.08, z * 1.02],
        [0.091, 0.091, 0.091]
      )
      m.log(
        tree,
        0xcaa05a,
        [x * 1.02, y + 0.018, z * 1.02],
        [0.029, 0.035, 0.029]
      )
    }
  }
  m.tube(tree, 0x8f7547, wire, 0.012, 80)
  m.log(tree, 0x8d4841, [0, 0.149, 0], [0.47, 0.11, 0.47])
  const treeHitbox = m.cone(
    tree,
    new T.MeshBasicMaterial({ visible: false }),
    [0, 1.53, 0],
    [1.04, 2.75, 1.04]
  )
  tree.traverse((object) => {
    if (
      object instanceof T.Mesh &&
      object.material instanceof T.MeshStandardMaterial &&
      object.material.emissiveIntensity === 1
    ) {
      object.castShadow = true
    }
  })

  const packages = group(room, TREE_SPOT)
  const shadows = new T.MeshBasicMaterial({
    map: softTexture(),
    color: 0x201410,
    transparent: true,
    opacity: 0.59,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  })
  const shadowPlane = new T.PlaneGeometry(1, 1)
  for (const [x, z, width, depth] of [
    [2.46, -5.94, 2.3, 1.86],
    [3.59, -5.47, 1.04, 1.04],
    [0.1, -7.6, 2.85, 1.56],
  ]) {
    const height = x > 2 ? 0.146 : 0.088
    m.mesh(
      room,
      shadowPlane,
      shadows,
      [x, height, z],
      [width, depth, 1]
    ).rotation.x = -Math.PI / 2
  }
  const giftPaper = surfaceDetail("paper")
  const gifts = CHALET_GIFTS.map(({ id }) => {
    const spotIndex = id - 1
    const { x, z, angle, scale } = GIFT_SPOTS[spotIndex]
    m.mesh(
      packages,
      shadowPlane,
      shadows,
      [x, GROUND + 0.003, z],
      [0.92 * scale, 0.83 * scale, 1]
    ).rotation.x = -Math.PI / 2
    const gift = makeGift(packages, m, id, [x, GROUND, z], scale, giftPaper)
    gift.gift.rotation.y = angle
    return { ...gift, id }
  })
  let openedDays: number[] = []
  const lidAngles = gifts.map(() => 0)

  const fire = buildFireplace(room, m)
  const jose = buildJose(room, m)
  const fairyGlow = new T.PointLight(0xffc591, 3.6, 5, 2)
  fairyGlow.position.set(-2.7, 2.12, -5.95)
  room.add(fairyGlow)
  const lamp = new T.PointLight(0xffcdac, 15, 13, 2)
  lamp.position.set(2.15, 2.78, -3.85)
  room.add(lamp)
  const fill = new T.PointLight(0xffe5cc, 13, 14, 2)
  fill.position.set(-0.7, 2.75, -2.15)
  room.add(fill)
  for (const item of gifts) {
    item.gift.traverse((object) => {
      if (object instanceof T.Mesh && object.material === item.material) {
        object.castShadow = true
        object.receiveShadow = true
      }
    })
  }
  instanceStaticMeshes(tree)
  instanceStaticMeshes(room, [packages, tree, jose.rocking])
  return {
    room,
    gifts,
    jose,
    treeHitbox,
    setOpened(days: number[]) {
      openedDays = days
    },
    animate(
      time: number,
      dt: number,
      greeting: boolean,
      reduced: boolean,
      hover: number | null
    ) {
      fire(time)
      jose.animate(time, dt, greeting, reduced)
      for (const [index, item] of gifts.entries()) {
        const open = Number(openedDays.includes(item.id))
        const angle = reduced
          ? open
          : T.MathUtils.damp(lidAngles[index], open, 7, dt)
        if (lidAngles[index] !== angle) {
          lidAngles[index] = angle
          item.setOpen(angle)
        }
        const scale = item.size * (item.id === hover ? 1.12 : 1)
        item.gift.scale.setScalar(
          reduced ? scale : T.MathUtils.damp(item.gift.scale.x, scale, 10, dt)
        )
      }
    },
  }
}
