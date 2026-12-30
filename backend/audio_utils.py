"""Load an uploaded audio file as a mono waveform for analysis."""

import numpy as np                      # Numerical arrays
from numpy.typing import NDArray        # Array type hints
import soundfile as sf                  # Audio file reading


# ===============================================================================
# -------------------------------- Audio loading --------------------------------
# ===============================================================================

def load_mono(path: str) -> tuple[NDArray[np.float32], int]:
    """Read an audio file as mono float32."""

    audio, sr = sf.read(path, always_2d=True, dtype="float32")  # Read samples and sample rate
    mono = audio.mean(axis=1).astype(np.float32)                # Average channels to mono

    return mono, sr                     # Return waveform and sample rate
