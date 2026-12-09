"""Run the vendored slicer within process-level resource limits (Linux/macOS)."""
import os
import resource
import runpy
import sys

# NumPy's BLAS must not reserve many threads before the address-space limit.
os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ["OMP_NUM_THREADS"] = "1"
MAX_ADDRESS_BYTES = 2 * 1024 * 1024 * 1024
MAX_OUTPUT_BYTES = 64 * 1024 * 1024
MAX_CPU_SECONDS = 120
resource.setrlimit(resource.RLIMIT_AS, (MAX_ADDRESS_BYTES, MAX_ADDRESS_BYTES))
resource.setrlimit(resource.RLIMIT_FSIZE, (MAX_OUTPUT_BYTES, MAX_OUTPUT_BYTES))
resource.setrlimit(resource.RLIMIT_CPU, (MAX_CPU_SECONDS, MAX_CPU_SECONDS))
# Pillow must check the decoded image size, not only the container header.
from PIL import Image

_original_open = Image.open

def _bounded_open(*args, **kwargs):
    image = _original_open(*args, **kwargs)
    width, height = image.size
    if width > 4096 or height > 4096 or width * height > 4_000_000:
        image.close()
        raise ValueError("Image dimensions too large")
    return image

Image.open = _bounded_open
script = sys.argv.pop(1)
sys.path.insert(0, os.path.dirname(script))
runpy.run_path(script, run_name="__main__")
