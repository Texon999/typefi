"use client";

import { useEffect, useMemo, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import type { PhraseCategory, TypingVisualEvents } from "@/types";
import { gradeShader } from "./sky/shaders";
import { Sky, CameraRig } from "./sky/Sky";
import { SkyDirector } from "./sky/SkyDirector";

interface SkyCanvasProps {
  category: PhraseCategory;
  speed: number;
  events: TypingVisualEvents;
  text: string;
  caretPoint: RefObject<{ x: number; y: number }>;
  staticMode?: boolean;
}

/** Resolución de trabajo: cada píxel del cielo ocupa algo más de un píxel CSS. */
const PIXEL_RATIO = 0.6;

function PostFx({ director, staticMode }: { director: SkyDirector; staticMode: boolean }) {
  const { gl, scene, camera, size } = useThree();
  const composer = useMemo(() => {
    const instance = new EffectComposer(gl);
    instance.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(size.width, size.height), 0.55, 0.22, 0.55);
    instance.addPass(bloom);
    const grade = new ShaderPass(gradeShader);
    instance.addPass(grade);
    instance.addPass(new OutputPass());
    return { instance, bloom, grade };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, camera]);

  useEffect(() => {
    composer.instance.setPixelRatio(gl.getPixelRatio());
    composer.instance.setSize(size.width, size.height);
    (composer.grade.uniforms.uRes.value as THREE.Vector2).set(size.width, size.height);
  }, [composer, gl, size]);

  useEffect(() => () => composer.instance.dispose(), [composer]);

  useFrame((state) => {
    composer.grade.uniforms.uFlash.value = director.state.flash;
    (composer.grade.uniforms.uFlashCenter.value as THREE.Vector2).set(director.state.flashX, director.state.flashY);
    composer.grade.uniforms.uTime.value = state.clock.elapsedTime;
    composer.instance.render();
    void staticMode;
  }, 1);

  return null;
}

export default function SkyCanvas({ category, speed, events, text, caretPoint, staticMode = false }: SkyCanvasProps) {
  const director = useMemo(() => new SkyDirector(), []);

  useEffect(() => () => director.dispose(), [director]);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") {
      (window as unknown as { __sky?: SkyDirector }).__sky = director;
    }
  }, [director]);

  return (
    <Canvas
      orthographic
      flat
      camera={{ position: [0, 0, 40], near: -200, far: 200, zoom: 1 }}
      dpr={PIXEL_RATIO}
      gl={{ antialias: false, alpha: false, powerPreference: "high-performance" }}
      frameloop={staticMode ? "demand" : "always"}
    >
      <CameraRig />
      <Sky
        director={director}
        category={category}
        speed={speed}
        events={events}
        text={text}
        caretPoint={caretPoint}
        staticMode={staticMode}
      />
      <PostFx director={director} staticMode={staticMode} />
    </Canvas>
  );
}
