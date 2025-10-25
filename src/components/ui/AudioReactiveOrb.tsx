"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

interface AudioReactiveOrbProps {
  companion: "Omniscience" | "Eddie" | "Luna";
  audioSource: MediaStream | HTMLAudioElement | null;
  isPlaying: boolean;
}

// Vertex shader for noise-based displacement
const vertexShader = `
  uniform float u_time;
  varying vec3 vPosition;
  varying vec3 vNormal;
  varying vec3 vWorldPosition;

  vec3 mod289(vec3 x)
  {
    return x - floor(x * (1.0 / 289.0)) * 289.0;
  }
  
  vec4 mod289(vec4 x)
  {
    return x - floor(x * (1.0 / 289.0)) * 289.0;
  }
  
  vec4 permute(vec4 x)
  {
    return mod289(((x*34.0)+10.0)*x);
  }
  
  vec4 taylorInvSqrt(vec4 r)
  {
    return 1.79284291400159 - 0.85373472095314 * r;
  }
  
  vec3 fade(vec3 t) {
    return t*t*t*(t*(t*6.0-15.0)+10.0);
  }

  // Classic Perlin noise, periodic variant
  float pnoise(vec3 P, vec3 rep)
  {
    vec3 Pi0 = mod(floor(P), rep); // Integer part, modulo period
    vec3 Pi1 = mod(Pi0 + vec3(1.0), rep); // Integer part + 1, mod period
    Pi0 = mod289(Pi0);
    Pi1 = mod289(Pi1);
    vec3 Pf0 = fract(P); // Fractional part for interpolation
    vec3 Pf1 = Pf0 - vec3(1.0); // Fractional part - 1.0
    vec4 ix = vec4(Pi0.x, Pi1.x, Pi0.x, Pi1.x);
    vec4 iy = vec4(Pi0.yy, Pi1.yy);
    vec4 iz0 = Pi0.zzzz;
    vec4 iz1 = Pi1.zzzz;

    vec4 ixy = permute(permute(ix) + iy);
    vec4 ixy0 = permute(ixy + iz0);
    vec4 ixy1 = permute(ixy + iz1);

    vec4 gx0 = ixy0 * (1.0 / 7.0);
    vec4 gy0 = fract(floor(gx0) * (1.0 / 7.0)) - 0.5;
    gx0 = fract(gx0);
    vec4 gz0 = vec4(0.5) - abs(gx0) - abs(gy0);
    vec4 sz0 = step(gz0, vec4(0.0));
    gx0 -= sz0 * (step(0.0, gx0) - 0.5);
    gy0 -= sz0 * (step(0.0, gy0) - 0.5);

    vec4 gx1 = ixy1 * (1.0 / 7.0);
    vec4 gy1 = fract(floor(gx1) * (1.0 / 7.0)) - 0.5;
    gx1 = fract(gx1);
    vec4 gz1 = vec4(0.5) - abs(gx1) - abs(gy1);
    vec4 sz1 = step(gz1, vec4(0.0));
    gx1 -= sz1 * (step(0.0, gx1) - 0.5);
    gy1 -= sz1 * (step(0.0, gy1) - 0.5);

    vec3 g000 = vec3(gx0.x,gy0.x,gz0.x);
    vec3 g100 = vec3(gx0.y,gy0.y,gz0.y);
    vec3 g010 = vec3(gx0.z,gy0.z,gz0.z);
    vec3 g110 = vec3(gx0.w,gy0.w,gz0.w);
    vec3 g001 = vec3(gx1.x,gy1.x,gz1.x);
    vec3 g101 = vec3(gx1.y,gy1.y,gz1.y);
    vec3 g011 = vec3(gx1.z,gy1.z,gz1.z);
    vec3 g111 = vec3(gx1.w,gy1.w,gz1.w);

    vec4 norm0 = taylorInvSqrt(vec4(dot(g000, g000), dot(g010, g010), dot(g100, g100), dot(g110, g110)));
    g000 *= norm0.x;
    g010 *= norm0.y;
    g100 *= norm0.z;
    g110 *= norm0.w;
    vec4 norm1 = taylorInvSqrt(vec4(dot(g001, g001), dot(g011, g011), dot(g101, g101), dot(g111, g111)));
    g001 *= norm1.x;
    g011 *= norm1.y;
    g101 *= norm1.z;
    g111 *= norm1.w;

    float n000 = dot(g000, Pf0);
    float n100 = dot(g100, vec3(Pf1.x, Pf0.yz));
    float n010 = dot(g010, vec3(Pf0.x, Pf1.y, Pf0.z));
    float n110 = dot(g110, vec3(Pf1.xy, Pf0.z));
    float n001 = dot(g001, vec3(Pf0.xy, Pf1.z));
    float n101 = dot(g101, vec3(Pf1.x, Pf0.y, Pf1.z));
    float n011 = dot(g011, vec3(Pf0.x, Pf1.yz));
    float n111 = dot(g111, Pf1);

    vec3 fade_xyz = fade(Pf0);
    vec4 n_z = mix(vec4(n000, n100, n010, n110), vec4(n001, n101, n011, n111), fade_xyz.z);
    vec2 n_yz = mix(n_z.xy, n_z.zw, fade_xyz.y);
    float n_xyz = mix(n_yz.x, n_yz.y, fade_xyz.x); 
    return 2.2 * n_xyz;
  }

  uniform float u_frequency;

  void main() {
      float noise = 3.0 * pnoise(position + u_time, vec3(10.0));
      float displacement = (u_frequency / 25.) * (noise / 25.);
      vec3 newPosition = position + normal * displacement;
      vPosition = newPosition;
      vNormal = normal;
      vWorldPosition = (modelMatrix * vec4(newPosition, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(newPosition, 1.0);
  }
`;

// Fragment shader for gradient colors
const fragmentShader = `
  precision highp float;
  varying vec3 vPosition;
  varying vec3 vNormal;
  varying vec3 vWorldPosition;
  
  // Six theme colors as vec3
  uniform vec3 u_c0; // Yellow
  uniform vec3 u_c1; // Red
  uniform vec3 u_c2; // Pink
  uniform vec3 u_c3; // Violet
  uniform vec3 u_c4; // Indigo
  uniform vec3 u_c5; // Blue

  // Helper to linearly interpolate between two colors
  vec3 lerp3(vec3 a, vec3 b, float t) {
      return a + (b - a) * t;
  }

  void main() {
      // Map world vertical position to 0..1 so gradient follows orb rotation
      float ny = normalize(vWorldPosition).y; // -1..1 regardless of radius
      float t = clamp(ny * 0.5 + 0.5, 0.0, 1.0);
      
      // Determine which segment (among 5 transitions) we are in
      float scaled = t * 5.0; // 0..5
      float seg = floor(scaled);
      float localT = fract(scaled);
      
      vec3 cA;
      vec3 cB;
      if (seg < 1.0) { cA = u_c0; cB = u_c1; }
      else if (seg < 2.0) { cA = u_c1; cB = u_c2; }
      else if (seg < 3.0) { cA = u_c2; cB = u_c3; }
      else if (seg < 4.0) { cA = u_c3; cB = u_c4; }
      else { cA = u_c4; cB = u_c5; }

      vec3 color = lerp3(cA, cB, localT);
      gl_FragColor = vec4(color, 1.0);
  }
`;

// Helper function to get color theme based on companion
const getCompanionTheme = (companion: "Omniscience" | "Eddie" | "Luna") => {
  switch (companion) {
    case "Omniscience":
      // Default rainbow gradient (D)
      return {
        u_c0: new THREE.Color(0xEAB308), // Yellow
        u_c1: new THREE.Color(0xEF4444), // Red
        u_c2: new THREE.Color(0xEC4899), // Pink
        u_c3: new THREE.Color(0xA855F7), // Violet
        u_c4: new THREE.Color(0x8B5CF6), // Indigo
        u_c5: new THREE.Color(0x3B82F6)  // Blue
      };
    case "Eddie":
      // Red/Orange animated gradient (R)
      return {
        u_c0: new THREE.Color(0xEF4444), // Red
        u_c1: new THREE.Color(0xF97316), // Orange
        u_c2: new THREE.Color(0xFACC15), // Yellow
        u_c3: new THREE.Color(0xF43F5E), // Pink
        u_c4: new THREE.Color(0xEC4899), // Rose
        u_c5: new THREE.Color(0xFB7185)  // Light Pink
      };
    case "Luna":
      // Solid blue (B)
      return {
        u_c0: new THREE.Color(0x3B82F6), // Blue
        u_c1: new THREE.Color(0x3B82F6), // Blue
        u_c2: new THREE.Color(0x3B82F6), // Blue
        u_c3: new THREE.Color(0x3B82F6), // Blue
        u_c4: new THREE.Color(0x3B82F6), // Blue
        u_c5: new THREE.Color(0x3B82F6)  // Blue
      };
    default:
      return {
        u_c0: new THREE.Color(0xEAB308),
        u_c1: new THREE.Color(0xEF4444),
        u_c2: new THREE.Color(0xEC4899),
        u_c3: new THREE.Color(0xA855F7),
        u_c4: new THREE.Color(0x8B5CF6),
        u_c5: new THREE.Color(0x3B82F6)
      };
  }
};

export default function AudioReactiveOrb({ companion, audioSource, isPlaying }: AudioReactiveOrbProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const meshRef = useRef<THREE.Mesh | null>(null);
  const composerRef = useRef<EffectComposer | null>(null);
  const animationIdRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const dataArrayRef = useRef<Uint8Array | null>(null);
  const sourceRef = useRef<AudioNode | null>(null);
  const clockRef = useRef<THREE.Clock>(new THREE.Clock());
  const [isClient, setIsClient] = useState(false);

  // Audio analysis state
  const frequencyRef = useRef(0);
  const targetFrequencyRef = useRef(0);

  useEffect(() => {
    setIsClient(true);
  }, []);

  // Initialize Three.js scene
  useEffect(() => {
    if (!isClient || !containerRef.current) return;

    const container = containerRef.current;
    const rect = container.getBoundingClientRect();
    const isMobile = window.innerWidth < 768;

    // Scene
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // Camera
    const camera = new THREE.PerspectiveCamera(
      isMobile ? 60 : 60,
      rect.width / rect.height,
      0.1,
      1000
    );
    camera.position.set(0, isMobile ? -1 : -1, isMobile ? 12 : 12);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    // Renderer
    const renderer = new THREE.WebGLRenderer({ 
      antialias: true, 
      alpha: true, 
      premultipliedAlpha: false,
      powerPreference: 'high-performance'
    });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(5, window.devicePixelRatio || 1));
    renderer.setSize(rect.width, rect.height);
    renderer.domElement.style.backgroundColor = 'transparent';
    renderer.domElement.style.background = 'transparent';
    renderer.domElement.style.border = 'none';
    renderer.domElement.style.outline = 'none';
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    rendererRef.current = renderer;
    container.appendChild(renderer.domElement);

    // Get companion theme colors
    const themeColors = getCompanionTheme(companion);
    
    // Shader uniforms
    const uniforms: { [uniform: string]: THREE.IUniform } = {
      u_time: { value: 0.0 },
      u_frequency: { value: 0.0 },
      u_c0: { value: themeColors.u_c0 },
      u_c1: { value: themeColors.u_c1 },
      u_c2: { value: themeColors.u_c2 },
      u_c3: { value: themeColors.u_c3 },
      u_c4: { value: themeColors.u_c4 },
      u_c5: { value: themeColors.u_c5 }
    };

    // Material
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      wireframe: true
    });

    // Geometry and mesh - fixed size
    const orbSize = 4;
    const geometry = new THREE.IcosahedronGeometry(orbSize, 8);
    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);
    meshRef.current = mesh;

    // Post-processing
    const renderScene = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(rect.width, rect.height),
      1.5, // strength
      0.4, // radius
      0.85 // threshold
    );
    bloomPass.threshold = 0.1;
    bloomPass.strength = 0.5;
    bloomPass.radius = 0.8;

    const composer = new EffectComposer(renderer);
    composer.addPass(renderScene);
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
    
    if (typeof composer.setPixelRatio === 'function') {
      composer.setPixelRatio(Math.min(3, window.devicePixelRatio || 1));
    }
    composerRef.current = composer;

    // Animation loop
    const animate = () => {
      const elapsedTime = clockRef.current.getElapsedTime();
      
      // Update uniforms
      if (meshRef.current) {
        const material = meshRef.current.material as THREE.ShaderMaterial;
        material.uniforms.u_time.value = elapsedTime;
        material.uniforms.u_frequency.value = frequencyRef.current;
      }

      // Camera movement
      if (!isPlaying) {
        // Automatic rotation when not playing
        const radius = isMobile ? 12 : 14;
        camera.position.x = Math.sin(elapsedTime * 0.3) * radius;
        camera.position.y = Math.cos(elapsedTime * 0.2) * (isMobile ? 1 : 2);
        camera.position.z = Math.cos(elapsedTime * 0.3) * radius;
        camera.lookAt(scene.position);
      }

      // Rotate orb
      if (meshRef.current) {
        meshRef.current.rotation.y += 0.0025;
        meshRef.current.rotation.x += 0.0015;
      }

      // Update frequency
      updateFrequency();
      
      // Render
      composer.render();
      animationIdRef.current = requestAnimationFrame(animate);
    };

    animate();

    // Cleanup
    return () => {
      if (animationIdRef.current) {
        cancelAnimationFrame(animationIdRef.current);
      }
      if (rendererRef.current) {
        container.removeChild(rendererRef.current.domElement);
        rendererRef.current.dispose();
      }
      // Do not close AudioContext here; it's closed in the audio setup cleanup with guards
    };
  }, [isClient, companion, isPlaying]);

  // Audio setup
  useEffect(() => {
    if (!audioSource || !isClient) return;

    const setupAudio = async () => {
      try {
        // Create audio context
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.85;
        
        audioContextRef.current = audioContext;
        analyserRef.current = analyser;
        // Allocate with a concrete ArrayBuffer to satisfy strict typings
        const freqBuffer = new ArrayBuffer(analyser.frequencyBinCount);
        dataArrayRef.current = new Uint8Array(freqBuffer);

        // Connect audio source
        let source: AudioNode;
        if (audioSource instanceof MediaStream) {
          source = audioContext.createMediaStreamSource(audioSource);
        } else {
          source = audioContext.createMediaElementSource(audioSource);
        }
        
        source.connect(analyser);
        sourceRef.current = source;
        
        // Don't connect to destination for MediaStream (microphone)
        // For HTMLAudioElement, let it play normally
        if (audioSource instanceof MediaStream) {
          // Only analyze, don't output
        } else {
          source.connect(audioContext.destination);
        }

      } catch (error) {
        console.error('Error setting up audio:', error);
      }
    };

    setupAudio();

    return () => {
      if (sourceRef.current) {
        sourceRef.current.disconnect();
        sourceRef.current = null;
      }
      if (analyserRef.current) {
        analyserRef.current = null;
      }
      // Guard against closing an already-closed context
      const ctx = audioContextRef.current;
      if (ctx && ctx.state !== 'closed') {
        try {
          void ctx.close();
        } catch {}
      }
      audioContextRef.current = null;
      dataArrayRef.current = null;
    };
  }, [audioSource, isClient]);

  // Update frequency based on audio analysis
  const updateFrequency = () => {
    if (analyserRef.current && dataArrayRef.current && isPlaying) {
      const byteArray = dataArrayRef.current;
      // Create a view backed by a concrete ArrayBuffer to satisfy Web Audio typings
      const plainArray = new Uint8Array(byteArray.buffer as ArrayBuffer, byteArray.byteOffset, byteArray.byteLength);
      analyserRef.current.getByteFrequencyData(plainArray);
      
      // Calculate average frequency
      let sum = 0;
      for (let i = 0; i < plainArray.length; i++) {
        sum += plainArray[i];
      }
      targetFrequencyRef.current = (sum / plainArray.length) * 1.5;
    } else {
      // Smooth transition to idle animation
      targetFrequencyRef.current = Math.sin(clockRef.current.getElapsedTime() * 0.8) * 12 + 12;
    }

    // Smooth frequency transition
    const lerpSpeed = isPlaying ? 0.1 : 0.05;
    frequencyRef.current += (targetFrequencyRef.current - frequencyRef.current) * lerpSpeed;
  };

  // Handle window resize
  useEffect(() => {
    if (!isClient) return;
    
    const handleResize = () => {
      if (!containerRef.current || !rendererRef.current || !cameraRef.current || !composerRef.current) return;

      const rect = containerRef.current.getBoundingClientRect();
      const isMobile = window.innerWidth < 768;

      // Update camera
      cameraRef.current.fov = isMobile ? 60 : 60;
      cameraRef.current.aspect = rect.width / rect.height;
      cameraRef.current.updateProjectionMatrix();
      cameraRef.current.position.set(0, isMobile ? -1 : -1, isMobile ? 12 : 12);

      // Update renderer
      rendererRef.current.setPixelRatio(Math.min(5, window.devicePixelRatio || 1));
      rendererRef.current.setSize(rect.width, rect.height);

      // Update composer
      composerRef.current.setSize(rect.width, rect.height);
      if (typeof composerRef.current.setPixelRatio === 'function') {
        composerRef.current.setPixelRatio(Math.min(3, window.devicePixelRatio || 1));
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isClient]);

  if (!isClient) {
    return (
      <div className="relative w-full h-full">
        {/* Loading - show nothing or minimal placeholder */}
      </div>
    );
  }

  return (
    <div className="relative w-full h-full" >
      <div 
        ref={containerRef} 
        className="w-full h-full" 
        style={{ 
          background: 'transparent',
          border: 'none',
          outline: 'none'
        }} 
      />
    </div>
  );
}
