// Returns true when WebGL runs in software (SwiftShader, llvmpipe), where the
// shader would block the main thread. Checked once and cached.
const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|basic render/i;

let verdict = null;

export default function drawsInSoftware() {
  if (verdict !== null) return verdict;
  if (typeof document === 'undefined') return false;
  const probe = document.createElement('canvas');
  probe.width = 1;
  probe.height = 1;
  const gl = probe.getContext('webgl');
  // No WebGL is not software WebGL: the field checks for its own context anyway.
  if (!gl) {
    verdict = false;
    return verdict;
  }
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = info
    ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
    : gl.getParameter(gl.RENDERER);
  verdict = SOFTWARE_RENDERER.test(String(renderer || ''));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return verdict;
}
