import * as T from "three"
import { disposeScene, makeGift, modelTools } from "./models"

export function renderGiftPreview(host: HTMLDivElement, giftId: number) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
  renderer.toneMapping = T.ACESFilmicToneMapping
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(26, 1, 0.1, 20)
  camera.position.set(1.05, 0.97, 2.45)
  camera.lookAt(0, 0.31, 0)
  scene.add(new T.HemisphereLight(0xffefd9, 0x665576, 2))
  const light = new T.DirectionalLight(0xffddb5, 2.4)
  light.position.set(-2, 4, 3)
  scene.add(light)
  const { gift } = makeGift(scene, modelTools(), giftId, [0, 0, 0])
  gift.rotation.y = -0.3
  host.appendChild(renderer.domElement)

  function render() {
    const { clientWidth: width, clientHeight: height } = host
    if (!width || !height) return
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
  }

  const observer = new ResizeObserver(render)
  observer.observe(host)
  render()
  return () => {
    observer.disconnect()
    disposeScene(scene)
    renderer.dispose()
    renderer.forceContextLoss()
    renderer.domElement.remove()
  }
}
