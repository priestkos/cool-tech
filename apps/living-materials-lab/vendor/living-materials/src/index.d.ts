// Living Materials: types, written by hand.

export type Vec3 = [number, number, number] | number[];
/** '#rrggbb', a css rgb() text, or linear [r, g, b]. */
export type Colour = string | Vec3;
export type Ease = 'linear' | 'inQuad' | 'outQuad' | 'inOutQuad' | 'inCubic' | 'outCubic' | 'inOutCubic' | 'inOutSine' | 'outBack' | (string & {}) | ((x: number) => number);
/** Resolves when it is over. After cancel() it also resolves, and `cancelled` is true. */
export type Cancellable<T = any> = Promise<T> & { cancel(): void; cancelled?: boolean };

// ---- parameters

export interface ParamSchema {
  type: 'number' | 'bool' | 'select' | 'color' | 'vec3' | 'palette';
  default: any;
  label: string;
  group?: string;
  help?: string;
  min?: number;
  max?: number;
  step?: number;
  options?: string[];
  /** Changing it builds the unit meshes again. */
  rebuild?: boolean;
  /** Internal; not shown and not saved. */
  hidden?: boolean;
}
export type Schema = Record<string, ParamSchema>;

// ---- forms

export type FormType = 'sphere' | 'box' | 'torus' | 'torusKnot' | 'heart' | 'ring' | 'plane' | 'terrain' | 'tube' | 'revolve' | 'text' | 'svg' | 'image' | 'mesh' | 'glb' | 'sdf' | 'body' | 'merge' | 'points';
export class Form {
  constructor(type: FormType, options?: object);
  readonly type: FormType;
  readonly options: any;
  toJSON(): { type: FormType; [option: string]: any };
}
export type FormLike = Form | FormType | { type: FormType; [option: string]: any };
/** Joint name to rotation. */
export type Pose = string | ((seconds: number) => Record<string, any>) | Record<string, any> | Float32Array;

export interface Place { at: Vec3; normal?: Vec3; up?: Vec3; size?: number; /** Joint that carries it, when the form has a skeleton. */ joint?: string | number }
export const forms: {
  sphere(o?: { radius?: number; squash?: number }): Form;
  box(o?: { size?: number | Vec3; round?: number }): Form;
  torus(o?: { radius?: number; tube?: number }): Form;
  torusKnot(o?: { p?: number; q?: number; radius?: number; tube?: number }): Form;
  heart(o?: { puff?: number }): Form;
  ring(o?: { radius?: number; width?: number; thickness?: number }): Form;
  plane(o?: { size?: number | number[]; height?: string | ((x: number, z: number) => number); amount?: number; facing?: 'up' | 'front' }): Form;
  terrain(height?: string | ((x: number, z: number) => number) | object, o?: object): Form;
  tube(points: number[][], o?: { radius?: number | number[]; taper?: number; closed?: boolean }): Form;
  revolve(profile: number[][], o?: object): Form;
  text(text?: string, o?: { font?: string; weight?: number; size?: number; depth?: number; round?: number; puff?: number; spacing?: number }): Form;
  svg(svg: string, o?: { size?: number; depth?: number; round?: number; puff?: number; colors?: boolean }): Form;
  image(source: string | CanvasImageSource, o?: { mode?: 'relief' | 'cutout'; height?: number; relief?: number; depth?: number }): Form;
  mesh(data: { positions: ArrayLike<number>; indices?: ArrayLike<number>; normals?: ArrayLike<number>; uvs?: ArrayLike<number>; joints?: ArrayLike<number>; weights?: ArrayLike<number>; skeleton?: string | object }): Form;
  glb(source: ArrayBuffer | string, o?: { fit?: number; motion?: string }): Form;
  /** A named shape ('flower', 'fruit', 'star', 'drop', 'moon', 'cloud', 'leaf', 'lens'; numbers in formSchemas), which can be saved, or a distance function of your own, which cannot. */
  sdf(shape: ShapeName | ((x: number, y: number, z: number) => number), o?: { bounds?: number[][]; res?: number; [parameter: string]: any }): Form;
  /** skeleton: 'human' (a hero in light armour), 'horse', 'quadruped', 'serpent', or { joints, flesh, blend, floor }. Human motions: 'idle', 'walk', 'run', 'hero', 'dance'; horse: 'gallop', 'canter', 'stand'; 'stand' and 'pose' are other names of 'idle' and 'hero'. detail: resolution of the mesh, 1 by default. */
  body(o?: string | { skeleton?: string | object; motion?: string; thickness?: number; detail?: number }): Form;
  merge(list: FormLike[]): Form;
  /** One unit exactly at each place. spacing: how far apart they count as, for sizes. */
  points(points: (Place | number[])[], o?: { spacing?: number; skeleton?: string | object }): Form;
};
export type ShapeName = 'flower' | 'fruit' | 'star' | 'drop' | 'moon' | 'cloud' | 'leaf' | 'lens';
export const formTypes: FormType[];
/** Label, sentence and parameters of every form, for interfaces. `spec` is what makes a named shape. */
export const formSchemas: Record<string, { label: string; description: string; spec?: object; schema: Record<string, Omit<ParamSchema, 'type'> & { type: ParamSchema['type'] | 'text' }> }>;
export function motionNames(skeleton?: string): string[];
export const motions: Record<string, any>;
export const skeletons: Record<string, any>;
export const terrains: Record<string, any>;

// ---- fields

export type FieldType = 'grow' | 'breathe' | 'pulse' | 'wind' | 'touch' | 'disperse' | 'gather' | 'spin' | 'data' | 'morph' | 'custom';
/** Parameters are properties: field.progress = 0.4. fieldTypes[type].schema lists them. */
export class Field {
  constructor(type: FieldType, options?: Record<string, any>);
  readonly type: FieldType;
  readonly schema: Schema;
  name: string;
  [parameter: string]: any;
  set(values: Record<string, any>): this;
  /** data, or custom with values: new numbers. */
  data(values: ArrayLike<number>): this;
  /** pulse: send a ring now. */
  trigger(o?: { origin?: Vec3 | null; strength?: number; time?: number | null }): this;
  /** touch: hold a touch at a world position; null lets go. */
  at(position: Vec3 | null, o?: { pressed?: boolean }): this;
  /** grow: the same front seen from the other side, linked to this one. */
  inverse(): Field;
  toJSON(): object;
}
export type FieldLike = Field | FieldType | { type: FieldType; [parameter: string]: any };
type FieldMaker = (options?: Record<string, any>) => Field;
export const fields: Record<Exclude<FieldType, 'custom'>, FieldMaker> & {
  /** `wgsl` is a function body with `s` (pointer to the unit, see Sim) and `f` (your parameters). */
  custom(options: {
    wgsl: string; params?: Record<string, any>; name?: string;
    /** Numbers of your own, read as lm_data[u32(f._offset) + i]. field.data(values) replaces them. Give each object a field of its own. */
    values?: ArrayLike<number>;
  }): Field;
};
export const fieldTypes: Record<string, { label: string; description: string; schema: Schema }>;

// ---- materials

export type MaterialType = 'scales' | 'solid' | 'crystal' | 'liquid' | 'strands' | 'feathers' | 'wings' | 'gem' | (string & {});
export type MaterialLike = MaterialType | {
  type: MaterialType;
  preset?: string;
  /** WGSL that runs after the material's own surface function: fn surface(s: ptr<function, Surface>, u: UnitInfo) {...} */
  surface?: string;
  /** Free numbers for your own `surface`, 4 to 64 of them: `custom: [a, b, c, d]` arrives as `P.custom[0]`. 'solid' only. */
  custom?: number[];
  [parameter: string]: any;
};
/** See src/materials/_interface.md. */
export interface MaterialDefinition {
  type: string;
  label?: string;
  description?: string;
  count?: number;
  params?: Schema;
  presets?: Record<string, { label: string; description?: string; params: Record<string, any> }>;
  parts: any[];
  [more: string]: any;
}
export function registerMaterial(definition: MaterialDefinition): MaterialDefinition;
export function loadMaterial(type: string): Promise<MaterialDefinition>;
export function loadMaterials(): Promise<Record<string, MaterialDefinition>>;
export function materialTypes(): string[];
/** Small meshes for the units of a material of your own; see src/materials/_interface.md. */
export interface UnitMesh { vertices: Float32Array; indices: Uint32Array }
export interface UnitPoint { p: Vec3; n?: Vec3; uv?: number[]; aux?: number[] }
export function rings(rows: UnitPoint[][] | UnitPoint[][][], options?: { closed?: boolean }): UnitMesh;
export function fromPoints(points: UnitPoint[], indices: number[]): UnitMesh;
export function combine(meshes: UnitMesh[]): UnitMesh;
export interface Preset { type: string; preset: string; label: string; description: string; params: Record<string, any> }
export const presets: { all(): Promise<Record<string, Preset>>; find(name: string): Promise<{ type: string; preset: string } | null> };

// ---- objects

export interface ObjectSpec {
  form?: FormLike;
  material?: MaterialLike;
  /** Units; without it the material decides. The quality setting scales it. */
  count?: number;
  fields?: FieldLike[];
  position?: Vec3;
  /** Turns around x, y, z in radians. */
  rotation?: Vec3;
  scale?: number;
  name?: string;
  seed?: number;
  tint?: Colour;
  visible?: boolean;
  /** Not needed in the first picture. It is built after everything added without this, so that the scene opens sooner. `ready` and `stage.settled()` still wait for it. */
  later?: boolean;
  castShadow?: boolean;
  pose?: Pose;
  poseSpeed?: number;
  /** Materials made of a volume (liquid): `detail` = voxels compared with the usual number, `room` = how far a posed body reaches beyond its rest pose (number or per axis, default 0.35), `margin` = air round it as a share of its radius. */
  volume?: { detail?: number; room?: number | [number, number, number]; margin?: number };
}
export class LivingObject {
  /** Resolves when the object can be drawn. */
  readonly ready: Promise<LivingObject>;
  readonly isReady: boolean;
  readonly stage: Stage;
  readonly form: Form;
  readonly params: Record<string, any>;
  readonly fields: Record<string, Field>;
  name: string | null;
  position: Vec3;
  rotation: Vec3;
  scale: number;
  tint: Colour;
  visible: boolean;
  pose: Pose | null;
  poseSpeed: number;
  /** Stands still and costs no simulation: for matter that waits out of sight, together with visible = false. */
/** Put every unit where it belongs at once: for matter that is shown again after a pause. */
  rest(): this;
  paused: boolean;
  field(name: string): Field | undefined;
  addField(field: FieldLike): Field;
  /** Replace all fields at once; those in both lists keep their state. */
  setFields(fields: FieldLike[]): this;
  removeField(name: string): void;
  /** Material parameters by name, or paths: { size: 2, 'colors.0': '#f06', 'fields.grow.progress': 1, position: [0, 1, 0] } */
  set(values: Record<string, any>): this;
  get(path: string): any;
  /** Seconds. Targets are written like those of set(). */
  animate(targets: Record<string, any>, options?: { duration?: number; ease?: Ease; delay?: number }): Cancellable;
  /** A newer morph takes over from one that is still under way; the older one is cancelled. */
  morph(form: FormLike, options?: { duration?: number; ease?: Ease; stagger?: number; arc?: number; swirl?: number; glow?: number }): Cancellable;
  burst(options?: { at?: Vec3; strength?: number; radius?: number; lift?: number; loosen?: number; hold?: number | null }): this;
  gather(options?: { speed?: number }): this;
  setPose(pose: Pose): this;
  /** The surface and the place of every unit at rest, in the world. Once ready. */
  geometry(): { positions: Float32Array; normals: Float32Array; indices: Uint32Array; units: { positions: Float32Array; normals: Float32Array } };
  toJSON(): object;
  dispose(): void;
}

// ---- stage

export type Quality = 'low' | 'medium' | 'high' | 'ultra';
export type EnvironmentName = 'studio' | 'dusk' | 'dawn' | 'noon' | 'night' | 'ember' | 'lagoon' | 'orchard';
/** What the camera sees where nothing stands. Solid floors with 'fade' melt into it. */
export interface Background {
  /** Light behind the subject, and the dark round it. */
  inner: Colour;
  outer: Colour;
  /** Tone of the ground, and how far below the horizon it is reached (0.42). */
  floor?: Colour;
  reach?: number;
  /** Air at the horizon. */
  haze?: Colour;
  hazeAmount?: number;
  /** A low sun or moon. size in radians, soft 0 (sharp disc) .. 1 and more (a glow). */
  orb?: { dir?: Vec3; size?: number; color?: Colour; intensity?: number; soft?: number };
  /** Slow clouds, floating specks, and light on the floor round the subject, each 0..1 and beyond. */
  clouds?: number;
  dust?: number;
  pool?: number;
}
export type Environment = EnvironmentName | {
  preset?: EnvironmentName;
  /** Colour and strength. */
  sky?: [Colour, number];
  horizon?: [Colour, number];
  ground?: [Colour, number];
  sun?: { dir?: Vec3; color?: Colour; intensity?: number; size?: number };
  /** Soft lamps seen in reflections. */
  panels?: { dir: Vec3; size: [number, number]; color: Colour; intensity: number }[];
  background?: 'sky' | 'transparent' | Colour | Background;
  fill?: number;
};
export interface CameraOptions { position?: Vec3; target?: Vec3; up?: Vec3; fov?: number; aperture?: number; focus?: number | null; near?: number }
export interface Post {
  exposure: number; bloom: number; vignette: number; grain: number; ao: number; aoRadius: number; saturation: number; contrast: number;
  fog: null | Record<string, any>;
}
export interface StageOptions {
  quality?: Quality | 'auto';
  env?: Environment;
  camera?: CameraOptions;
  post?: Partial<Post>;
  controls?: boolean | Record<string, any>;
  /** Share a device you already have. The stage will not destroy it. */
  device?: GPUDevice;
  /** false: nothing moves until you call step() and render(). */
  autoplay?: boolean;
  resize?: boolean;
  /** 'reduced' or 'full'; without it the visitor's own setting decides. */
  motion?: 'reduced' | 'full';
  /** Picture shown where WebGPU is missing. */
  poster?: string;
  /** false: show nothing in its place, only throw. */
  fallback?: boolean;
  objects?: ObjectSpec[];
}
export interface Light { position: Vec3; color: Colour; intensity: number; radius: number; set(values: Partial<Omit<Light, 'set' | 'remove'>>): Light; remove(): void }
export interface Hit { object: LivingObject; unit: number | null; position: Vec3; normal: Vec3 }
export class Stage {
  readonly canvas: HTMLCanvasElement | null;
  readonly device: GPUDevice;
  readonly objects: LivingObject[];
  readonly lights: Light[];
  readonly time: number;
  /** How fast the clock runs: 0.05 holds a moment (hit-stop), 0.3 is slow motion, 1 is normal. The dt given to 'frame' listeners is already slowed. */
  speed: number;
  /** True while some object is still being built. The backdrop shows a slow light meanwhile. */
  readonly loading: boolean;
  /** Milliseconds of GPU time and between frames, resolution scale, share of units drawn. */
  readonly stats: { gpu: number | null; frame: number | null; scale: number; density: number; units: number; sim?: number };
  camera: CameraOptions & { set(values: CameraOptions): any };
  post: Post;
  env: Environment;
  /** Keyed movement of the scene; saved with it and played by load(). */
  motion: Motion | null;
  add(spec: ObjectSpec): LivingObject;
  remove(object: LivingObject): void;
  addLight(o?: { position?: Vec3; color?: Colour; intensity?: number; radius?: number }): Light;
  set(values: Record<string, any>): this;
  get(path: string): any;
  animate(targets: Record<string, any>, options?: { duration?: number; ease?: Ease; delay?: number }): Cancellable;
  on(name: 'frame', fn: (seconds: number, dt: number) => void): () => void;
  on(name: 'pointer', fn: (e: { type: string; x: number; y: number; position: Vec3 | null; event: PointerEvent }) => void): () => void;
  on(name: 'resize', fn: (width: number, height: number) => void): () => void;
  on(name: 'lost' | 'restored', fn: (message?: string) => void): () => void;
  off(name: string, fn: Function): void;
  start(): void;
  stop(): void;
  step(dt?: number): void;
  /** Resolves when everything that is loading can be drawn. */
  settled(): Promise<void>;
  render(): Promise<void>;
  renderTo(view: GPUTextureView, size: { width: number; height: number }): void;
  capture(options: { samples?: number; shutter?: number; pixels: true }): Promise<{ data: Uint8ClampedArray; width: number; height: number }>;
  capture(options?: { samples?: number; shutter?: number; pixels?: boolean }): Promise<any>;
  png(options?: { samples?: number }): Promise<Blob>;
  record(options?: { fps?: number; bitrate?: number; type?: string }): { stop(): Promise<Blob> };
  /** CSS pixels from the canvas's top left corner. */
  pick(x: number, y: number): Promise<Hit | null>;
  toJSON(): object;
  load(json: string | object): Promise<LivingObject[]>;
  /** One object, several, or everything that is visible. */
  exportGLB(object?: LivingObject | LivingObject[] | null, options?: GLBOptions): Promise<GLBFile>;
  dispose(): void;
}
/** Rejects with NoWebGPU when the browser or graphics card cannot do it; the reason is in the message. */
export function createStage(canvas: HTMLCanvasElement | null, options?: StageOptions): Promise<Stage>;
export class NoWebGPU extends Error {}
export const environments: Record<EnvironmentName, any>;
export const postDefaults: Post;
/** Light, camera and picture as schemas; keys are paths below that part. */
export const stageSchemas: Record<'env' | 'camera' | 'post', { label: string; description: string; presets?: Record<string, { label: string }>; schema: Schema }>;
export const placeSchema: Schema;
export const eases: Record<string, (x: number) => number>;
export function color(value: Colour): [number, number, number];
export function hex(linear: Vec3): string;

/** A key: seconds, value, ease on the way to it. */
export type Key = [number, any, Ease?];
export interface MotionData { duration?: number; loop?: boolean; speed?: number; /** Without `object` (number or name) the path belongs to the stage. */ tracks?: { object?: number | string; path: string; keys: Key[] }[] }
export class Motion {
  constructor(stage: Stage, data?: MotionData, objects?: LivingObject[]);
  time: number;
  duration: number;
  loop: boolean;
  speed: number;
  playing: boolean;
  seek(seconds: number): this;
  toJSON(): MotionData;
}
export function valueAt(keys: Key[], seconds: number, how?: { duration?: number; loop?: boolean }): any;

export interface Film { duration: number; canvas: HTMLCanvasElement; ready: true; stage: Stage; step(i: number, dt: number): Promise<void>; render(t?: number): Promise<void> }
/** Puts window.film in place for the tools in rig/. */
export function makeFilm(stage: Stage, options?: { duration?: number; samples?: number; live?: boolean; onStep?: (t: number, dt: number, i: number) => any }): Promise<Film>;
export function filmOptions(query?: string): { Q: URLSearchParams; capture: boolean; width: number; height: number; samples: number; live: boolean; quality: Quality };

// ---- geometry export; more ways out in 'living-materials/export'

export interface BakeOptions {
  /** 'vertex' (default): one colour per vertex. 'texture': colour, roughness, metal, occlusion and light per texel. */
  color?: 'vertex' | 'texture';
  /** Largest edge of a texture per part; default 2048. */
  textureSize?: number;
  texelsPerEdge?: number;
  /** 'auto' takes the finest unit mesh that fits the budget. */
  lod?: 'auto' | 0 | 1 | 2;
  maxTriangles?: number;
  maxBytes?: number;
  /** Grid for liquids; default 112. */
  volumeResolution?: number;
  /** color 'texture': a flat plan for a form that has one, two numbers (0..1) for every vertex of its mesh. The picture is then one piece that can be painted on; without it every triangle has a place of its own. */
  unwrap?: (object: LivingObject) => { uv: Float32Array; size?: number } | null;
}
export interface GLBOptions extends BakeOptions {
  /** 16 and 8 bit numbers (KHR_mesh_quantization): a quarter to a third smaller. */
  compact?: boolean;
  imageType?: 'image/png' | 'image/jpeg';
}
export interface BakeStats { triangles: number; vertices: number; materials: number; parts: { name: string; lod: number; units: number; of: number }[]; notes: string[] }
export type GLBFile = Blob & { stats: BakeStats & { bytes: number } };

// ---- light inside cut stones

export type CutName = 'brilliant' | 'emerald' | 'pear' | 'oval' | 'cushion' | 'marquise' | 'princess' | 'hex' | 'raw';
/** planes: [nx, ny, nz, distance]; faces[i]: the corners of plane i in order. Table towards +z. */
export interface Cut { name: string; label: string; planes: number[][]; faces: number[][][] }
export type StoneName = 'diamond' | 'moissanite' | 'zircon' | 'sapphire' | 'ruby' | 'emerald' | 'topaz' | 'tourmaline' | 'garnet' | 'quartz' | 'glass';
export interface TraceOptions { bounces?: number; reach?: number; follow?: 'light' | 'inside' }
/** Angles in degrees, power as a share of the light that came. */
export interface TraceEvent { type: 'enter' | 'total' | 'reflect' | 'exit'; point: number[]; normal: number[]; facet: number; angleIn: number; angleOut: number; reflectance: number; power: number }
export interface LightRay { point: number[]; direction: number[]; power: number; facet?: number }
export interface LightPath { hit: boolean; points: number[][]; events: TraceEvent[]; leaks: LightRay[]; reflection: LightRay | null; exit: LightRay | null; length: number; bounces: number; ior: number }
export const cutNames: CutName[];
export const stones: Record<StoneName, { ior: number; dispersion: number }>;
export function getCut(name: CutName | Cut, simple?: boolean): Cut;
/** The origin must be inside all planes. */
export function makeCut(planes: number[][], name?: string): Cut;
export function iorAt(ior: number, dispersion: number, nanometres: number): number;
/** Follow a ray through a stone: `points` is the line to draw. */
export function tracePath(cut: CutName | Cut, ray: { origin: number[]; direction: number[] }, ior?: number | StoneName | { ior: number; dispersion?: number; wavelength?: number }, options?: TraceOptions): LightPath;
/** One path per wavelength; `color` is linear RGB. */
export function traceSpectrum(cut: CutName | Cut, ray: { origin: number[]; direction: number[] }, stone?: number | StoneName | { ior: number; dispersion: number }, options?: TraceOptions & { bands?: number; from?: number; to?: number }): (LightPath & { wavelength: number; color: number[] })[];
export function wavelengthColor(nanometres: number): number[];
/** A ring with a centre stone, two haloes and a pave band, as specs for stage.add(). */
export function gemRing(options?: { cut?: CutName; center?: string | object; accent?: string | object; metal?: string; stones?: number; position?: Vec3; name?: string }): ObjectSpec[];
export function halo(options?: { cut?: CutName; around?: number; count?: number; gap?: number; at?: Vec3; size?: number | null; tilt?: number; phase?: number }): Required<Place>[];
export function shank(options?: { count?: number; radius?: number; at?: Vec3; size?: number; from?: number; to?: number }): Required<Place>[];
/** The outline of a cut, `grow` wider on all sides, as equally spaced points with the direction outwards. x and y as in the cut. */
export function cutOutline(cut: CutName, options?: { size?: number; grow?: number; count?: number; phase?: number }): { p: [number, number]; out: [number, number]; length: number }[];
/** Give all stones of one gem object (setting 'none', ready) this cut, now; as often as every frame. */
export function setCut(object: LivingObject, cut: CutName | Cut): LivingObject;
/** A stone on its way from one cut to another, ground facet by facet; t from 0 to 1. */
export function cutBetween(from: CutName | Cut, to: CutName | Cut, t: number): Cut;
