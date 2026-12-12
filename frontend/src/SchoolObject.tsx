// 3D предмет в началото на таблото: всеки път друг, на случаен принцип.
// Хваща се с мишката (или пръста) и се върти; стрелките на клавиатурата също го въртят.
// Зарежда се отложено (React.lazy), за да не забавя първото отваряне на портала.

import { Shuffle } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { disposeModel, fitModel, schoolModels } from './schoolModels'

const lastKey = 'uchilishten-portal:last-3d-object'

// Случаен предмет, но не същият като миналия път
function randomIndex(exclude?: number): number {
  let previous = exclude
  if (previous === undefined) {
    try { previous = Number(localStorage.getItem(lastKey) ?? -1) } catch { previous = -1 }
  }
  let index = Math.floor(Math.random() * schoolModels.length)
  if (index === previous) index = (index + 1 + Math.floor(Math.random() * (schoolModels.length - 1))) % schoolModels.length
  try { localStorage.setItem(lastKey, String(index)) } catch { /* без localStorage просто може да се повтори */ }
  return index
}

interface Stage {
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  holder: THREE.Group // въртим него; моделът е вътре
  model?: THREE.Group
}

export default function SchoolObject({ fallback }: { fallback: ReactNode }) {
  const host = useRef<HTMLDivElement>(null)
  const stage = useRef<Stage>(null)
  const velocity = useRef({ x: 0, y: 0 })
  const drag = useRef<{ x: number; y: number; id: number } | null>(null)
  const lastTouch = useRef(0)
  const [index, setIndex] = useState(() => randomIndex())
  const [failed, setFailed] = useState(false)
  const current = schoolModels[index]

  // 1. Сцената: създава се веднъж
  useEffect(() => {
    const element = host.current
    if (!element) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      setFailed(true)
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    element.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const environment = new THREE.PMREMGenerator(renderer)
    scene.environment = environment.fromScene(new RoomEnvironment(), 0.04).texture
    environment.dispose()
    scene.add(new THREE.HemisphereLight('#ffffff', '#3a4a40', 1.1))
    const key = new THREE.DirectionalLight('#ffffff', 2.2)
    key.position.set(3, 4, 5)
    const rim = new THREE.DirectionalLight('#b8ff8a', 1.2)
    rim.position.set(-4, 2, -4)
    scene.add(key, rim)

    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50)
    camera.position.set(0, 0, 7.6)
    const holder = new THREE.Group()
    scene.add(holder)
    stage.current = { renderer, scene, holder }

    const resize = () => {
      const { width, height } = element.getBoundingClientRect()
      if (!width || !height) return
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(element)
    resize()

    // Рисуваме само когато банерът се вижда и табът е отворен
    let visible = true
    const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting })
    intersection.observe(element)
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

    const clock = new THREE.Clock()
    const yAxis = new THREE.Vector3(0, 1, 0)
    const xAxis = new THREE.Vector3(1, 0, 0)
    renderer.setAnimationLoop(() => {
      const delta = Math.min(clock.getDelta(), 0.05)
      if (!visible || document.hidden) return
      const time = clock.elapsedTime
      if (!drag.current) {
        // инерция след пускане, после бавно въртене, ако никой не пипа от 2 секунди
        velocity.current.x *= 0.94
        velocity.current.y *= 0.94
        holder.rotateOnWorldAxis(yAxis, velocity.current.x)
        holder.rotateOnWorldAxis(xAxis, velocity.current.y)
        if (!reducedMotion.matches && performance.now() - lastTouch.current > 2000) {
          holder.rotateOnWorldAxis(yAxis, delta * 0.45)
        }
      }
      if (!reducedMotion.matches) stage.current?.model?.userData.update?.(time)
      renderer.render(scene, camera)
    })

    return () => {
      renderer.setAnimationLoop(null)
      observer.disconnect()
      intersection.disconnect()
      if (stage.current?.model) disposeModel(stage.current.model)
      scene.environment?.dispose()
      renderer.dispose()
      renderer.domElement.remove()
      stage.current = null
    }
  }, [])

  // 2. Моделът: сменя се при "Друг предмет"
  useEffect(() => {
    const current = stage.current
    if (!current) return
    const built = schoolModels[index].build()
    const update = built.userData.update as ((time: number) => void) | undefined
    const model = fitModel(built, 2.5)
    model.userData.update = update
    if (current.model) {
      current.holder.remove(current.model)
      disposeModel(current.model)
    }
    current.holder.quaternion.identity()
    current.holder.rotation.set(0.28, Math.random() * Math.PI * 2, 0)
    current.holder.add(model)
    current.model = model
    velocity.current = { x: 0, y: 0 }
  }, [index])

  function rotateBy(x: number, y: number) {
    const holder = stage.current?.holder
    if (!holder) return
    holder.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), x)
    holder.rotateOnWorldAxis(new THREE.Vector3(1, 0, 0), y)
  }

  if (failed) return <>{fallback}</>

  return <div className="hero-object">
    <div ref={host} className="hero-object-stage" tabIndex={0} role="img"
      aria-label={`3D модел: ${current.name}, ${current.subject}. Влачи с мишката или ползвай стрелките, за да го завъртиш.`}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current = { x: event.clientX, y: event.clientY, id: event.pointerId }
        velocity.current = { x: 0, y: 0 }
        lastTouch.current = performance.now()
      }}
      onPointerMove={(event) => {
        const start = drag.current
        if (!start || start.id !== event.pointerId) return
        const dx = (event.clientX - start.x) * 0.012
        const dy = (event.clientY - start.y) * 0.012
        rotateBy(dx, dy)
        velocity.current = { x: dx, y: dy }
        drag.current = { ...start, x: event.clientX, y: event.clientY }
        lastTouch.current = performance.now()
      }}
      onPointerUp={() => { drag.current = null; lastTouch.current = performance.now() }}
      onPointerCancel={() => { drag.current = null }}
      onKeyDown={(event) => {
        const step = 0.25
        const moves: Record<string, [number, number]> = {
          ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step],
        }
        const move = moves[event.key]
        if (!move) return
        event.preventDefault()
        rotateBy(...move)
        lastTouch.current = performance.now()
      }} />
    <div className="hero-object-caption">
      <span><strong>{current.name}</strong><small>{current.subject}</small></span>
      <button type="button" className="icon-button hero-object-shuffle" aria-label="Покажи друг предмет" title="Друг предмет"
        onClick={() => setIndex(randomIndex(index))}><Shuffle size={17} /></button>
    </div>
  </div>
}
