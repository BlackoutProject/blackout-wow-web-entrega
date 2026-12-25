"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowClockwise, CaretLeft, CaretRight, Cube, Minus, Pause, Play, Plus, WarningCircle } from "@phosphor-icons/react";
import type { Viewer } from "@roboto_/wotlk-viewer-core";
import type { Object3D } from "three";
import type { ArmoryAppearance, ArmoryTransmog } from "@/lib/armory/types";
import { appearanceWithTransmogs } from "@/lib/armory/transmog";
import { armoryCopy } from "@/lib/armory/copy";
import { readDisplayInfo } from "@/lib/armory/client-assets";
import { decodePreviewTexture, hasPreviewAsset, hasShirtTextures, readPreviewAsset } from "@/lib/armory/preview-assets";
import { includeFeet } from "@/lib/armory/model-parts";
import type { AppLanguage } from "@/i18n/settings";
import styles from "./CharacterViewer.module.css";

const copy = {
  es: { title: "Tu equipo, en 3D", subtitle: "MODELOS DEL CLIENTE DE BLACKOUT", hint: "Arrastra para girar · Rueda para acercar", loading: "Cargando modelo y texturas…", error: "No se ha podido cargar el modelo 3D.", missing: "La apariencia 3D de este personaje todavía no está disponible.", retry: "Reintentar", reset: "Centrar personaje", left: "Girar a la izquierda", right: "Girar a la derecha", zoomIn: "Acercar", zoomOut: "Alejar", pause: "Pausar animación", play: "Reproducir animación", keyboard: "Usa las flechas para girar, + y − para acercar o alejar y 0 para centrar.", warning: "Faltan algunos recursos del cliente. La vista puede estar incompleta." },
  en: { title: "Your equipment, in 3D", subtitle: "BLACKOUT CLIENT MODELS", hint: "Drag to rotate · Scroll to zoom", loading: "Loading model and textures…", error: "The 3D model could not be loaded.", missing: "This character's 3D appearance is not available yet.", retry: "Try again", reset: "Center character", left: "Rotate left", right: "Rotate right", zoomIn: "Zoom in", zoomOut: "Zoom out", pause: "Pause animation", play: "Play animation", keyboard: "Use the arrow keys to rotate, + and − to zoom, and 0 to center.", warning: "Some client assets are missing. The view may be incomplete." },
  pt: { title: "Seu equipamento em 3D", subtitle: "MODELOS DO CLIENTE BLACKOUT", hint: "Arraste para girar · Role para aproximar", loading: "Carregando modelo e texturas…", error: "Não foi possível carregar o modelo 3D.", missing: "A aparência 3D deste personagem ainda não está disponível.", retry: "Tentar novamente", reset: "Centralizar personagem", left: "Girar à esquerda", right: "Girar à direita", zoomIn: "Aproximar", zoomOut: "Afastar", pause: "Pausar animação", play: "Reproduzir animação", keyboard: "Use as setas para girar, + e − para aproximar ou afastar e 0 para centralizar.", warning: "Faltam alguns recursos do cliente. A visualização pode estar incompleta." },
  ru: { title: "Твоя экипировка в 3D", subtitle: "МОДЕЛИ КЛИЕНТА BLACKOUT", hint: "Вращай мышью · Масштабируй колесом", loading: "Загрузка модели и текстур…", error: "Не удалось загрузить модель.", missing: "Для этого персонажа пока нет модели.", retry: "Повторить", reset: "По центру", left: "Влево", right: "Вправо", zoomIn: "Приблизить", zoomOut: "Отдалить", pause: "Приостановить анимацию", play: "Включить анимацию", keyboard: "Стрелки поворачивают модель, + и − меняют масштаб, 0 возвращает её в центр.", warning: "Не хватает некоторых файлов клиента. Модель может отображаться не полностью." },
  it: { title: "Il tuo equipaggiamento in 3D", subtitle: "MODELLI DEL CLIENT BLACKOUT", hint: "Trascina per ruotare · Scorri per lo zoom", loading: "Caricamento modello e texture…", error: "Impossibile caricare il modello 3D.", missing: "Modello non ancora disponibile.", retry: "Riprova", reset: "Centra personaggio", left: "Ruota a sinistra", right: "Ruota a destra", zoomIn: "Avvicina", zoomOut: "Allontana", pause: "Pausa animazione", play: "Avvia animazione", keyboard: "Usa le frecce per ruotare, + e − per lo zoom e 0 per centrare.", warning: "Mancano alcuni file del client. Il modello potrebbe essere incompleto." },
  de: { title: "Deine Ausrüstung in 3D", subtitle: "MODELLE DES BLACKOUT-CLIENTS", hint: "Ziehen zum Drehen · Scrollen zum Zoomen", loading: "Modell und Texturen werden geladen…", error: "3D-Modell konnte nicht geladen werden.", missing: "Für diesen Charakter ist noch kein Modell verfügbar.", retry: "Erneut versuchen", reset: "Charakter zentrieren", left: "Nach links drehen", right: "Nach rechts drehen", zoomIn: "Vergrößern", zoomOut: "Verkleinern", pause: "Animation pausieren", play: "Animation starten", keyboard: "Drehe das Modell mit den Pfeiltasten, zoome mit + und − und zentriere es mit 0.", warning: "Einige Clientdateien fehlen. Das Modell wird möglicherweise unvollständig angezeigt." },
};

const appearanceCopy = {
  es: { transmog: "Transfiguración", original: "Equipo original", label: "Apariencia del personaje", applied: "Apariencias aplicadas", note: "Los atributos corresponden siempre al equipo real.", base: "Se muestra la apariencia del equipo original.", none: "Sin transfiguraciones aplicadas." },
  en: { transmog: "Transmogrification", original: "Original gear", label: "Character appearance", applied: "Applied appearances", note: "Attributes always belong to the equipped items.", base: "Showing the original equipment appearance.", none: "No transmogrifications applied." },
  pt: { transmog: "Transmogrificação", original: "Equipamento original", label: "Aparência do personagem", applied: "Aparências aplicadas", note: "Os atributos sempre correspondem ao equipamento real.", base: "Exibindo a aparência do equipamento original.", none: "Sem transmogrificações aplicadas." },
  ru: { transmog: "Трансмогрификация", original: "Исходное снаряжение", label: "Облик персонажа", applied: "Применённые облики", note: "Показаны характеристики надетых вещей.", base: "Показан исходный вид экипировки.", none: "Трансмогрификация не применена." },
  it: { transmog: "Trasmogrificazione", original: "Equipaggiamento originale", label: "Aspetto del personaggio", applied: "Aspetti applicati", note: "Le statistiche si riferiscono agli oggetti equipaggiati.", base: "Aspetto originale dell’equipaggiamento.", none: "Nessuna trasmogrificazione applicata." },
  de: { transmog: "Transmogrifikation", original: "Originalausrüstung", label: "Charakteransicht", applied: "Angewandte Vorlagen", note: "Die Werte beziehen sich auf die angelegten Gegenstände.", base: "Die Originalausrüstung wird angezeigt.", none: "Keine Transmogrifikation aktiv." },
};

// The client bounds describe the body alone. Measure the opaque silhouette
// once when the outfit is built, including boots, shoulders and both hands.
function frameOutfit(viewer: Viewer) {
  const { camera, controls } = viewer;
  viewer.frame(1.85);
  viewer.render(0);
  const gl = viewer.renderer.getContext();
  const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
  if (!w || !h || w * h > 4_000_000) return;
  const pixels = new Uint8Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  let bottom = h, top = 0, width = 0;
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      if (pixels[4 * (y * w + x) + 3] < 96) continue;
      bottom = Math.min(bottom, y);
      top = Math.max(top, y);
      width = Math.max(width, Math.abs(2 * x - w));
    }
  }
  if (top <= bottom) return;
  const direction = camera.position.clone().sub(controls.target);
  const height = 2 * direction.length() * Math.tan(camera.fov * Math.PI / 360);
  const up = camera.position.clone().set(0, 1, 0).applyQuaternion(camera.quaternion);
  controls.target.addScaledVector(up, ((bottom + top) / (2 * h) - .5) * height);
  const scale = Math.max(.65, (top - bottom) / h / .80, width / w / .76);
  camera.position.copy(controls.target).addScaledVector(direction, scale);
  controls.update();
}

// The viewer frames the body, excluding the equipment. Leave horizontal room
// to rotate bulky outfits in portrait layouts, keeping the player's zoom.
function fitPortrait(viewer: Viewer, previousScale: number) {
  const scale = Math.max(1, Math.min(1.38, 1 / viewer.camera.aspect));
  if (scale !== previousScale) {
    const { controls, camera } = viewer;
    const ratio = scale / previousScale;
    camera.position.sub(controls.target).multiplyScalar(ratio).add(controls.target);
    controls.position0.sub(controls.target0).multiplyScalar(ratio).add(controls.target0);
    controls.update();
  }
  return scale;
}

export default function CharacterViewer({ appearance, transmogs, name, language, appearanceNote, showroom = false }: { appearance?: ArmoryAppearance | null; transmogs?: ArmoryTransmog[] | null; name: string; language: AppLanguage; appearanceNote?: string; showroom?: boolean }) {
  const c = copy[language];
  const a = appearanceCopy[language];
  const container = useRef<HTMLDivElement>(null);
  const active = useRef<Viewer | null>(null);
  const effectMeshes = useRef<Object3D[]>([]);
  const effectPreference = useRef(false);
  const [effects, setEffects] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [partial, setPartial] = useState(false);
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
    let resizeFrame = 0, portraitScale = 1;
    let resizeObserver: ResizeObserver | null = null;
    const abort = new AbortController();
    const missing = new Set<string>();
    const textureProbes = new Map<string, { variants: Set<string>; found: boolean }>();
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    pausePreference.current ??= motion.matches;
    setStatus("loading"); setPartial(false); setOriginalSlots([]); setPaused(pausePreference.current);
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
    const renderStill = () => { if (pausePreference.current) draw(); };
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
      const { Viewer: WowViewer, AssetManager, CharacterBuilder, GameData, FileNotFoundError, AnimationId, M2Instance, ITEM_TEXTURE_SLOTS, EquipmentSlot } = await import("@roboto_/wotlk-viewer-core");
      if (disposed) return;
      // Retain the last frame while paused or backgrounded. The context must
      // be configured before Three.js first opens the canvas.
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("webgl2", { alpha: true, antialias: true, preserveDrawingBuffer: true });
      if (!context) throw Error("webgl_unavailable");
      element.append(canvas);
      // Scrolling the catalog past the preview must not zoom and crop the model.
      if (showroom) canvas.addEventListener("wheel", event => event.stopImmediatePropagation(), {capture:true, passive:true});
      viewer = new WowViewer({ canvas, background: null, antialias: true });
      viewer.stop();
      viewer.canvas.addEventListener("webglcontextlost", contextLost);
      viewer.canvas.addEventListener("webglcontextrestored", contextRestored);
      // Resizing the drawing buffer clears it, even when animations are paused.
      resizeObserver = new ResizeObserver(() => {
        cancelAnimationFrame(resizeFrame);
        resizeFrame = requestAnimationFrame(() => {
          if (!viewer || disposed || !modelReady || lost) return;
          portraitScale = fitPortrait(viewer, portraitScale);
          draw();
        });
      });
      resizeObserver.observe(element);
      active.current = viewer;
      viewer.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      viewer.controls.addEventListener("change", renderStill);
      viewer.controls.enablePan = false;
      viewer.controls.minPolarAngle = Math.PI * .18;
      viewer.controls.maxPolarAngle = Math.PI * .83;
      viewer.timeScale = pausePreference.current ? 0 : 1;
      const assets = new AssetManager({
        async readFile(file) {
          if (file.replace(/\\/g,"/").toLowerCase() === "dbfilesclient/itemdisplayinfo.dbc") return readDisplayInfo(abort.signal);
          const bytes = await readPreviewAsset(file, abort.signal);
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
      const textures = new Map<string, ReturnType<typeof decodePreviewTexture>>();
      assets.loadBlp = file => {
        const key = file.toLowerCase().replaceAll("\\", "/");
        if (!textures.has(key)) textures.set(key, assets.readFile(file).then(decodePreviewTexture));
        return textures.get(key)!;
      };
      const data = new GameData(assets);
      const [original, changes] = JSON.parse(appearanceKey) as [ArmoryAppearance, ArmoryTransmog[]];
      const displays = await data.itemDisplayInfo();
      if (disposed) return;
      const fallback: number[] = [];
      const shirt = changes.find(change => change.slot === EquipmentSlot.Shirt);
      const cosmetic = shirt && displays.get(shirt.displayId);
      let missingShirt: number | undefined;
      if (cosmetic && !await hasShirtTextures(cosmetic.textures, original.gender, ITEM_TEXTURE_SLOTS, abort.signal)) {
        const equipped = original.items.find(item => item.slot === EquipmentSlot.Shirt);
        const base = equipped && displays.get(equipped.displayId);
        if (base && await hasShirtTextures(base.textures, original.gender, ITEM_TEXTURE_SLOTS, abort.signal)) missingShirt = cosmetic.id;
      }
      if (disposed) return;
      const app = appearanceWithTransmogs(original, changes, displayId => displays.has(displayId) && displayId !== missingShirt, fallback);
      setOriginalSlots(fallback);
      for (const item of app.items) if (![1,10,11,12,13].includes(item.slot) && !displays.has(item.displayId)) missing.add(`display:${item.displayId}`);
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
      if (showroom) frameOutfit(viewer);
      else viewer.frame(1.4);
      viewer.controls.saveState();
      portraitScale = showroom ? Math.max(1, Math.min(1.38, 1 / viewer.camera.aspect)) : fitPortrait(viewer, 1);
      modelReady = true;
      updateVisibility();
      if (!modelReady) return;
      setPartial(missing.size > 0 || !!app.preview?.incomplete);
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
      element.replaceChildren();
    };
  }, [appearanceKey,attempt,showroom,near]);

  function rotate(amount: number) { const v = active.current; if (v) { v.root.rotation.z += amount; v.render(0); } }
  function zoom(scale: number) { const v = active.current; if (v) {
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
  const savedAt = appearance?.preview?.savedAt;
  const previewNote = appearance?.preview?.base ? {
    es: "Modelo base con el equipo actual. El rostro, el pelo y las transfiguraciones pueden variar.",
    en: "Base model with current gear. Face, hair and transmogs may differ.",
    pt: "Modelo básico com o equipamento atual. Rosto, cabelo e transmogrificações podem variar.",
    ru: "Базовая модель с текущей экипировкой. Лицо, причёска и облики могут отличаться.",
    it: "Modello base con l’equipaggiamento attuale. Volto, capelli e trasmogrificazioni possono variare.",
    de: "Grundmodell mit aktueller Ausrüstung. Gesicht, Haare und Transmog können abweichen.",
  }[language] : savedAt ? {
    es: "Equipo actual · Apariencia guardada el ",
    en: "Current gear · Appearance saved on ",
    pt: "Equipamento atual · Aparência salva em ",
    ru: "Текущая экипировка · Облик сохранён ",
    it: "Equipaggiamento attuale · Aspetto salvato il ",
    de: "Aktuelle Ausrüstung · Aussehen gespeichert am ",
  }[language] + new Date(savedAt).toLocaleString(language, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short" }) : "";
  return <section className={`${styles.viewer} ${showroom ? styles.showroom : ""}`} aria-label={`${c.title}: ${name}`}>
    {!showroom && <header><span>{c.subtitle}</span><h2>{c.title}</h2></header>}
    {hasTransmogs && <div className={styles.appearanceSwitch} role="group" aria-label={a.label}>
      <button onClick={() => setShowTransmog(true)} aria-pressed={showTransmog}>{a.transmog}<span>{transmogs!.length}</span></button>
      <button onClick={() => setShowTransmog(false)} aria-pressed={!showTransmog}>{a.original}</button>
    </div>}
    <div className={styles.stage}>
      <div className={styles.floor} aria-hidden="true"/>
      <div ref={container} className={styles.canvas} tabIndex={ready ? 0 : -1} role="group" aria-label={`${name}. ${c.keyboard}`} onKeyDown={keys}/>
      {!ready && <div className={styles.state} role="status">{status === "error" ? <WarningCircle size={34}/> : <Cube size={34} weight="duotone"/>}<p>{!appearance ? c.missing : status === "error" ? c.error : c.loading}</p>{appearance && status === "error" && <button onClick={() => setAttempt(n => n+1)}>{c.retry}</button>}{appearance && status === "loading" && <span className={styles.loadingLine}/>}</div>}
      {ready && <p className={styles.hint}><span className={styles.mouseHint}>{c.hint}</span><span className={styles.touchHint}>{{ es: "Arrastra para girar · Ajusta el zoom con + y −", en: "Drag to rotate · Zoom with + and −", pt: "Arraste para girar · Use + e − para o zoom", ru: "Потяни, чтобы повернуть · Масштаб + и −", it: "Trascina per ruotare · Zoom con + e −", de: "Zum Drehen ziehen · Zoom mit + und −" }[language]}</span></p>}
    </div>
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
    <label className={styles.effectControl}><input type="checkbox" checked={effects} disabled={!ready} onChange={event => toggleEffects(event.target.checked)}/>{{ es: "Efectos visuales", en: "Visual effects", pt: "Efeitos visuais", ru: "Визуальные эффекты", it: "Effetti visivi", de: "Visuelle Effekte" }[language]}</label>
    {partial && <p className={styles.warning} role="status">{c.warning}</p>}
    {ready && originalSlots.length > 0 && <p className={styles.warning} role="status">
      {({ es: "La vista 3D usa la apariencia original de estas piezas", en: "The 3D preview uses the original appearance for", pt: "O modelo 3D usa a aparência original destas peças", ru: "В 3D показан исходный вид этих предметов", it: "L’anteprima 3D mostra l’aspetto originale di", de: "Die Vorschau zeigt das ursprüngliche Aussehen für" })[language]} · {originalSlots.map(slot => armoryCopy[language].slots[slot]).join(", ")}
    </p>}
    {previewNote && <p className={styles.note}>{previewNote}</p>}
    <p className={styles.note}>{appearanceNote ?? (hasTransmogs && showTransmog ? `${a.applied}: ${transmogs!.length}. ${a.note}` : transmogs?.length === 0 ? a.none : a.base)}</p>
  </section>;
}
