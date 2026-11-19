import * as THREE from 'three';

const SOFTWARE_GL_PATTERN = /SwiftShader|llvmpipe|softpipe|Software|Basic Render|Mesa OffScreen/i;

function disposeMaterial(
  material: THREE.Material,
  disposedTextures: Set<THREE.Texture>,
  disposedMaterials: Set<THREE.Material>
): void {
  if (disposedMaterials.has(material)) return;
  disposedMaterials.add(material);

  for (const value of Object.values(material as unknown as Record<string, unknown>)) {
    if (value instanceof THREE.Texture && !disposedTextures.has(value)) {
      disposedTextures.add(value);
      value.dispose();
    }
  }

  material.dispose();
}

/**
 * Traverses a Three.js Object3D hierarchy and safely disposes all attached
 * BufferGeometries, Materials (including material arrays), and Textures.
 */
export function disposeObject3DTree(root: THREE.Object3D): void {
  const disposedGeometries = new Set<THREE.BufferGeometry>();
  const disposedMaterials = new Set<THREE.Material>();
  const disposedTextures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const candidate = obj as THREE.Object3D & {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };

    if (candidate.geometry && !disposedGeometries.has(candidate.geometry)) {
      disposedGeometries.add(candidate.geometry);
      candidate.geometry.dispose();
    }

    if (Array.isArray(candidate.material)) {
      for (const mat of candidate.material) {
        if (mat) {
          disposeMaterial(mat, disposedTextures, disposedMaterials);
        }
      }
    } else if (candidate.material) {
      disposeMaterial(candidate.material, disposedTextures, disposedMaterials);
    }
  });
}

/**
 * Detects software WebGL renderers (SwiftShader, llvmpipe, softpipe, WARP, etc.)
 * using the provided WebGLRenderer's active context (or a temporary probe if omitted).
 */
export function detectSoftwareWebGL(renderer?: THREE.WebGLRenderer): boolean {
  try {
    if (renderer) {
      const gl = renderer.getContext();
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) ?? '');
      return SOFTWARE_GL_PATTERN.test(gpu);
    }

    const canvas = document.createElement('canvas');
    const probe = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!probe) return true;
    const ext = probe.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
    const gpu = String(probe.getParameter(param) ?? '');
    probe.getExtension('WEBGL_lose_context')?.loseContext();
    return SOFTWARE_GL_PATTERN.test(gpu);
  } catch {
    return false;
  }
}

/**
 * Attaches `webglcontextlost` (preventing default browser teardown) and
 * `webglcontextrestored` handlers to a WebGL canvas, returning a cleanup function.
 */
export function attachWebGLContextHandlers(
  canvas: HTMLCanvasElement,
  onLost: () => void,
  onRestored: () => void
): () => void {
  const handleContextLost = (event: Event) => {
    event.preventDefault();
    onLost();
  };

  const handleContextRestored = () => {
    onRestored();
  };

  canvas.addEventListener('webglcontextlost', handleContextLost, false);
  canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

  return () => {
    canvas.removeEventListener('webglcontextlost', handleContextLost, false);
    canvas.removeEventListener('webglcontextrestored', handleContextRestored, false);
  };
}
