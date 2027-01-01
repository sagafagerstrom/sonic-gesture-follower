"""Compute a short-time Fourier transform spectrogram for display."""

from dataclasses import dataclass       # Simple typed data containers

import numpy as np                      # Numerical arrays
from numpy.typing import NDArray        # Array type hints
import librosa                          # Audio analysis

from .mel_extractor import FRAME_LENGTH, HOP_LENGTH  # Shared analysis window settings


# ===============================================================================
# ----------------------------------- Types -------------------------------------
# ===============================================================================

@dataclass(frozen=True)                 # Immutable spectrogram record
class Spectrogram:
    """Magnitude spectrogram in decibels."""

    time: NDArray[np.float64]            # Frame timestamps in seconds
    frequencies: NDArray[np.float64]     # Frequency of each spectrogram bin
    magnitude_db: NDArray[np.float64]    # Spectrogram values in dB


# ===============================================================================
# ----------------------------- Fourier transform -------------------------------
# ===============================================================================

def compute_spectrogram(
    audio: NDArray[np.float32],         # Input waveform
    sr: int,                            # Sample rate in Hz
) -> Spectrogram:
    """Compute a decibel spectrogram with the notebook Fourier transform settings."""

    # Short-time Fourier transform
    D = librosa.stft(
        audio,                          # Input audio signal
        n_fft=FRAME_LENGTH,             # FFT size in samples
        hop_length=HOP_LENGTH,          # Frame spacing in samples
    )

    # Magnitude spectrogram
    S = np.abs(D)                       # Magnitude of each frequency bin

    # Convert amplitude to decibels
    S_db = librosa.amplitude_to_db(S, ref=np.max)  # Scale relative to the peak

    # Frequency axis
    fft_frequencies = librosa.fft_frequencies(
        sr=sr,                          # Sampling rate
        n_fft=FRAME_LENGTH,             # FFT size in samples
    )

    # Time axis
    times = librosa.times_like(
        S_db,                           # One timestamp per spectrogram frame
        sr=sr,                          # Sampling rate
        hop_length=HOP_LENGTH,          # Frame spacing
    )

    return Spectrogram(                 # Pack the spectrogram for display
        time=times.astype(np.float64),  # Frame timestamps
        frequencies=fft_frequencies.astype(np.float64),  # Bin frequencies
        magnitude_db=S_db.astype(np.float64),  # Decibel values
    )
