"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { playNote } from "./sound";

export type RunnerAvatar = "orbit" | "nova" | "kite";

type PowerName = "magnet" | "jetpack" | "sneakers" | "board";
type Action = "left" | "right" | "jump" | "slide" | "board";
type ActivePower = { name: PowerName; icon: string; seconds: number; fraction: number };

export type GameStats = {
  score: number;
  coins: number;
  speed: number;
  powers: ActivePower[];
};

export type GameCanvasHandle = {
  start: (avatar: RunnerAvatar) => void;
  act: (action: Action) => void;
};

type GameCanvasProps = {
  running: boolean;
  onStats: (stats: GameStats) => void;
  onGameOver: (stats: GameStats) => void;
  onMessage: (message: string) => void;
};

type ObstacleKind = "train" | "hurdle" | "beam" | "drone";
type WorldObject = {
  mesh: THREE.Group;
  lane: number;
  kind?: ObstacleKind;
  name?: PowerName | "coin";
  duration?: number;
  hit?: boolean;
};

const LANES = [-2.25, 0, 2.25];
const POWER_INFO: Record<PowerName, { icon: string; duration: number; label: string }> = {
  magnet: { icon: "⌁", duration: 10, label: "Magnet on" },
  jetpack: { icon: "↟", duration: 8, label: "Sky glider on" },
  sneakers: { icon: "⇧", duration: 11, label: "Moon boots on" },
  board: { icon: "▰", duration: 14, label: "Glow board ready" },
};
const AVATAR_COLORS: Record<RunnerAvatar, string> = {
  orbit: "#77f2c2",
  nova: "#ff906b",
  kite: "#b79aff",
};

function standard(
  color: string | number,
  options: { roughness?: number; metalness?: number; emissive?: string | number } = {},
) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: options.roughness ?? 0.68,
    metalness: options.metalness ?? 0.16,
    ...(options.emissive ? { emissive: options.emissive, emissiveIntensity: 1.3 } : {}),
  });
}

function cube(
  parent: THREE.Object3D,
  size: [number, number, number],
  material: THREE.Material,
  position: [number, number, number],
) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

function group(): THREE.Group {
  return new THREE.Group();
}

function makeCoin(): THREE.Group {
  const root = group();
  const coin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.39, 0.39, 0.12, 24),
    standard("#ffd77c", { metalness: 0.78, emissive: "#aa6100" }),
  );
  coin.rotation.x = Math.PI / 2;
  root.add(coin);
  const glint = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.035, 8, 24),
    standard("#fff4d2", { emissive: "#ffb72b" }),
  );
  glint.position.z = 0.07;
  root.add(glint);
  return root;
}

function makePower(name: PowerName): THREE.Group {
  const root = group();
  const colors: Record<PowerName, string> = {
    magnet: "#ff8ac5",
    jetpack: "#9cefff",
    sneakers: "#c5ff8b",
    board: "#cbaeff",
  };
  const glow = standard(colors[name], { metalness: 0.35, emissive: colors[name] });
  const dark = standard("#192534", { metalness: 0.4 });
  if (name === "magnet") {
    const body = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.14, 12, 24, Math.PI), glow);
    body.rotation.z = Math.PI;
    body.position.y = 0.1;
    root.add(body);
    cube(root, [0.2, 0.24, 0.22], standard("#fff2ff"), [-0.43, -0.25, 0]);
    cube(root, [0.2, 0.24, 0.22], standard("#fff2ff"), [0.43, -0.25, 0]);
  } else if (name === "jetpack") {
    for (const x of [-0.2, 0.2]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.75, 12), glow);
      pod.position.set(x, 0, 0);
      root.add(pod);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.42, 8), standard("#89daff", { emissive: "#00a8ff" }));
      flame.rotation.x = Math.PI;
      flame.position.set(x, -0.5, 0);
      root.add(flame);
    }
    cube(root, [0.5, 0.52, 0.18], dark, [0, 0, -0.17]);
  } else if (name === "sneakers") {
    for (const x of [-0.26, 0.26]) {
      cube(root, [0.36, 0.24, 0.63], glow, [x, 0, 0]);
      cube(root, [0.37, 0.06, 0.64], standard("#f2ffe8"), [x, -0.14, 0.04]);
    }
  } else {
    cube(root, [0.78, 0.13, 1.06], dark, [0, 0, 0]);
    cube(root, [0.1, 0.1, 1.13], glow, [0, 0.02, 0]);
    for (const x of [-0.32, 0.32]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12), glow);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, -0.1, 0.27);
      root.add(wheel);
      const backWheel = wheel.clone();
      backWheel.position.z = -0.27;
      root.add(backWheel);
    }
  }
  return root;
}

function makeTrain(): THREE.Group {
  const train = group();
  const body = standard("#364c6e", { metalness: 0.53, roughness: 0.36 });
  const trim = standard("#f5b975", { metalness: 0.42, emissive: "#9a5120" });
  const windowMat = standard("#83d5e0", { metalness: 0.68, emissive: "#1d899c" });
  cube(train, [1.84, 2.72, 7.3], body, [0, 1.58, 0]);
  cube(train, [1.93, 0.2, 7.2], trim, [0, 0.42, 0]);
  cube(train, [1.75, 0.22, 7.12], standard("#1c2d43"), [0, 2.86, 0]);
  for (const side of [-1, 1]) {
    for (const z of [-2.45, -0.82, 0.82, 2.45]) {
      cube(train, [0.04, 0.88, 0.82], windowMat, [side * 0.925, 1.88, z]);
    }
  }
  for (const x of [-0.56, 0.56]) {
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 10, 10),
      standard("#fff1c7", { emissive: "#ffb533" }),
    );
    lamp.position.set(x, 0.68, 3.68);
    train.add(lamp);
  }
  return train;
}

function makeObstacle(kind: ObstacleKind): THREE.Group {
  const root = group();
  const orange = standard("#ff986b", { metalness: 0.26, emissive: "#c54427" });
  const cream = standard("#ffe0ae");
  if (kind === "train") return makeTrain();
  if (kind === "hurdle") {
    cube(root, [1.72, 0.52, 0.32], orange, [0, 0.54, 0]);
    cube(root, [0.17, 0.86, 0.19], cream, [-0.7, 0.45, 0.03]);
    cube(root, [0.17, 0.86, 0.19], cream, [0.7, 0.45, 0.03]);
    cube(root, [0.13, 0.54, 0.16], standard("#38475a"), [-0.64, -0.12, 0]);
    cube(root, [0.13, 0.54, 0.16], standard("#38475a"), [0.64, -0.12, 0]);
    return root;
  }
  if (kind === "beam") {
    cube(root, [1.78, 0.9, 0.24], orange, [0, 2.03, 0]);
    cube(root, [1.89, 0.11, 0.28], cream, [0, 2.03, 0.15]);
    cube(root, [0.12, 2.54, 0.15], standard("#8b9b9d", { metalness: 0.8 }), [-0.83, 1.08, 0]);
    cube(root, [0.12, 2.54, 0.15], standard("#8b9b9d", { metalness: 0.8 }), [0.83, 1.08, 0]);
    return root;
  }
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), standard("#a98aff", { metalness: 0.58, emissive: "#7249ff" }));
  shell.position.y = 1.08;
  root.add(shell);
  for (const x of [-0.48, 0.48]) {
    const arm = cube(root, [0.1, 0.1, 0.58], standard("#bcc7d5", { metalness: 0.72 }), [x, 1.08, 0]);
    arm.rotation.z = x * 0.34;
  }
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), standard("#fff4c4", { emissive: "#fff1a7" }));
  eye.position.set(0, 1.11, 0.55);
  root.add(eye);
  return root;
}

function makeTrackChunk(scene: THREE.Scene, origin: number): THREE.Group {
  const chunk = group();
  chunk.position.z = origin;
  cube(chunk, [9.4, 0.3, 32], standard("#172438", { roughness: 0.95 }), [0, -0.2, 0]);
  cube(chunk, [9.6, 0.12, 32], standard("#293342", { roughness: 0.92 }), [0, -0.01, 0]);
  const rail = standard("#a8b8ba", { metalness: 0.86, roughness: 0.28 });
  const tie = standard("#5a473e", { roughness: 0.92 });
  const accent = standard("#73959b", { emissive: "#126577" });
  const scratch = new THREE.Object3D();
  const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(1.8, 0.08, 0.2), tie, LANES.length * 24);
  const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.15, 32), rail, LANES.length * 2);
  const edgeLights = new THREE.InstancedMesh(new THREE.BoxGeometry(0.045, 0.008, 32), accent, LANES.length * 2);
  let sleeperIndex = 0;
  let railIndex = 0;
  let lightIndex = 0;
  for (const laneX of LANES) {
    for (const offset of [-0.68, 0.68]) {
      scratch.position.set(laneX + offset, 0.08, 0);
      scratch.updateMatrix();
      rails.setMatrixAt(railIndex++, scratch.matrix);
    }
    for (let z = -15.5; z < 16; z += 1.36) {
      scratch.position.set(laneX, 0.03, z);
      scratch.updateMatrix();
      sleepers.setMatrixAt(sleeperIndex++, scratch.matrix);
    }
    for (const x of [-1.35, 1.35]) {
      scratch.position.set(laneX + x, 0.14, 0);
      scratch.updateMatrix();
      edgeLights.setMatrixAt(lightIndex++, scratch.matrix);
    }
  }
  chunk.add(sleepers, rails, edgeLights);
  const buildings = standard("#26374b", { roughness: 0.92 });
  const windows = standard("#516a7b", { emissive: "#28424e" });
  const windowPositions: [number, number, number][] = [];
  for (const side of [-1, 1]) {
    for (let z = -12; z <= 12; z += 12) {
      const height = 7 + Math.random() * 12;
      const x = side * (7.5 + Math.random() * 1.2);
      cube(chunk, [4.1, height, 7.4], buildings, [x, height / 2 - 0.1, z]);
      for (let y = 2; y < height - 1; y += 1.7) {
        windowPositions.push([x - side * 2.08, y, z]);
      }
      if (z === 0) {
        const sign = cube(chunk, [0.16, 1.1, 3.6], standard("#345064", { emissive: side < 0 ? "#176d71" : "#83486e" }), [x - side * 2.2, height * 0.64, z]);
        sign.rotation.z = side * 0.06;
      }
    }
  }
  const windowInstances = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.06, 0.56, 4.8),
    windows,
    windowPositions.length,
  );
  windowPositions.forEach((position, index) => {
    scratch.position.set(...position);
    scratch.updateMatrix();
    windowInstances.setMatrixAt(index, scratch.matrix);
  });
  chunk.add(windowInstances);
  for (const side of [-1, 1]) {
    const lamp = new THREE.PointLight(side < 0 ? "#78dcd0" : "#fead79", 1.8, 11);
    lamp.position.set(side * 5.2, 3.7, 3);
    chunk.add(lamp);
  }
  scene.add(chunk);
  return chunk;
}

const GameCanvas = forwardRef<GameCanvasHandle, GameCanvasProps>(function GameCanvas(
  { running, onStats, onGameOver, onMessage },
  ref,
) {
  const mount = useRef<HTMLDivElement>(null);
  const state = useRef({
    running: false,
    score: 0,
    coins: 0,
    speed: 17,
    lane: 1,
    y: 0,
    velocity: 0,
    jumping: false,
    sliding: 0,
    spawn: 0.9,
    elapsed: 0,
    avatar: "orbit" as RunnerAvatar,
    powers: { magnet: 0, jetpack: 0, sneakers: 0, board: 0 },
    stock: 3,
  });
  const controls = useRef<{ start: (avatar: RunnerAvatar) => void; act: (action: Action) => void }>({
    start: () => undefined,
    act: () => undefined,
  });
  const callbacks = useRef({ onStats, onGameOver, onMessage });
  const runningRef = useRef(running);

  useEffect(() => {
    callbacks.current = { onStats, onGameOver, onMessage };
  }, [onStats, onGameOver, onMessage]);

  useEffect(() => {
    runningRef.current = running;
    state.current.running = running;
  }, [running]);

  useImperativeHandle(ref, () => ({
    start: (avatar) => controls.current.start(avatar),
    act: (action) => controls.current.act(action),
  }), []);

  useEffect(() => {
    const element = mount.current;
    if (!element) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
    renderer.setSize(element.clientWidth, element.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    element.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#101a27");
    scene.fog = new THREE.FogExp2("#101a27", 0.012);
    const camera = new THREE.PerspectiveCamera(54, element.clientWidth / element.clientHeight, 0.1, 200);
    camera.position.set(0, 5.2, 10.6);
    camera.lookAt(0, 1, -8);

    scene.add(new THREE.HemisphereLight("#bcd9ed", "#172235", 2.2));
    const keyLight = new THREE.DirectionalLight("#fff1da", 3);
    keyLight.position.set(-5, 10, 8);
    scene.add(keyLight);
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(2.15, 24, 18),
      new THREE.MeshBasicMaterial({ color: "#eac99e" }),
    );
    moon.position.set(-14, 16, -58);
    scene.add(moon);
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(2.8, 0.04, 6, 56),
      new THREE.MeshBasicMaterial({ color: "#e9c79b", transparent: true, opacity: 0.42 }),
    );
    halo.position.copy(moon.position);
    halo.rotation.x = 0.4;
    scene.add(halo);
    const stars = new Float32Array(420 * 3);
    for (let i = 0; i < stars.length; i += 3) {
      stars[i] = (Math.random() - 0.5) * 90;
      stars[i + 1] = Math.random() * 35 + 5;
      stars[i + 2] = -Math.random() * 130;
    }
    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute("position", new THREE.BufferAttribute(stars, 3));
    const starField = new THREE.Points(
      starGeometry,
      new THREE.PointsMaterial({ color: "#ffe2b0", size: 0.13, sizeAttenuation: true }),
    );
    scene.add(starField);

    const trackChunks = Array.from({ length: 5 }, (_, i) => makeTrackChunk(scene, -i * 32));
    const player = group();
    player.position.y = 0;
    scene.add(player);
    const fallbackPlayer = group();
    const fallbackJacket = standard(AVATAR_COLORS.orbit, { metalness: 0.22 });
    const playerSkin = standard("#d99570");
    const darkMaterial = standard("#20293b");
    cube(fallbackPlayer, [0.78, 0.75, 0.42], fallbackJacket, [0, 1.18, 0]);
    cube(fallbackPlayer, [0.49, 0.56, 0.47], standard("#d7f0e5", { metalness: 0.4 }), [0, 1.9, 0.02]);
    cube(fallbackPlayer, [0.35, 0.19, 0.08], standard("#384d64"), [0, 1.89, 0.28]);
    cube(fallbackPlayer, [0.35, 0.18, 0.2], darkMaterial, [0, 2.19, -0.03]);
    for (const x of [-0.2, 0.2]) {
      cube(fallbackPlayer, [0.22, 0.63, 0.27], standard("#364457"), [x, 0.45, 0.02]);
      cube(fallbackPlayer, [0.3, 0.18, 0.45], standard("#f2aa80"), [x, 0.14, 0.11]);
      cube(fallbackPlayer, [0.17, 0.58, 0.24], playerSkin, [x * 2.1, 1.17, 0.01]);
    }
    fallbackPlayer.visible = true;
    player.add(fallbackPlayer);

    const gltfLoader = new GLTFLoader();
    let activeModel: THREE.Group | null = null;
    gltfLoader.load(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/models/night-runner.glb`, (gltf) => {
      if (!player.parent) return;
      const model = gltf.scene;
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      model.position.sub(center);
      model.scale.setScalar(2.25 / Math.max(size.y, 0.1));
      model.position.y += 1.12;
      model.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.material = (object.material as THREE.Material).clone();
        if ("color" in object.material) {
          const material = object.material as THREE.MeshStandardMaterial;
          if (material.color.getHex() === 0x77f2c2) {
            object.userData.avatarAccent = true;
            material.color.set(AVATAR_COLORS[state.current.avatar]);
          }
        }
      });
      player.add(model);
      activeModel = model;
      fallbackPlayer.visible = false;
    });

    const chaser = group();
    const chaserBody = new THREE.Mesh(new THREE.IcosahedronGeometry(0.58, 1), standard("#eb7796", { metalness: 0.45, emissive: "#8e2749" }));
    chaserBody.position.y = 1.15;
    chaser.add(chaserBody);
    const chaserEye = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), standard("#ffe7b0", { emissive: "#ffcb68" }));
    chaserEye.position.set(0, 1.18, 0.48);
    chaser.add(chaserEye);
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.8, 5), standard("#8c86bc", { emissive: "#494080" }));
      fin.rotation.z = Math.PI / 2;
      fin.position.set(side * 0.55, 1.1, 0);
      chaser.add(fin);
    }
    chaser.position.set(0, 0, 3.3);
    scene.add(chaser);

    const obstacles: WorldObject[] = [];
    const collectibles: WorldObject[] = [];
    const spawnCoinTrail = (lane: number, startZ: number, count: number, height = 0.95) => {
      for (let i = 0; i < count; i++) {
        const coin = makeCoin();
        coin.position.set(LANES[lane], height, startZ - i * 2.15);
        scene.add(coin);
        collectibles.push({ mesh: coin, lane, name: "coin" });
      }
    };
    const spawnPower = (lane: number, z: number, name: PowerName) => {
      const item = makePower(name);
      item.position.set(LANES[lane], 1.15, z);
      scene.add(item);
      collectibles.push({ mesh: item, lane, name });
    };
    const spawnWave = () => {
      const s = state.current;
      const lane = Math.floor(Math.random() * 3);
      const choice = Math.random();
      const kind: ObstacleKind =
        choice < 0.29 ? "train" : choice < 0.53 ? "hurdle" : choice < 0.75 ? "beam" : "drone";
      const obstacle = makeObstacle(kind);
      obstacle.position.set(LANES[lane], 0, -82);
      scene.add(obstacle);
      obstacles.push({ mesh: obstacle, lane, kind });
      const coinLane = Math.random() < 0.7 ? (lane + 1 + Math.floor(Math.random() * 2)) % 3 : lane;
      if (kind !== "train" && coinLane === lane) {
        spawnCoinTrail(coinLane, -71, 5, kind === "hurdle" ? 1.55 : 0.95);
      } else {
        spawnCoinTrail(coinLane, -74, 6);
      }
      if (Math.random() < 0.13) {
        const power = (["magnet", "jetpack", "sneakers", "board"] as PowerName[])[Math.floor(Math.random() * 4)];
        spawnPower(Math.floor(Math.random() * 3), -60, power);
      }
      s.spawn = Math.max(1.05, 2.25 - s.elapsed * 0.008) + Math.random() * 0.35;
    };

    const powerState = (s = state.current): ActivePower[] =>
      (Object.entries(s.powers) as [PowerName, number][])
        .filter(([, seconds]) => seconds > 0)
        .map(([name, seconds]) => ({
          name,
          icon: POWER_INFO[name].icon,
          seconds,
          fraction: Math.min(1, seconds / POWER_INFO[name].duration),
        }));
    const getStats = (): GameStats => ({
      score: state.current.score,
      coins: state.current.coins,
      speed: state.current.speed / 17,
      powers: powerState(),
    });

    const act = (action: Action) => {
      const s = state.current;
      if (!s.running) return;
      if (action === "left") s.lane = Math.max(0, s.lane - 1);
      else if (action === "right") s.lane = Math.min(2, s.lane + 1);
      else if (action === "jump" && s.powers.jetpack <= 0 && !s.jumping) {
        s.jumping = true;
        s.sliding = 0;
        s.velocity = s.powers.sneakers > 0 ? 17 : 12.5;
        playNote("jump");
      } else if (action === "slide" && s.powers.jetpack <= 0) {
        s.sliding = 0.72;
        s.velocity = 0;
        playNote("slide");
      } else if (action === "board" && s.powers.board <= 0 && s.stock > 0) {
        s.stock -= 1;
        s.powers.board = POWER_INFO.board.duration;
        callbacks.current.onMessage(`Glow board ready · ${s.stock} spare`);
        playNote("power");
      }
    };
    const start = (avatar: RunnerAvatar) => {
      const s = state.current;
      s.running = true;
      s.score = 0;
      s.coins = 0;
      s.speed = 17;
      s.lane = 1;
      s.y = 0;
      s.velocity = 0;
      s.jumping = false;
      s.sliding = 0;
      s.spawn = 0.9;
      s.elapsed = 0;
      s.avatar = avatar;
      s.stock = 3;
      s.powers = { magnet: 0, jetpack: 0, sneakers: 0, board: 0 };
      for (const entity of [...obstacles, ...collectibles]) scene.remove(entity.mesh);
      obstacles.length = 0;
      collectibles.length = 0;
      player.position.set(0, 0, 0);
      player.rotation.set(0, 0, 0);
      player.scale.set(1, 1, 1);
      fallbackJacket.color.set(AVATAR_COLORS[avatar]);
      if (activeModel) {
        activeModel.traverse((object) => {
          if (object instanceof THREE.Mesh && object.userData.avatarAccent && "color" in object.material) {
            (object.material as THREE.MeshStandardMaterial).color.set(AVATAR_COLORS[avatar]);
          }
        });
      }
      callbacks.current.onStats(getStats());
    };
    controls.current = { start, act };

    const keydown = (event: KeyboardEvent) => {
      const actions: Record<string, Action | undefined> = {
        ArrowLeft: "left", a: "left", A: "left",
        ArrowRight: "right", d: "right", D: "right",
        ArrowUp: "jump", w: "jump", W: "jump",
        ArrowDown: "slide", s: "slide", S: "slide",
        " ": "board",
      };
      const action = actions[event.key];
      if (!action) return;
      event.preventDefault();
      act(action);
    };
    let touchStart: [number, number] | null = null;
    const touchDown = (event: PointerEvent) => {
      touchStart = [event.clientX, event.clientY];
    };
    const touchUp = (event: PointerEvent) => {
      if (!touchStart || !state.current.running) return;
      const dx = event.clientX - touchStart[0];
      const dy = event.clientY - touchStart[1];
      touchStart = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 36) return;
      if (Math.abs(dx) > Math.abs(dy)) act(dx < 0 ? "left" : "right");
      else act(dy < 0 ? "jump" : "slide");
    };
    const resize = () => {
      if (!mount.current) return;
      camera.aspect = mount.current.clientWidth / mount.current.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mount.current.clientWidth, mount.current.clientHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
    };
    window.addEventListener("keydown", keydown);
    element.addEventListener("pointerdown", touchDown);
    element.addEventListener("pointerup", touchUp);
    window.addEventListener("resize", resize);

    const clock = new THREE.Clock();
    let frame = 0;
    let statsElapsed = 0;
    const animate = () => {
      frame = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.04);
      const s = state.current;
      const time = clock.elapsedTime;
      player.position.x += (LANES[s.lane] - player.position.x) * Math.min(1, dt * 13);
      player.position.y = s.y;
      player.position.z = Math.sin(time * 10) * 0.025;
      player.rotation.z = (LANES[s.lane] - player.position.x) * -0.12;
      if (activeModel) activeModel.rotation.y = Math.sin(time * 4) * 0.04;
      fallbackPlayer.rotation.y = Math.sin(time * 4) * 0.04;
      chaser.position.x += (player.position.x * 0.86 - chaser.position.x) * Math.min(1, dt * 2);
      chaser.position.y = Math.sin(time * 4) * 0.14;
      chaser.position.z = 3.3 - Math.min(1.4, s.elapsed / 45);
      chaserBody.rotation.y += dt * 0.5;

      if (s.running && runningRef.current) {
        s.elapsed += dt;
        s.speed = Math.min(31, s.speed + dt * 0.18);
        s.score += s.speed * dt * 1.15;
        for (const name of Object.keys(s.powers) as PowerName[]) {
          s.powers[name] = Math.max(0, s.powers[name] - dt);
        }
        if (s.powers.jetpack > 0) {
          s.y += (3.3 - s.y) * Math.min(1, dt * 6);
          s.jumping = false;
        } else if (s.jumping || s.y > 0) {
          s.y += s.velocity * dt;
          s.velocity -= 31 * dt;
          if (s.y <= 0) {
            s.y = 0;
            s.velocity = 0;
            s.jumping = false;
          }
        }
        s.sliding = Math.max(0, s.sliding - dt);
        player.scale.y += ((s.sliding > 0 ? 0.58 : 1) - player.scale.y) * Math.min(1, dt * 12);

        for (const chunk of trackChunks) {
          chunk.position.z += s.speed * dt;
          if (chunk.position.z > 32) chunk.position.z -= 32 * trackChunks.length;
        }
        starField.position.z += s.speed * dt * 0.08;
        camera.position.x += (player.position.x * 0.28 - camera.position.x) * Math.min(1, dt * 3);
        camera.position.y += ((5.2 + s.y * 0.28) - camera.position.y) * Math.min(1, dt * 2);
        camera.lookAt(player.position.x * 0.16, 1.1 + s.y * 0.28, -8);

        s.spawn -= dt;
        if (s.spawn <= 0) spawnWave();

        for (let i = obstacles.length - 1; i >= 0; i--) {
          const obstacle = obstacles[i];
          obstacle.mesh.position.z += s.speed * dt;
          if (!obstacle.hit && obstacle.mesh.position.z > -0.8 && obstacle.mesh.position.z < 0.85 && obstacle.lane === s.lane && s.powers.jetpack <= 0) {
            obstacle.hit = true;
            const cleared =
              (obstacle.kind === "hurdle" && s.y > 0.85) ||
              (obstacle.kind === "beam" && s.sliding > 0) ||
              (obstacle.kind === "drone" && s.y > 1.05);
            if (!cleared && s.powers.board > 0) {
              s.powers.board = 0;
              callbacks.current.onMessage("Board shield absorbed the hit!");
              playNote("crash");
            } else if (!cleared) {
              s.running = false;
              callbacks.current.onGameOver(getStats());
              playNote("crash");
            }
            if (!s.running) break;
          }
          if (obstacle.mesh.position.z > 15) {
            scene.remove(obstacle.mesh);
            obstacles.splice(i, 1);
          }
        }

        for (let i = collectibles.length - 1; i >= 0; i--) {
          const item = collectibles[i];
          item.mesh.position.z += s.speed * dt;
          item.mesh.rotation.y += dt * 2.7;
          item.mesh.position.y += item.name === "coin" ? Math.sin(time * 4 + i) * dt * 0.18 : Math.sin(time * 2 + i) * dt * 0.2;
          if (s.powers.magnet > 0 && item.name === "coin" && item.mesh.position.z > -13) {
            item.mesh.position.x += (player.position.x - item.mesh.position.x) * Math.min(1, dt * 5);
            item.mesh.position.y += (s.y + 1.1 - item.mesh.position.y) * Math.min(1, dt * 5);
          }
          const close =
            Math.abs(item.mesh.position.z) < 0.95 &&
            Math.abs(item.mesh.position.x - player.position.x) < 1.05 &&
            Math.abs(item.mesh.position.y - (s.y + 1.05)) < 1.5;
          if (close) {
            if (item.name === "coin") {
              s.coins += 1;
              s.score += 18;
              playNote("coin");
            } else if (item.name) {
              const info = POWER_INFO[item.name];
              if (item.name === "board" && s.powers.board > 0) s.stock += 1;
              else s.powers[item.name] = info.duration;
              callbacks.current.onMessage(item.name === "board" ? `${info.label} · ${s.stock} spare` : info.label);
              playNote("power");
            }
            scene.remove(item.mesh);
            collectibles.splice(i, 1);
          } else if (item.mesh.position.z > 13) {
            scene.remove(item.mesh);
            collectibles.splice(i, 1);
          }
        }
        statsElapsed += dt;
        if (statsElapsed > 0.12) {
          callbacks.current.onStats(getStats());
          statsElapsed = 0;
        }
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("resize", resize);
      element.removeEventListener("pointerdown", touchDown);
      element.removeEventListener("pointerup", touchUp);
      controls.current = { start: () => undefined, act: () => undefined };
      renderer.dispose();
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => material.dispose());
      });
      element.replaceChildren();
    };
  }, []);

  return <div className="game-canvas" ref={mount} aria-label="Neon Rail Rush 3D game world" />;
});

export default GameCanvas;
