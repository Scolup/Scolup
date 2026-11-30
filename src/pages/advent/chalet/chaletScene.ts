import * as T from "three"
import { buildInterior } from "./interior"
import { disposeScene, modelTools } from "./models"
import { buildCabin, buildOutdoors, TRAIL } from "./outdoors"

export type Viewpoint = "outside" | "room" | "tree"
type Target = "tree" | number
type ViewState = {
  view: Viewpoint
  opened: number[]
  reducedMotion: boolean
  paused: boolean
}

type Events = {
  onArrival: (view: Viewpoint) => void
  onHover: (day: number | null) => void
  onSelectTree: () => void
  onSelectGift: (id: number) => void
  onContextLost: () => void
}

const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
const doorFocus = V(0, 1.37, -0.55)
const firelight = new T.Color(0xffe4c5)
const soft = (t: number) => t * t * (3 - 2 * t)

export function createChalet(
  host: HTMLDivElement,
  actors: {
    jose: HTMLButtonElement
    glasses: HTMLDivElement
    paper: HTMLDivElement
    leftHand: HTMLDivElement
    rightHand: HTMLDivElement
  },
  events: Events,
  initial: ViewState
) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: false })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.45))
  renderer.setClearColor(0x172c3c)
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.14
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const canvas = renderer.domElement
  canvas.setAttribute("aria-hidden", "true")
  host.appendChild(canvas)

  const scene = new T.Scene()
  const fog = new T.FogExp2(0x58778a, 0.026)
  scene.fog = fog
  const skyLight = new T.HemisphereLight(0xbbd8ff, 0x826470, 1.85)
  scene.add(skyLight)
  const moon = new T.DirectionalLight(0xb6d8fc, 1.35)
  moon.position.set(-6, 12, 6)
  scene.add(moon)
  const warmLight = new T.DirectionalLight(0xffc69f, 0.46)
  warmLight.position.set(4, 6, 2)
  scene.add(warmLight)
  const interiorLight = new T.DirectionalLight(0xffddae, 0)
  interiorLight.position.set(0.6, 3.18, -2.24)
  interiorLight.target.position.set(-0.4, 0.55, -6.75)
  interiorLight.shadow.mapSize.set(1024, 1024)
  interiorLight.shadow.camera.left = -5.5
  interiorLight.shadow.camera.right = 5.5
  interiorLight.shadow.camera.top = 4.1
  interiorLight.shadow.camera.bottom = -4.1
  interiorLight.shadow.camera.far = 11
  interiorLight.shadow.normalBias = 0.025
  scene.add(interiorLight, interiorLight.target)

  const models = modelTools()
  const exterior = buildOutdoors(scene, models)
  const cabin = buildCabin(scene, models)
  const interior = buildInterior(scene, models)
  interior.setOpened(initial.opened)
  interior.room.visible = false

  const camera = new T.PerspectiveCamera(47, 1, 0.055, 115)
  const aim = V(0, 1.8, -1.3)
  const anchor = new T.Vector3()
  const projected = new T.Vector3()
  const doorBounds = new T.Box2()
  const doorPoint = new T.Vector2()
  const figurePosition = new T.Vector3()
  const actorLayer = actors.jose.parentElement!
  const styles = host.parentElement!.style
  let state = initial
  let lastView: Viewpoint = "outside"
  let transition: {
    from: Viewpoint
    to: Viewpoint
    elapsed: number
    duration: number
    position: T.Vector3
    aim: T.Vector3
  } | null = null
  let greeting = false
  let hovered: number | null = null
  let hoverTarget: Target | null = null
  let motionTime = 0
  let previousTime = 0
  let capturePointer: { x: number; y: number } | null = null
  let pointerLocation: { x: number; y: number } | null = null
  let viewportHeight = 0

  const raycaster = new T.Raycaster()
  const pointer = new T.Vector2()
  const giftObjects = interior.gifts.map(({ gift }) => gift)
  const aspectPortrait = () =>
    T.MathUtils.clamp((1.38 - camera.aspect) / 0.87, 0, 1)

  function shot(view: Viewpoint) {
    const portrait = aspectPortrait()
    if (view === "outside") {
      return {
        position: V(3.5 + portrait * 0.16, 2.81 + portrait * 0.22, 16.65),
        aim: V(0, 3.08 + portrait * 0.26, -1.3),
        fov: 39 + portrait * 30,
      }
    }
    if (view === "tree") {
      return {
        position: V(-2.55, 2.75 - portrait * 0.14, -2.18 + portrait * 0.8),
        aim: V(-2.96, 1.15, -5.91),
        fov: 53 + portrait * 36,
      }
    }
    const roomFov = T.MathUtils.radToDeg(
      2 * Math.atan(Math.tan(T.MathUtils.degToRad(31)) / camera.aspect)
    )
    return {
      position: V(0.11, 2.04 + portrait * 0.23, -0.68 + portrait * 1.26),
      aim: V(-0.03 + portrait * 0.17, 1.36, -6.24),
      fov: Math.max(56 + portrait * 46, roomFov),
    }
  }

  function moveCamera(position: T.Vector3, look: T.Vector3, fov: number) {
    camera.position.copy(position)
    aim.copy(look)
    camera.fov = fov
    camera.updateProjectionMatrix()
    camera.lookAt(aim)
    camera.updateMatrixWorld()
  }

  function resize() {
    const width = host.clientWidth
    const height = host.clientHeight
    if (!width || !height) return
    viewportHeight = height
    camera.aspect = width / height
    renderer.setSize(width, height, false)
    if (!transition) {
      const { position, aim, fov } = shot(state.view)
      moveCamera(position, aim, fov)
    }
    if (state.paused) renderer.render(scene, camera)
    if (state.view === "outside" && !transition) positionDoor()
  }

  const sizeObserver = new ResizeObserver(resize)
  sizeObserver.observe(host)
  resize()

  function updateHover(target: Target | null) {
    if (target === hoverTarget) return
    hoverTarget = target
    canvas.style.cursor = target !== null ? "pointer" : ""
    const day = typeof target === "number" ? target : null
    if (day === hovered) return
    hovered = day
    events.onHover(day)
  }

  function pick(clientX: number, clientY: number): Target | null {
    if (transition || lastView === "outside") return null
    const rect = canvas.getBoundingClientRect()
    pointer.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    )
    raycaster.setFromCamera(pointer, camera)
    if (lastView === "room") {
      return raycaster.intersectObject(interior.treeHitbox, false).length
        ? "tree"
        : null
    }
    const hits = raycaster.intersectObjects(giftObjects, true)
    for (const hit of hits) {
      let object: T.Object3D | null = hit.object
      let visible = object.visible
      while (object && object.userData.day === undefined) {
        object = object.parent
        visible &&= object?.visible ?? false
      }
      if (object && visible) {
        const id = Number(object.userData.day)
        if (!state.opened.includes(id)) return id
      }
    }
    return null
  }

  function pointerMove(event: PointerEvent) {
    if (event.pointerType !== "touch")
      pointerLocation = { x: event.clientX, y: event.clientY }
  }

  function pointerLeave() {
    pointerLocation = null
    updateHover(null)
  }

  function pointerDown(event: PointerEvent) {
    capturePointer = { x: event.clientX, y: event.clientY }
  }

  function select(event: MouseEvent) {
    const start = capturePointer
    capturePointer = null
    if (
      !start ||
      Math.hypot(event.clientX - start.x, event.clientY - start.y) > 12
    )
      return
    const target = pick(event.clientX, event.clientY)
    if (target === "tree") events.onSelectTree()
    else if (target !== null) events.onSelectGift(target)
  }

  function pointerCancel() {
    capturePointer = null
  }

  function contextLost(event: Event) {
    event.preventDefault()
    renderer.setAnimationLoop(null)
    events.onContextLost()
  }

  canvas.addEventListener("pointermove", pointerMove)
  canvas.addEventListener("pointerleave", pointerLeave)
  canvas.addEventListener("pointerdown", pointerDown)
  canvas.addEventListener("pointercancel", pointerCancel)
  canvas.addEventListener("click", select)
  canvas.addEventListener("webglcontextlost", contextLost)

  function enterOrExit(
    t: number,
    entering: boolean,
    start: T.Vector3,
    startAim: T.Vector3
  ) {
    const outside = shot("outside")
    const room = shot("room")
    const path = new T.CatmullRomCurve3([
      entering ? start : outside.position,
      ...TRAIL.slice(2, 5).map(([x, , z], index) =>
        V(x, 2.35 - index * 0.19, z)
      ),
      V(0, 1.78, 0.52),
      entering ? room.position : start,
    ])
    const progress = entering ? t : 1 - t
    const position = path.getPoint(progress)
    const gaze =
      progress < 0.77
        ? (entering ? startAim : outside.aim)
            .clone()
            .lerp(doorFocus, soft(T.MathUtils.clamp(progress * 1.42, 0, 1)))
        : doorFocus
            .clone()
            .lerp(
              entering ? room.aim : startAim,
              soft((progress - 0.77) / 0.23)
            )
    moveCamera(
      position,
      gaze,
      T.MathUtils.lerp(outside.fov, room.fov, progress)
    )
    return progress
  }

  function placeActor(
    element: HTMLElement,
    worldPosition: T.Vector3,
    width: number,
    pitch: number,
    yaw: number,
    roll: number
  ) {
    projected.copy(worldPosition).project(camera)
    const depth = -anchor
      .copy(worldPosition)
      .applyMatrix4(camera.matrixWorldInverse).z
    const pixelsPerUnit =
      viewportHeight /
      (2 *
        Math.tan(T.MathUtils.degToRad(camera.fov / 2)) *
        Math.max(0.1, depth))
    element.style.left = `${(0.5 + projected.x / 2) * 100}%`
    element.style.top = `${(0.5 - projected.y / 2) * 100}%`
    element.style.width = `${width * pixelsPerUnit}px`
    element.style.transform = `perspective(440px) rotateZ(${roll}deg) rotateX(${pitch}deg) rotateY(${yaw}deg)`
  }

  function positionTarget(name: string, position: T.Vector3) {
    projected.copy(position).project(camera)
    styles.setProperty(
      `--${name}-target-x`,
      `${(0.5 + projected.x / 2) * 100}%`
    )
    styles.setProperty(
      `--${name}-target-y`,
      `${(0.5 - projected.y / 2) * 100}%`
    )
  }

  function positionDoor() {
    doorBounds.makeEmpty()
    cabin.doorPanel.updateWorldMatrix(true, false)
    for (const x of [-0.5, 0.5]) {
      for (const y of [-0.5, 0.5]) {
        projected
          .set(x, y, 0.5)
          .applyMatrix4(cabin.doorPanel.matrixWorld)
          .project(camera)
        doorBounds.expandByPoint(
          doorPoint.set((1 + projected.x) * 50, (1 - projected.y) * 50)
        )
      }
    }
    styles.setProperty("--door-target-x", `${doorBounds.min.x}%`)
    styles.setProperty("--door-target-y", `${doorBounds.min.y}%`)
    styles.setProperty(
      "--door-target-width",
      `${doorBounds.max.x - doorBounds.min.x}%`
    )
    styles.setProperty(
      "--door-target-height",
      `${doorBounds.max.y - doorBounds.min.y}%`
    )
  }

  function update(milliseconds: number) {
    const elapsed = previousTime ? (milliseconds - previousTime) / 1000 : 0.016
    const dt = Math.min(elapsed, 0.14)
    previousTime = milliseconds
    if (state.paused) return
    if (!state.reducedMotion) motionTime += dt

    let entrance = lastView === "outside" ? 0 : 1
    let roomPresence = lastView === "tree" ? 0 : 1
    let arrivedOutside = false
    if (transition) {
      transition.elapsed += elapsed
      const t = transition.duration
        ? Math.min(1, transition.elapsed / transition.duration)
        : 1
      const eased = soft(t)
      const target = shot(transition.to)
      if (transition.from === "outside" || transition.to === "outside") {
        entrance = enterOrExit(
          eased,
          transition.to !== "outside",
          transition.position,
          transition.aim
        )
      } else {
        roomPresence = transition.to === "tree" ? 1 - eased : eased
        const position = transition.position
          .clone()
          .lerp(target.position, eased)
        position.y += Math.sin(eased * Math.PI) * 0.11
        moveCamera(
          position,
          transition.aim.clone().lerp(target.aim, eased),
          T.MathUtils.lerp(shot(transition.from).fov, target.fov, eased)
        )
      }
      if (t === 1) {
        lastView = transition.to
        transition = null
        greeting = lastView !== "outside"
        if (!greeting) {
          interior.jose.resetReading()
          arrivedOutside = true
        }
        events.onArrival(lastView)
      }
    }

    const doorAmount = T.MathUtils.smoothstep(entrance, 0.62, 0.88)
    cabin.door.rotation.y = doorAmount * 1.52
    cabin.spill.intensity = doorAmount * 13
    const outdoorVisible = entrance < 0.999
    cabin.front.visible = outdoorVisible
    exterior.outdoors.visible = outdoorVisible
    interior.room.visible = entrance > 0.38
    const warmth = T.MathUtils.smoothstep(entrance, 0.58, 1)
    interiorLight.castShadow = entrance > 0.78
    interiorLight.intensity = 1.04 * warmth
    skyLight.color.set(0xbbd8ff).lerp(firelight, warmth)
    skyLight.intensity = T.MathUtils.lerp(1.85, 0.97, warmth)
    moon.intensity = 1.35 * (1 - warmth)
    fog.density = T.MathUtils.lerp(0.026, 0.005, warmth)

    if (outdoorVisible) exterior.animate(motionTime)
    const jose = interior.jose
    // Keep the DOM figures out of the door until the camera has passed it.
    actorLayer.style.opacity = String(
      roomPresence * T.MathUtils.smoothstep(entrance, 0.84, 0.95)
    )
    if (interior.room.visible) {
      interior.animate(motionTime, dt, greeting, state.reducedMotion, hovered)
      if (entrance >= 0.84 && roomPresence > 0) {
        const chairTilt = T.MathUtils.radToDeg(jose.rocking.rotation.x)
        placeActor(
          actors.jose,
          jose.figure.getWorldPosition(figurePosition),
          2,
          chairTilt,
          -10,
          0
        )
        placeActor(
          actors.glasses,
          jose.glasses,
          T.MathUtils.lerp(0.78, 0.35, jose.removeGlasses),
          T.MathUtils.lerp(chairTilt, 62, jose.removeGlasses),
          -10,
          T.MathUtils.lerp(0, 12, jose.removeGlasses)
        )
        actors.glasses.style.setProperty(
          "--temple-fold",
          `${jose.removeGlasses * 55}deg`
        )
        placeActor(
          actors.paper,
          jose.paper,
          T.MathUtils.lerp(0.94, 0.54, jose.lowerPaper),
          T.MathUtils.lerp(chairTilt + 12, 63, jose.lowerPaper),
          -10,
          T.MathUtils.lerp(0, -10, jose.lowerPaper)
        )
        actors.paper.style.setProperty(
          "--paper-fold",
          `${173 * jose.paperFold}deg`
        )
        placeActor(actors.leftHand, jose.leftHand, 0.2, 0, 0, 0)
        placeActor(actors.rightHand, jose.rightHand, 0.2, 0, 0, 0)
      }
      if (lastView === "room" && !transition) {
        positionTarget("tree", interior.treeHitbox.getWorldPosition(anchor))
        jose.figure.getWorldPosition(anchor)
        anchor.y += 0.59
        anchor.project(camera)
        host.parentElement?.style.setProperty(
          "--jose-x",
          `${Math.max(0.24, Math.min(0.79, 0.5 + anchor.x / 2)) * 100}%`
        )
        host.parentElement?.style.setProperty(
          "--jose-y",
          `${Math.max(0.22, Math.min(0.62, 0.5 - anchor.y / 2)) * 100}%`
        )
      }
      if (lastView === "tree" && !transition) {
        for (const { id, gift, height, size } of interior.gifts) {
          gift.getWorldPosition(anchor)
          anchor.y += height * size * 0.62
          positionTarget(`gift-${id}`, anchor)
        }
      }
    }
    if (arrivedOutside) positionDoor()
    renderer.render(scene, camera)
    if (pointerLocation) {
      updateHover(pick(pointerLocation.x, pointerLocation.y))
      pointerLocation = null
    }
  }

  renderer.setAnimationLoop(update)
  return {
    setState(next: ViewState) {
      if (next.opened !== state.opened) interior.setOpened(next.opened)
      if (next.view !== state.view) {
        transition = {
          from: lastView,
          to: next.view,
          elapsed: 0,
          duration: next.reducedMotion
            ? 0
            : next.view === "outside"
              ? 2.25
              : lastView === "outside"
                ? 2.55
                : 1.04,
          position: camera.position.clone(),
          aim: aim.clone(),
        }
        pointerLeave()
      }
      state = next
    },
    dispose() {
      renderer.setAnimationLoop(null)
      sizeObserver.disconnect()
      canvas.removeEventListener("pointermove", pointerMove)
      canvas.removeEventListener("pointerleave", pointerLeave)
      canvas.removeEventListener("pointerdown", pointerDown)
      canvas.removeEventListener("pointercancel", pointerCancel)
      canvas.removeEventListener("click", select)
      canvas.removeEventListener("webglcontextlost", contextLost)
      disposeScene(scene)
      interiorLight.shadow.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
