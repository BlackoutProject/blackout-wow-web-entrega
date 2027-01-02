"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowClockwise, CaretLeft, CaretRight, Shield, Minus, Pause, Play, Plus, WarningCircle } from "@phosphor-icons/react";
import type { Viewer, GameData } from "@roboto_/wotlk-viewer-core";
import type { Object3D } from "three";
import type { ArmoryAppearance, ArmoryTransmog } from "@/lib/armory/types";
import { appearanceWithTransmogs } from "@/lib/armory/transmog";
import { armoryCopy } from "@/lib/armory/copy";
import { readDisplayInfo } from "@/lib/armory/client-assets";
import { decodePreviewTexture, hasEquipmentTextures, hasPreviewAsset, readPreviewAsset, warmBodyPack } from "@/lib/armory/preview-assets";
import { includeFeet } from "@/lib/armory/model-parts";
import { portraitPixelRatio, SurfaceCache } from "@/lib/armory/render-quality";
import type { AppLanguage } from "@/i18n/settings";
import styles from "./CharacterViewer.module.css";

const copy = {
  es: { title: "Apariencia del personaje", hint: "Arrastra para girar · Rueda para acercar", loading: "Cargando modelo y texturas…", error: "No se ha podido cargar el modelo.", missing: "La apariencia de este personaje todavía no está disponible.", retry: "Reintentar", reset: "Centrar personaje", left: "Girar a la izquierda", right: "Girar a la derecha", zoomIn: "Acercar", zoomOut: "Alejar", pause: "Pausar animación", play: "Reproducir animación", keyboard: "Usa las flechas para girar, + y − para acercar o alejar y 0 para centrar.", warning: "Faltan algunos recursos del cliente. La vista puede estar incompleta." },
  en: { title: "Character appearance", hint: "Drag to rotate · Scroll to zoom", loading: "Loading model and textures…", error: "The model could not be loaded.", missing: "This character's appearance is not available yet.", retry: "Try again", reset: "Center character", left: "Rotate left", right: "Rotate right", zoomIn: "Zoom in", zoomOut: "Zoom out", pause: "Pause animation", play: "Play animation", keyboard: "Use the arrow keys to rotate, + and − to zoom, and 0 to center.", warning: "Some client assets are missing. The view may be incomplete." },
  pt: { title: "Aparência do personagem", hint: "Arraste para girar · Role para aproximar", loading: "Carregando modelo e texturas…", error: "Não foi possível carregar o modelo.", missing: "A aparência deste personagem ainda não está disponível.", retry: "Tentar novamente", reset: "Centralizar personagem", left: "Girar à esquerda", right: "Girar à direita", zoomIn: "Aproximar", zoomOut: "Afastar", pause: "Pausar animação", play: "Reproduzir animação", keyboard: "Use as setas para girar, + e − para aproximar ou afastar e 0 para centralizar.", warning: "Faltam alguns recursos do cliente. A visualização pode estar incompleta." },
  ru: { title: "Внешний вид персонажа", hint: "Вращай мышью · Масштабируй колесом", loading: "Загрузка модели и текстур…", error: "Не удалось загрузить модель.", missing: "Для этого персонажа пока нет модели.", retry: "Повторить", reset: "По центру", left: "Влево", right: "Вправо", zoomIn: "Приблизить", zoomOut: "Отдалить", pause: "Приостановить анимацию", play: "Включить анимацию", keyboard: "Стрелки поворачивают модель, + и − меняют масштаб, 0 возвращает её в центр.", warning: "Не хватает некоторых файлов клиента. Модель может отображаться не полностью." },
  it: { title: "Aspetto del personaggio", hint: "Trascina per ruotare · Scorri per lo zoom", loading: "Caricamento modello e texture…", error: "Impossibile caricare il modello.", missing: "Modello non ancora disponibile.", retry: "Riprova", reset: "Centra personaggio", left: "Ruota a sinistra", right: "Ruota a destra", zoomIn: "Avvicina", zoomOut: "Allontana", pause: "Pausa animazione", play: "Avvia animazione", keyboard: "Usa le frecce per ruotare, + e − per lo zoom e 0 per centrare.", warning: "Mancano alcuni file del client. Il modello potrebbe essere incompleto." },
  de: { title: "Aussehen des Charakters", hint: "Ziehen zum Drehen · Scrollen zum Zoomen", loading: "Modell und Texturen werden geladen…", error: "Modell konnte nicht geladen werden.", missing: "Für diesen Charakter ist noch kein Modell verfügbar.", retry: "Erneut versuchen", reset: "Charakter zentrieren", left: "Nach links drehen", right: "Nach rechts drehen", zoomIn: "Vergrößern", zoomOut: "Verkleinern", pause: "Animation pausieren", play: "Animation starten", keyboard: "Drehe das Modell mit den Pfeiltasten, zoome mit + und − und zentriere es mit 0.", warning: "Einige Clientdateien fehlen. Das Modell wird möglicherweise unvollständig angezeigt." },
  fr: { title: "Apparence du personnage", hint: "Fais glisser pour tourner · Utilise la molette pour zoomer", loading: "Chargement du modèle et des textures…", error: "Impossible de charger le modèle.", missing: "L’apparence de ce personnage n’est pas encore disponible.", retry: "Réessayer", reset: "Recentrer le personnage", left: "Tourner à gauche", right: "Tourner à droite", zoomIn: "Zoom avant", zoomOut: "Zoom arrière", pause: "Mettre l’animation en pause", play: "Lancer l’animation", keyboard: "Utilise les flèches pour tourner, + et − pour zoomer et 0 pour recentrer.", warning: "Certains fichiers du client manquent. L’affichage peut être incomplet." },
};

const appearanceCopy = {
  es: { transmog: "Transfiguración", original: "Equipo original", label: "Apariencia del personaje", applied: "Apariencias aplicadas", note: "Los atributos corresponden siempre al equipo real.", base: "Se muestra la apariencia del equipo original.", none: "Sin transfiguraciones aplicadas." },
  en: { transmog: "Transmogrification", original: "Original gear", label: "Character appearance", applied: "Applied appearances", note: "Attributes always belong to the equipped items.", base: "Showing the original equipment appearance.", none: "No transmogrifications applied." },
  pt: { transmog: "Transmogrificação", original: "Equipamento original", label: "Aparência do personagem", applied: "Aparências aplicadas", note: "Os atributos sempre correspondem ao equipamento real.", base: "Exibindo a aparência do equipamento original.", none: "Sem transmogrificações aplicadas." },
  ru: { transmog: "Трансмогрификация", original: "Исходное снаряжение", label: "Облик персонажа", applied: "Применённые облики", note: "Показаны характеристики надетых вещей.", base: "Показан исходный вид экипировки.", none: "Трансмогрификация не применена." },
  it: { transmog: "Trasmogrificazione", original: "Equipaggiamento originale", label: "Aspetto del personaggio", applied: "Aspetti applicati", note: "Le statistiche si riferiscono agli oggetti equipaggiati.", base: "Aspetto originale dell’equipaggiamento.", none: "Nessuna trasmogrificazione applicata." },
  de: { transmog: "Transmogrifikation", original: "Originalausrüstung", label: "Charakteransicht", applied: "Angewandte Vorlagen", note: "Die Werte beziehen sich auf die angelegten Gegenstände.", base: "Die Originalausrüstung wird angezeigt.", none: "Keine Transmogrifikation aktiv." },
  fr: { transmog: "Transmo", original: "Équipement d’origine", label: "Apparence du personnage", applied: "Apparences appliquées", note: "Les caractéristiques restent celles des objets équipés.", base: "L’apparence d’origine de l’équipement est affichée.", none: "Aucune transmogrification appliquée." },
};

// Measure the outfit once, at low resolution. Long weapons can be hidden
// behind the body from the front and extend past the frame on a turn.
function frameOutfit(viewer: Viewer, profile: boolean) {
  const { camera, controls } = viewer;
  viewer.frame(1.85);
  if (profile) {
    const { clientWidth, clientHeight } = viewer.canvas;
    viewer.renderer.setPixelRatio(Math.min(1, 256 / Math.max(clientWidth, clientHeight, 1)));
  }
  const gl = viewer.renderer.getContext();
  const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
  if (!w || !h || w * h > 4_000_000) return;
  const pixels = new Uint8Array(w * h * 4);
  const stride = profile ? 1 : 2;
  const measure = () => {
    viewer.render(0);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    let bottom = h, top = 0, width = 0;
    for (let y = 0; y < h; y += stride) {
      for (let x = 0; x < w; x += stride) {
        if (pixels[4 * (y * w + x) + 3] < 96) continue;
        bottom = Math.min(bottom, y);
        top = Math.max(top, y);
        width = Math.max(width, Math.abs(2 * x - w));
      }
    }
    return { top, bottom, width };
  };
  const { top, bottom, width } = measure();
  let lateral = 0;
  if (profile) {
    const facing = viewer.root.rotation.z;
    try {
      for (const angle of [-2, -1, 1, 2]) {
        viewer.root.rotation.z = facing + angle * Math.PI / 3;
        lateral = Math.max(lateral, measure().width);
      }
    } finally { viewer.root.rotation.z = facing; }
  }
  if (top <= bottom) return;
  const direction = camera.position.clone().sub(controls.target);
  const height = 2 * direction.length() * Math.tan(camera.fov * Math.PI / 360);
  const up = camera.position.clone().set(0, 1, 0).applyQuaternion(camera.quaternion);
  controls.target.addScaledVector(up, ((bottom + top) / (2 * h) - .5) * height);
  // On narrow screens the initial camera fits the whole bind pose by width.
  // Use the standing silhouette so a resize and a fresh load frame it alike.
  const heightScale = Math.max(profile ? .2 : .65, (top - bottom) / h / .80);
  // Weapons closer to the camera expand faster than the body when zooming in.
  // Reserve lateral clearance for their tips, including the idle animation.
  const widthScale = Math.max(width / w / .74, lateral / w / .92);
  const scale = Math.max(heightScale, widthScale);
  camera.position.copy(controls.target).addScaledVector(direction, scale);
  controls.update();
  return camera.aspect * widthScale / heightScale;
}

// Distances are relative to the fitted outfit, so a gnome and a tauren get
// the same usable zoom range. Keep the saved view at the natural fit.
function limitProfileZoom(viewer: Viewer) {
  const c = viewer.controls;
  const distance = c.position0.distanceTo(c.target0);
  c.minDistance = distance / 1.24;
  c.maxDistance = distance / .87;
}

function zoomPortrait(viewer: Viewer, scale: number) {
  const { camera, controls } = viewer;
  const offset = camera.position.clone().sub(controls.target);
  const distance = Math.min(controls.maxDistance, Math.max(controls.minDistance, offset.length()*scale));
  camera.position.copy(controls.target).add(offset.setLength(distance));
  controls.update();
  viewer.render(0);
}

// Only pull back if this outfit would exceed its horizontal allowance.
// Reuse the initial silhouette, preserving rotation, zoom and the reset view.
function fitPortrait(viewer: Viewer, previousScale: number, minimumAspect: number, profile: boolean) {
  const scale = Math.max(1, minimumAspect / viewer.camera.aspect);
  if (scale !== previousScale) {
    const { controls, camera } = viewer;
    const ratio = scale / previousScale;
    camera.position.sub(controls.target).multiplyScalar(ratio).add(controls.target);
    controls.position0.sub(controls.target0).multiplyScalar(ratio).add(controls.target0);
    if (profile) limitProfileZoom(viewer);
    controls.update();
  }
  return scale;
}

export default function CharacterViewer({ appearance, transmogs, name, language, appearanceNote, spotlight = false, showroom = false }: { appearance?: ArmoryAppearance | null; transmogs?: ArmoryTransmog[] | null; name: string; language: AppLanguage; appearanceNote?: string; spotlight?: boolean; showroom?: boolean }) {
  const c = copy[language];
  const a = appearanceCopy[language];
  const container = useRef<HTMLDivElement>(null);
  const active = useRef<Viewer | null>(null);
  // Only immutable client tables and decoded pixels survive a change of outfit.
  // Meshes, WebGL contexts and per-outfit cancellation stay with their scene.
  const tables = useRef<GameData | null>(null);
  const surfaces = useRef<SurfaceCache | null>(null);
  const effectMeshes = useRef<Object3D[]>([]);
  const effectPreference = useRef(false);
  const [effects, setEffects] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [coverage, setCoverage] = useState<"full" | "partial" | "body">("full");
  const [alternateTint, setAlternateTint] = useState(false);
  const [originalSlots, setOriginalSlots] = useState<number[]>([]);
  const [paused, setPaused] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [showTransmog, setShowTransmog] = useState(true);
  const [near, setNear] = useState(false);
  const pausePreference = useRef<boolean | null>(null);
  const syncAnimation = useRef<(() => void) | null>(null);
  const hasTransmogs = !!transmogs?.length;
  // Polling returns a new object; identical appearance must not rebuild the GPU scene.
  const appearanceKey = appearance ? JSON.stringify([appearance, showTransmog ? transmogs ?? [] : []]) : "";

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setNear(true); observer.disconnect(); }
    }, { rootMargin: "160px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = container.current;
    if (!element || !appearanceKey || !near) return;
    let disposed = false, inViewport = true, viewer: Viewer | null = null;
    let frame = 0, last = 0, modelReady = false, rendering = false;
    let resizeFrame = 0, portraitScale = 1, minimumAspect = 0;
    let resizeObserver: ResizeObserver | null = null;
    const abort = new AbortController();
    const profile = !showroom && !spotlight;
    const missing = new Set<string>();
    const textureProbes = new Map<string, { variants: Set<string>; found: boolean }>();
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    pausePreference.current ??= motion.matches;
    setStatus("loading"); setCoverage("full"); setAlternateTint(false); setOriginalSlots([]); setPaused(pausePreference.current);
    let lost = false;
    const stopScene = () => {
      modelReady = false;
      cancelAnimationFrame(frame);
      if (!disposed) setStatus("error");
    };
    const contextLost = (event: Event) => {
      event.preventDefault();
      lost = true;
      stopScene();
    };
    const contextRestored = () => {
      if (lost && !disposed) setAttempt(n => n + 1);
    };
    const draw = (delta = 0) => {
      if (disposed || lost || !viewer || !modelReady || rendering || !inViewport || document.hidden) return;
      rendering = true;
      try { viewer.render(delta); }
      catch { stopScene(); }
      finally { rendering = false; }
    };
    const renderStill = () => {
      if (profile && modelReady) alignFloor();
      if (pausePreference.current) draw();
    };
    const applyResolution = () => {
      if (!viewer) return;
      const { renderer } = viewer;
      const ratio = portraitPixelRatio(element.clientWidth, element.clientHeight, window.devicePixelRatio,
        renderer.capabilities.maxTextureSize, !!pausePreference.current);
      if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    };
    // Wide weapons can force the camera back on phones. Keep the floor at
    // the boots using the same fitted scale, without reading the GPU again.
    const alignFloor = () => {
      const zoom = profile && viewer
        ? viewer.controls.position0.distanceTo(viewer.controls.target0) / viewer.controls.getDistance() : 1;
      const lift = (40 * (1 - zoom / portraitScale)).toFixed(2) + "%";
      const style = element.parentElement?.style;
      if (style && style.getPropertyValue("--floor-lift") !== lift) style.setProperty("--floor-lift", lift);
    };
    // Let the viewer resize its camera first. A buffer resize clears the
    // canvas, so paused characters need a fresh frame too.
    const scheduleResize = () => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => {
        if (!viewer || disposed || !modelReady || lost || !element.clientWidth || !element.clientHeight) return;
        applyResolution();
        portraitScale = fitPortrait(viewer, portraitScale, minimumAspect, profile);
        alignFloor();
        draw();
      });
    };
    const tick = (now: number) => {
      if (disposed || !viewer || !modelReady || lost || !inViewport || document.hidden) return;
      frame = requestAnimationFrame(tick);
      if (now - last < 1000 / 60 - .5) return;
      const delta = last ? Math.min(now - last, 100) : 0;
      last = now;
      draw(delta);
    };
    const updateVisibility = () => {
      cancelAnimationFrame(frame); frame = 0; last = 0;
      if (disposed || !viewer || !modelReady || lost || document.hidden || !inViewport) return;
      applyResolution();
      draw();
      if (modelReady && !pausePreference.current) frame = requestAnimationFrame(tick);
    };
    syncAnimation.current = updateVisibility;
    const updateMotion = () => {
      pausePreference.current = motion.matches; setPaused(motion.matches);
      if (viewer) viewer.timeScale = motion.matches ? 0 : 1;
      updateVisibility();
    };
    const observer = new IntersectionObserver(([entry]) => { inViewport = entry.isIntersecting; updateVisibility(); }, { rootMargin: "80px" });
    observer.observe(element);
    document.addEventListener("visibilitychange",updateVisibility);
    window.addEventListener("pageshow", updateVisibility);
    motion.addEventListener("change", updateMotion);
    void (async () => {
      const [original, changes] = JSON.parse(appearanceKey) as [ArmoryAppearance, ArmoryTransmog[]];
      void warmBodyPack(original.race, original.gender, abort.signal).catch(() => undefined);
      const [{ Viewer: WowViewer, AssetManager, CharacterBuilder, GameData, FileNotFoundError, AnimationId, M2Instance, ITEM_TEXTURE_SLOTS }] = await Promise.all([
        import("@roboto_/wotlk-viewer-core"),
        readDisplayInfo(abort.signal),
      ]);
      if (disposed) return;
      // Retain the last frame while paused or backgrounded. The context must
      // be configured before Three.js first opens the canvas.
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("webgl2", { alpha: true, antialias: true, preserveDrawingBuffer: true });
      if (!context) throw Error("webgl_unavailable");
      element.append(canvas);
      // On compact layouts the zoom buttons leave vertical scrolling to the page.
      const compact = window.matchMedia("(pointer:coarse),(max-width:650px)");
      canvas.addEventListener("wheel", event => {
        event.stopImmediatePropagation();
        if (!profile || !viewer || !modelReady || compact.matches || event.ctrlKey || !event.deltaY) return;
        const step = event.deltaY * (event.deltaMode ? 30 : 1);
        const {controls} = viewer;
        if (step < 0 ? controls.getDistance() <= controls.minDistance + 1e-5 :
            controls.getDistance() >= controls.maxDistance - 1e-5) return;
        event.preventDefault();
        zoomPortrait(viewer, Math.exp(Math.max(-.09, Math.min(.09, step * .001))));
      }, {capture:true, passive:false, signal:abort.signal});
      if (profile) {
        // All input turns the model on the same axis. Vertical swipes scroll the page.
        let drag: { id: number; x: number; angle: number } | null = null;
        const options = {capture:true, signal:abort.signal};
        canvas.addEventListener("pointerdown", event => {
          event.stopImmediatePropagation();
          if (!viewer || !modelReady || !event.isPrimary || event.button !== 0) return;
          canvas.setPointerCapture(event.pointerId);
          drag = { id:event.pointerId, x:event.clientX, angle:viewer.root.rotation.z };
        }, options);
        canvas.addEventListener("pointermove", event => {
          if (!viewer || !drag || event.pointerId !== drag.id) return;
          viewer.root.rotation.z = drag.angle + (event.clientX - drag.x) * .011;
          if (pausePreference.current) draw();
        }, options);
        const release = (event: PointerEvent) => { if (drag?.id === event.pointerId) drag = null; };
        canvas.addEventListener("pointerup", release, options);
        canvas.addEventListener("pointercancel", release, options);
        canvas.addEventListener("lostpointercapture", release, options);
      }
      viewer = new WowViewer({ canvas, background: null, antialias: true });
      viewer.stop();
      viewer.canvas.addEventListener("webglcontextlost", contextLost);
      viewer.canvas.addEventListener("webglcontextrestored", contextRestored);
      resizeObserver = new ResizeObserver(scheduleResize);
      resizeObserver.observe(element);
      window.addEventListener("resize", scheduleResize);
      active.current = viewer;
      // Measure the outfit at layout resolution, avoiding a high-DPI GPU readback.
      viewer.renderer.setPixelRatio(1);
      const rim = viewer.lighting.lights[1];
      rim.direction.set(-.85, .35, -.4).normalize();
      rim.color.set(.14, .16, .19);
      viewer.controls.addEventListener("change", renderStill);
      viewer.controls.enablePan = false;
      if (profile) {
        viewer.controls.enabled = false;
        viewer.controls.enableDamping = false;
      }
      viewer.controls.minPolarAngle = Math.PI * .18;
      viewer.controls.maxPolarAngle = Math.PI * .83;
      viewer.timeScale = pausePreference.current ? 0 : 1;
      let usedAlternateTint = false;
      const assets = new AssetManager({
        async readFile(file) {
          if (file.replace(/\\/g,"/").toLowerCase() === "dbfilesclient/itemdisplayinfo.dbc") return readDisplayInfo(abort.signal);
          const bytes = await readPreviewAsset(file, abort.signal, () => { usedAlternateTint = true; });
          if (!bytes) { missing.add(file); throw new FileNotFoundError(file); }
          return bytes;
        },
        async exists(file) {
          const found = await hasPreviewAsset(file, abort.signal);
          const texture = file.replace(/\\/g,"/").toLowerCase().match(/^(item\/texturecomponents\/.+)_([mfu])\.blp$/);
          if (texture) {
            const probe = textureProbes.get(texture[1]) || { variants: new Set<string>(), found: false };
            probe.variants.add(texture[2]); probe.found ||= found;
            textureProbes.set(texture[1], probe);
          }
          return found;
        },
      });
      const cache = surfaces.current ??= new SurfaceCache();
      const textures = new Map<string, ReturnType<typeof decodePreviewTexture>>();
      assets.loadBlp = file => {
        const key = file.toLowerCase().replaceAll("\\", "/");
        if (!textures.has(key)) textures.set(key, assets.readFile(file).then(async bytes => {
          abort.signal.throwIfAborted();
          const cached = cache.get(key);
          if (cached) return cached;
          const image = await decodePreviewTexture(bytes, key);
          abort.signal.throwIfAborted();
          cache.set(key, image);
          return image;
        }));
        return textures.get(key)!;
      };
      // Keep the parsed item table out of the hot path when swapping a single piece.
      // Shared reads must not capture the first outfit's abort signal.
      const data = tables.current ??= new GameData(new AssetManager({
        async readFile(file) {
          if (file.replaceAll("\\", "/").toLowerCase() === "dbfilesclient/itemdisplayinfo.dbc") return readDisplayInfo();
          const bytes = await readPreviewAsset(file);
          if (!bytes) throw new FileNotFoundError(file);
          return bytes;
        },
        exists: file => hasPreviewAsset(file),
      }));
      const displays = await data.itemDisplayInfo();
      if (disposed) return;
      const fallback: number[] = [];
      // Keep the equipped piece if the cosmetic's painted layers are missing.
      const incomplete = new Set<number>();
      await Promise.all(changes.map(async change => {
        const model = displays.get(change.displayId);
        if (!model || await hasEquipmentTextures(change.slot, model.textures, original.gender, ITEM_TEXTURE_SLOTS, abort.signal)) return;
        const equipped = original.items.find(item => item.slot === change.slot);
        const base = equipped && displays.get(equipped.displayId);
        if (base && await hasEquipmentTextures(change.slot, base.textures, original.gender, ITEM_TEXTURE_SLOTS, abort.signal)) incomplete.add(change.displayId);
      }));
      if (disposed) return;
      const app = appearanceWithTransmogs(original, changes, displayId => displays.has(displayId) && !incomplete.has(displayId), fallback);
      setOriginalSlots(fallback);
      const visibleGear = app.items.filter(item => ![1,10,11,12,13].includes(item.slot)
        && (item.slot !== 0 || app.showHelm) && (item.slot !== 14 || app.showCloak));
      const unavailable = visibleGear.filter(item => !displays.has(item.displayId));
      const model = await new CharacterBuilder(assets,data,viewer.lighting).build({ ...app, drawRanged: app.classId === 3 });
      if (disposed) { model.dispose(); return; }
      includeFeet(model);
      const meshes: Object3D[] = [];
      model.traverse(node => {
        if (node instanceof M2Instance) meshes.push(...node.particles.map(p => p.mesh), ...node.ribbons.flatMap(r => r.meshes));
      });
      effectMeshes.current = meshes;
      for (const mesh of meshes) mesh.visible = effectPreference.current;
      for (const [texture, probe] of textureProbes) if (probe.variants.size >= 2 && !probe.found) missing.add(texture);
      viewer.add(model);
      // Center the body consistently when changing outfits, even with oversized gear.
      viewer.pivot = model;
      await model.playAnimation(AnimationId.Stand);
      if (disposed || lost) return;
      viewer.resize();
      minimumAspect = frameOutfit(viewer, profile) ?? viewer.camera.aspect;
      viewer.controls.saveState();
      if (profile) limitProfileZoom(viewer);
      portraitScale = Math.max(1, minimumAspect / viewer.camera.aspect);
      alignFloor();
      modelReady = true;
      updateVisibility();
      if (!modelReady) return;
      const bodyOnly = visibleGear.length > 0 && unavailable.length === visibleGear.length;
      const partial = unavailable.length > 0 || missing.size > 0 || app.preview?.incomplete;
      setCoverage(bodyOnly ? "body" : partial ? "partial" : "full");
      setAlternateTint(usedAlternateTint);
      setStatus("ready");
    })().catch(error => {
      if (disposed) return;
      console.error("Armory viewer:",error instanceof Error ? error.message : "model_unavailable");
      viewer?.stop();
      cancelAnimationFrame(frame);
      setStatus("error");
    });
    return () => {
      disposed = true; abort.abort(); observer.disconnect(); cancelAnimationFrame(frame);
      resizeObserver?.disconnect(); cancelAnimationFrame(resizeFrame);
      window.removeEventListener("resize", scheduleResize);
      document.removeEventListener("visibilitychange",updateVisibility);
      window.removeEventListener("pageshow", updateVisibility);
      motion.removeEventListener("change", updateMotion);
      viewer?.canvas.removeEventListener("webglcontextlost", contextLost);
      viewer?.canvas.removeEventListener("webglcontextrestored", contextRestored);
      viewer?.controls.removeEventListener("change", renderStill);
      if (syncAnimation.current === updateVisibility) syncAnimation.current = null;
      viewer?.dispose();
      if (active.current === viewer) active.current = null;
      effectMeshes.current = [];
      element.parentElement?.style.removeProperty("--floor-lift");
      element.replaceChildren();
    };
  }, [appearanceKey,attempt,showroom,spotlight,near]);

  function rotate(amount: number) {
    const v = active.current;
    if (v) {
      v.root.rotation.z += showroom || spotlight ? amount : -amount;
      v.render(0);
    }
  }
  function zoom(scale: number) { const v = active.current; if (v) {
    if (!showroom && !spotlight) return zoomPortrait(v, scale < 1 ? 1/1.09 : 1.09);
    const offset = v.camera.position.clone().sub(v.controls.target);
    const distance = Math.min(20,Math.max(1.2,offset.length()*scale));
    v.camera.position.copy(v.controls.target).add(offset.setLength(distance)); v.controls.update(); v.render(0);
  } }
  function reset() { const v = active.current; if (v) { v.root.rotation.z = 0; v.controls.reset(); v.render(0); } }
  function toggle() { const next = !paused; pausePreference.current = next; setPaused(next); if (active.current) active.current.timeScale = next ? 0 : 1; syncAnimation.current?.(); }
  function toggleEffects(enabled: boolean) {
    effectPreference.current = enabled; setEffects(enabled);
    for (const mesh of effectMeshes.current) mesh.visible = enabled;
    active.current?.render(0);
  }
  function keys(event: KeyboardEvent) {
    if (event.key === "ArrowLeft") rotate(.24);
    else if (event.key === "ArrowRight") rotate(-.24);
    else if (["+","="].includes(event.key)) zoom(.85);
    else if (event.key === "-") zoom(1.15);
    else if (event.key === "0") reset();
    else return;
    event.preventDefault();
  }
  const ready = !!appearance && status === "ready";
  const savedAt = showroom || spotlight ? appearance?.preview?.savedAt : undefined;
  const showAppearanceNote = !spotlight && appearanceNote !== "" && (showroom || !!appearanceNote);
  const previewNote = (showroom || spotlight) && appearance?.preview?.base ? {
    es: "Modelo base con el equipo actual. El rostro, el pelo y las transfiguraciones pueden variar.",
    en: "Base model with current gear. Face, hair and transmogs may differ.",
    pt: "Modelo básico com o equipamento atual. Rosto, cabelo e transmogrificações podem variar.",
    ru: "Базовая модель с текущей экипировкой. Лицо, причёска и облики могут отличаться.",
    it: "Modello base con l’equipaggiamento attuale. Volto, capelli e trasmogrificazioni possono variare.",
    de: "Grundmodell mit aktueller Ausrüstung. Gesicht, Haare und Transmog können abweichen.",
    fr: "Modèle de base avec l’équipement actuel. Le visage, les cheveux et les transmogrifications peuvent varier.",
  }[language] : savedAt ? {
    es: "Equipo actual · Apariencia guardada el ",
    en: "Current gear · Appearance saved on ",
    pt: "Equipamento atual · Aparência salva em ",
    ru: "Текущая экипировка · Облик сохранён ",
    it: "Equipaggiamento attuale · Aspetto salvato il ",
    de: "Aktuelle Ausrüstung · Aussehen gespeichert am ",
    fr: "Équipement actuel · Apparence enregistrée le ",
  }[language] + new Date(savedAt).toLocaleString(language, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short" }) : "";
  return <section className={`${styles.viewer} ${spotlight ? styles.spotlight : showroom ? styles.showroom : styles.profile}`} aria-label={`${c.title}: ${name}`}>
    {!showroom && hasTransmogs && <div className={styles.portraitHeading}>
      <div className={styles.appearanceSwitch} role="group" aria-label={a.label}>
        <button onClick={() => setShowTransmog(true)} aria-pressed={showTransmog}>{a.transmog}<span>{transmogs!.length}</span></button>
        <button onClick={() => setShowTransmog(false)} aria-pressed={!showTransmog}>{a.original}</button>
      </div>
    </div>}
    {ready && coverage === "body" && <p className={styles.warning} role="status">{{
      es: "Solo se muestra el personaje. Faltan los modelos del equipo que lleva puesto.",
      en: "Only the character is shown. Models for the equipped items are unavailable.",
      pt: "Apenas o personagem aparece. Faltam os modelos dos itens equipados.",
      ru: "Показан только персонаж. Модели надетых предметов недоступны.",
      it: "È visibile solo il personaggio. Mancano i modelli degli oggetti equipaggiati.",
      de: "Nur der Charakter wird angezeigt. Die Modelle der angelegten Ausrüstung fehlen.",
      fr: "Seul le personnage est visible. Les modèles des objets équipés sont indisponibles.",
    }[language]}</p>}
    <div className={styles.stage}>
      <div className={styles.floor} aria-hidden="true"/>
      <div ref={container} className={styles.canvas} tabIndex={ready ? 0 : -1} role="group" aria-label={`${name}. ${c.keyboard}`} onKeyDown={keys}/>
      {!ready && <div className={styles.state} role="status">{status === "error" ? <WarningCircle size={34}/> : <Shield size={34} weight="duotone"/>}<p>{!appearance ? c.missing : status === "error" ? c.error : c.loading}</p>{appearance && status === "error" && <button onClick={() => setAttempt(n => n+1)}>{c.retry}</button>}{appearance && status === "loading" && <span className={styles.loadingLine}/>}</div>}
      {ready && (showroom || spotlight) && <p className={styles.hint}><span className={styles.mouseHint}>{c.hint}</span><span className={styles.touchHint}>{{ es: "Arrastra para girar · Ajusta el zoom con + y −", en: "Drag to rotate · Zoom with + and −", pt: "Arraste para girar · Use + e − para o zoom", ru: "Потяни, чтобы повернуть · Масштаб + и −", it: "Trascina per ruotare · Zoom con + e −", de: "Zum Drehen ziehen · Zoom mit + und −", fr: "Fais glisser pour tourner · Zoome avec + et −" }[language]}</span></p>}
    </div>
    {appearance && <div className={styles.toolbar}>
      <div className={styles.controls}>
        <button disabled={!ready} onClick={() => rotate(.3)} title={c.left} aria-label={c.left}><CaretLeft size={18}/></button>
        <button disabled={!ready} onClick={() => rotate(-.3)} title={c.right} aria-label={c.right}><CaretRight size={18}/></button>
        <span/>
        <button disabled={!ready} onClick={() => zoom(.85)} title={c.zoomIn} aria-label={c.zoomIn}><Plus size={18}/></button>
        <button disabled={!ready} onClick={() => zoom(1.15)} title={c.zoomOut} aria-label={c.zoomOut}><Minus size={18}/></button>
        <span/>
        <button disabled={!ready} onClick={toggle} title={paused ? c.play : c.pause} aria-label={paused ? c.play : c.pause} aria-pressed={paused}>{paused ? <Play size={18}/> : <Pause size={18}/>}</button>
        <button disabled={!ready} onClick={reset} title={c.reset} aria-label={c.reset}><ArrowClockwise size={18}/></button>
      </div>
      <div className={styles.options}>
        {showroom && hasTransmogs && <label className={styles.effectControl}>
          <input type="checkbox" checked={showTransmog} onChange={event => setShowTransmog(event.target.checked)}/>{a.transmog}
        </label>}
        <label className={styles.effectControl}><input type="checkbox" checked={effects} disabled={!ready} onChange={event => toggleEffects(event.target.checked)}/>{{ es: "Efectos visuales", en: "Visual effects", pt: "Efeitos visuais", ru: "Визуальные эффекты", it: "Effetti visivi", de: "Visuelle Effekte", fr: "Effets visuels" }[language]}</label>
      </div>
    </div>}
    {coverage === "partial" && <p className={styles.warning} role="status">{c.warning}</p>}
    {ready && (showroom || spotlight) && alternateTint && <p className={styles.note}>{{
      es: "Algunos tonos pueden variar respecto al juego.",
      en: "Some colors may look slightly different in game.",
      pt: "Alguns tons podem variar em relação ao jogo.",
      ru: "Некоторые оттенки могут отличаться от игровых.",
      it: "Alcune tonalità possono differire da quelle del gioco.",
      de: "Einige Farbtöne können im Spiel leicht abweichen.",
      fr: "Certaines couleurs peuvent varier légèrement en jeu.",
    }[language]}</p>}
    {ready && originalSlots.length > 0 && <p className={styles.warning} role="status">
      {({ es: "Piezas con apariencia original", en: "Original appearance", pt: "Peças com aparência original", ru: "Исходный облик", it: "Aspetto originale", de: "Ursprüngliches Aussehen", fr: "Apparence d’origine" })[language]} · {originalSlots.map(slot => armoryCopy[language].slots[slot]).join(", ")}
    </p>}
    {previewNote && <p className={styles.note}>{previewNote}</p>}
    {showAppearanceNote && <p className={styles.note}>{appearanceNote ?? (hasTransmogs && showTransmog ? `${a.applied}: ${transmogs!.length}. ${a.note}` : transmogs?.length === 0 ? a.none : a.base)}</p>}
  </section>;
}
