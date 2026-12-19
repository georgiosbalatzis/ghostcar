import { useEffect, useRef, useMemo } from "react";
import { getSmoothPathPointCount, smoothPath } from "../domain/trackPath.js";
import { parseCam } from "../scene/cameraModes.js";
import { createAdaptiveQualityController } from "../scene/adaptiveQuality.js";
import { buildCars, createCarState } from "../scene/buildCars.js";
import { createDriverPath } from "../scene/carPose.js";
import { buildRacingLines } from "../scene/buildLines.js";
import { buildEnvironment } from "../scene/buildEnvironment.js";
import { buildTrack } from "../scene/buildTrack.js";
import {
  attachRendererResize,
  createSceneRenderer,
  formatSceneError,
  getSceneSupportError,
} from "../scene/createRenderer.js";
import { createCameraRig } from "../scene/cameraRig.js";
import { createLabels } from "../scene/labels.js";
import { startSceneRenderLoop } from "../scene/renderLoop.js";
import { createWorldFrame } from "../scene/world.js";

const EMPTY = {};

const SLOTS = 4;

/**
 * The stage model includes position clock offsets. Geometry changes rebuild the scene.
 * Visual settings update in place to preserve the renderer and its context.
 */
export default function useScene(
  ref,
  {
    model,
    progRef,
    playRef,
    speedRef,
    cam,
    focus,
    fitSignal,
    vizMode,
    dominance,
    sectors = [],
    lines = false,
    isDark,
    relief = 1,
    onError,
    onHint,
    onPickDriver,
    onFocusSlot,
    onReady,
    labelsRef,
    ariaLabel,
  }
) {
  const R = useRef({});
  const drivers = Array.from({ length: SLOTS }, (_, index) => model.drivers[index] || EMPTY);
  const trackPath = model.trackPath;
  const circuitFlip = model.circuitFlip;
  const timingRef = useRef(null);
  timingRef.current = { duration: model.duration, pathTimes: model.drivers.map((driver) => driver.pathTimes) };
  const cmRef = useRef(cam);
  const focusRef = useRef(focus);
  focusRef.current = focus;
  const callbacksRef = useRef({});
  callbacksRef.current = { onHint, onPick: onPickDriver, onFocusSlot, onReady };
  const smoothPointCount = useMemo(
    () => getSmoothPathPointCount(typeof window !== "undefined" ? window.innerWidth < 768 : false),
    []
  );
  // Use the first driver's lap as the reference for a shared frame in metres with real elevation.
  const [raw1, raw2, raw3, raw4] = drivers.map((driver) => driver.path);
  const frame = useMemo(() => createWorldFrame(raw1, { flip: circuitFlip, relief }), [raw1, circuitFlip, relief]);
  const worldPath = (raw) => (raw ? smoothPath(raw.map(frame.toWorld), smoothPointCount) : null);
  const n1 = useMemo(() => worldPath(raw1), [raw1, frame, smoothPointCount]); // eslint-disable-line react-hooks/exhaustive-deps
  const n2 = useMemo(() => worldPath(raw2), [raw2, frame, smoothPointCount]); // eslint-disable-line react-hooks/exhaustive-deps
  const n3 = useMemo(() => worldPath(raw3), [raw3, frame, smoothPointCount]); // eslint-disable-line react-hooks/exhaustive-deps
  const n4 = useMemo(() => worldPath(raw4), [raw4, frame, smoothPointCount]); // eslint-disable-line react-hooks/exhaustive-deps
  const telData1 = drivers[0].tel;
  const telTimes1 = drivers[0].telTimes;
  const style = drivers.map((driver) => ({ color: driver.color, label: driver.label || "" }));
  const styleKey = JSON.stringify(style);
  const liveRef = useRef({});
  liveRef.current = {
    isDark,
    vizMode,
    lines,
    sectors,
    vizData: {
      dominance,
      colours: Object.fromEntries(model.drivers.map((driver) => [driver.slot, driver.color])),
      tel: telData1,
      telTimes: telTimes1,
    },
    frame,
    referenceTimes: drivers[0].pathTimes,
    style,
    slots: model.drivers.map((driver) => driver.slot),
    ariaLabel,
  };

  useEffect(() => {
    const el = ref.current;
    if (!el || !trackPath || trackPath.length < 10) {
      onError?.("");
      return;
    }

    const supportError = getSceneSupportError();
    if (supportError) {
      onError?.(supportError);
      return;
    }

    let rendererContext;
    let renderLoopCleanup = null;
    let resizeCleanup = null;
    let ren;
    let de;
    let scene;
    let camera;
    let devHook = null;
    let contextLost = false;
    let active = true;
    let debugTimer = 0;
    // Free builder-owned resources before disposing the scene graph and renderer.
    const parts = [];

    const clearRenderer = () => {
      if (R.current.fr) cancelAnimationFrame(R.current.fr);
      R.current.fr = null;
      renderLoopCleanup?.();
      renderLoopCleanup = null;
      resizeCleanup?.();
      resizeCleanup = null;
      if (devHook && window.__ghostcar3d === devHook) delete window.__ghostcar3d;
      devHook = null;
      clearInterval(debugTimer);
      parts.forEach((part) => part.dispose?.());
      R.current.lineSet?.dispose();
      rendererContext?.dispose();
      rendererContext = null;
      scene = null;
      ren = null;
      de = null;
      camera = null;
      R.current = {};
    };

    const fail = (error) => {
      console.error("[3D scene]", error);
      clearRenderer();
      onError?.(formatSceneError(error));
    };

    try {
      const live = liveRef.current;
      rendererContext = createSceneRenderer({
        container: el,
        isDark: live.isDark,
        onContextLost: () => {
          contextLost = true;
          fail("Το WebGL context χάθηκε. Κάνε ανανέωση ή ενεργοποίησε hardware acceleration.");
        },
      });
      ({ scene, camera, renderer: ren, canvas: de } = rendererContext);
      const {
        isMob,
        isBandwidthSaving,
        isMemoryConstrained,
        isLowDetail,
        initialPixelRatio,
        theme: T,
      } = rendererContext;
      onError?.("");

      const environment = buildEnvironment({
        scene,
        renderer: ren,
        isDark: live.isDark,
        bounds: live.frame.bounds,
        groundY: live.frame.groundY,
      });

      parts.push(environment);
      const track = buildTrack({
        scene,
        reference: { points: drivers[0].path.map(live.frame.toWorld), times: live.referenceTimes },
        groundY: live.frame.groundY,
        theme: T,
        isMob,
      });
      track.setViz(live.vizMode, live.vizData);

      parts.push(track);
      const carSet = buildCars({
        scene,
        drivers: live.style.map((driver, index) => ({ ...driver, path: drivers[index].path })),
        isLowDetail,
        isDark: live.isDark,
        isMob,
        resolution: { width: el.clientWidth || 1, height: el.clientHeight || 1 },
        isActive: () => active,
        isContextLost: () => contextLost,
      });
      parts.push(carSet);
      const { cars, tails } = carSet;

      R.current = {
        scene,
        camera,
        ren,
        cars,
        tails,
        paths: [n1, n2, n3, n4],
        driverPaths: [n1, n2, n3, n4].map((path) => (path?.length >= 2 ? createDriverPath(path) : null)),
        centreline: track.centreline,
        carStates: cars.map(() => createCarState()),
        curve: track.curve,
        world: live.frame.bounds,
        fr: null,
        _dirty: true,
        _rendered: false,
        _modelSettled: false,
        api: {
          setTheme(dark) {
            const next = rendererContext.applyTheme(dark);
            environment.applyTheme(dark);
            track.applyTheme(next);
            carSet.restyle(liveRef.current.style, dark);
          },
          setStyle(dark) {
            carSet.restyle(liveRef.current.style, dark);
            R.current.lineSet?.restyle(liveRef.current.style.map((driver) => driver.color));
          },
          setViz: track.setViz,
          // Fade the centre band in Chase, Onboard and TV, where it could otherwise fill the frame.
          setCamera(mode) {
            const { family } = parseCam(mode);
            track.band.material.opacity = family === "orbit" || family === "top" ? 1 : 0.5;
          },
          setQuality(tier) {
            environment.setDetail(tier === 0);
            R.current.quality = tier;
          },
          setSectors(fractions) {
            R.current.labels?.setSectors(track.setSectors(fractions));
          },
          // Racing lines are built the first time they are switched on.
          setLines(on) {
            const state = R.current;
            if (on && !state.lineSet) {
              state.lineSet = buildRacingLines({
                scene,
                driverPaths: state.driverPaths,
                centreline: track.centreline,
                colours: liveRef.current.style.map((driver) => driver.color),
                resolution: { width: el.clientWidth || 1, height: el.clientHeight || 1 },
              });
            }
            state.lineSet?.setVisible(on);
          },
        },
      };
      carSet.settled.then(() => {
        if (!active) return;
        R.current._modelSettled = true;
        R.current._dirty = true;
      });

      const rig = createCameraRig({
        camera,
        canvas: de,
        fog: scene.fog,
        world: live.frame.bounds,
        groundY: live.frame.groundY,
        centreline: track.centreline,
        cars,
        onFovChange: () => {
          R.current._dirty = true;
        },
        onHint: (kind) => callbacksRef.current.onHint?.(kind),
        onPick: (slot) => callbacksRef.current.onPick?.(slot),
        onFocusSlot: (slot) => callbacksRef.current.onFocusSlot?.(slot),
        onFocusSlot: (slot) => callbacksRef.current.onFocusSlot?.(slot),
      });
      R.current.api.fit = rig.fit;
      // The canvas description is for assistive technology. Driver labels are DOM overlays.
      if (live.lines) R.current.api.setLines(true);
      R.current.labels = createLabels({ layer: labelsRef?.current, camera, cars });
      R.current.api.setSectors(live.sectors);
      R.current.api.setCamera(cmRef.current);
      R.current.onFirstFrame = () => callbacksRef.current.onReady?.();
      de.setAttribute("role", "img");
      de.setAttribute("aria-label", live.ariaLabel || "");

      R.current._progRef = progRef;
      R.current._timingRef = timingRef;
      R.current._playRef = playRef;
      R.current._speedRef = speedRef;

      // Use ?debug3d=1 to log frame cost every five seconds.
      if (new URLSearchParams(window.location.search).has("debug3d")) {
        debugTimer = setInterval(() => {
          const { calls, triangles } = ren.info.render;
          console.info(`[3D] ${calls} draw calls, ${triangles} triangles`);
        }, 5000);
      }

      // Expose the scene hook in dev builds and browser automation for tests and captures.
      if (import.meta.env.DEV || navigator.webdriver) {
        const project = (slot) => {
          const car = cars[liveRef.current.slots.indexOf(slot)];
          if (!car) return null;
          const point = car.position.clone().project(camera);
          return { x: (point.x * 0.5 + 0.5) * el.clientWidth, y: (-point.y * 0.5 + 0.5) * el.clientHeight };
        };
        devHook = {
          get ready() {
            return !!(R.current._rendered && R.current._modelSettled);
          },
          camera,
          controls: rig.controls,
          rig,
          world: live.frame.bounds,
          start: track.start,
          band: track.band,
          tails,
          setQuality: (tier) => R.current.api?.setQuality(tier),
          loseContext: () => ren?.forceContextLoss(),
          cars,
          info: () => ren?.info,
          project,
        };
        window.__ghostcar3d = devHook;
      }

      const adaptiveQuality = createAdaptiveQualityController({
        renderer: ren,
        container: el,
        getSceneState: () => R.current,
        initialPixelRatio,
        isMob,
        isMemoryConstrained,
        isBandwidthSaving,
        isContextLost: () => contextLost,
      });

      renderLoopCleanup = startSceneRenderLoop({
        sceneStateRef: R,
        renderer: ren,
        scene,
        camera,
        trackPath,
        cameraModeRef: cmRef,
        focusRef,
        rig,
        adaptiveQuality,
        isMob,
        isContextLost: () => contextLost,
        onRenderError: (error) => {
          contextLost = true;
          fail(error);
        },
      });

      resizeCleanup = attachRendererResize({
        container: el,
        camera,
        renderer: ren,
        isContextLost: () => contextLost,
        onResize: () => {
          rig.resize();
          carSet.setResolution(el.clientWidth, el.clientHeight);
          R.current.lineSet?.setResolution(el.clientWidth, el.clientHeight);
          R.current._dirty = true;
        },
      });
      return () => {
        active = false;
        renderLoopCleanup?.();
        renderLoopCleanup = null;
        resizeCleanup?.();
        resizeCleanup = null;
        rig.dispose();
        clearRenderer();
      };
    } catch (error) {
      fail(error);
      return;
    }
    // Rebuild only when geometry changes. Other effects update the scene in place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, trackPath, raw1, raw2, raw3, raw4, n1, n2, n3, n4, onError, progRef, playRef, speedRef]);

  // Live scene updates
  useEffect(() => {
    R.current.api?.setTheme(isDark);
    R.current._dirty = true;
  }, [isDark]);
  useEffect(() => {
    R.current.api?.setStyle(liveRef.current.isDark);
    R.current._dirty = true;
  }, [styleKey]);
  useEffect(() => {
    R.current.api?.setViz(vizMode, liveRef.current.vizData);
    R.current._dirty = true;
  }, [vizMode, dominance, telData1, telTimes1, styleKey]);
  useEffect(() => {
    R.current.api?.setSectors(sectors);
    R.current._dirty = true;
  }, [sectors]);
  useEffect(() => {
    R.current.api?.setLines(lines);
    R.current._dirty = true;
  }, [lines]);
  useEffect(() => {
    R.current.ren?.domElement.setAttribute("aria-label", ariaLabel || "");
  }, [ariaLabel]);
  useEffect(() => {
    R.current.api?.fit?.();
    R.current._dirty = true;
  }, [fitSignal]);
  useEffect(() => {
    cmRef.current = cam;
    R.current.api?.setCamera(cam);
    R.current._dirty = true;
  }, [cam]);
  useEffect(() => {
    R.current._speedRef = speedRef;
    R.current._dirty = true;
  }, [speedRef]);
}
