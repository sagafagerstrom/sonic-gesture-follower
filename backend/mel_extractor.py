"""Extract a frequency trajectory from the strongest mel-band peak in each analysis frame."""

from dataclasses import dataclass       # Simple typed data containers

import numpy as np                      # Numerical arrays
from numpy.typing import NDArray        # Array type hints
import librosa                          # Audio analysis

# ===============================================================================
# ----------------------------------- Types -------------------------------------
# ===============================================================================

@dataclass(frozen=True)                 # Immutable gesture record
class EnvelopeGesture:
    """Frequency gesture extracted from a spectral envelope."""

    time: NDArray[np.float64]            # Frame timestamps in seconds
    frequency_hz: NDArray[np.float64]    # Dominant frequency in Hz
    frequency_midi: NDArray[np.float64]  # Frequency on a semitone scale
    envelope: NDArray[np.float64]        # Spectral envelope in dB
    frequencies: NDArray[np.float64]     # Frequency axis of the envelope

# ===============================================================================
# --------------------------------- Constants -----------------------------------
# ===============================================================================

HOP_LENGTH: int = 256     # Number of samples between consecutive frames
FRAME_LENGTH: int = 2048  # Number of samples per analysis frame
FMIN_HZ: float = 30.0     # Minimum detectable frequency (~C2)
FMAX_HZ: float = 10000   # Maximum detectable frequency (~C6)

# Spectral envelope parameters
N_MELS: int = 128                # Number of mel-frequency bands


# ===============================================================================
# -------------------------------- Pitch math -----------------------------------
# ===============================================================================

def hz_to_midi(hz: NDArray[np.float64]) -> NDArray[np.float64]:
    """Convert frequencies to continuous MIDI pitch values."""

    return 69.0 + 12.0 * np.log2(hz / 440.0)  # A4 = 440 Hz = MIDI 69


# ===============================================================================
# --------------------------------- Analysis ------------------------------------
# ===============================================================================

def estimate_mel_envelope(
    audio: NDArray[np.float32],         # Input waveform
    sr: int,                            # Sample rate in Hz
    n_mels: int = N_MELS,               # Number of mel bands
) -> tuple[NDArray[np.float64], NDArray[np.float64]]:
    """Calculate a mel-frequency spectral envelope."""

    # Calculate mel spectrogram
    mel_spectrum = librosa.feature.melspectrogram(
        y=audio,                     # Input audio signal
        sr=sr,                       # Sampling rate
        n_fft=FRAME_LENGTH,          # FFT size
        hop_length=HOP_LENGTH,       # Frame spacing
        n_mels=n_mels,               # Number of mel bands
        fmin=FMIN_HZ,                # Lower frequency bound
        fmax=min(FMAX_HZ, sr / 2),   # Upper frequency bound
        power=2.0,                   # Power spectrum
        norm="slaney",               # Normalize filter area
    )

    # Convert power to decibels
    envelope = librosa.power_to_db(
        mel_spectrum,                # Mel power spectrogram
        ref=1.0,                     # Reference power for 0 dB
        top_db=None,                 # Keep the full dynamic range
    )

    # Calculate center frequency of each mel band
    frequencies = librosa.mel_frequencies(
        n_mels=n_mels + 2,           # Extra edge bands for center frequencies
        fmin=FMIN_HZ,                # Lower frequency bound
        fmax=min(FMAX_HZ, sr / 2),   # Upper frequency bound
    )[1:-1]                          # Drop the unused edge frequencies

    return envelope.astype(np.float64), frequencies  # Envelope and band centers


# ===============================================================================
# ----------------------------- Peak extraction ---------------------------------
# ===============================================================================

def extract_envelope_gesture(
    envelope: NDArray[np.float64],      # Spectral envelope in dB
    frequencies: NDArray[np.float64],   # Frequency of each envelope band
    sr: int,                            # Sample rate in Hz
) -> EnvelopeGesture:
    """Extract a frequency trajectory from a spectral envelope."""

    # Find strongest frequency bin in each frame
    peak_indices = np.argmax(envelope, axis=0)

    # Convert bin indices to frequencies
    frequency_hz = frequencies[peak_indices].copy()

    # Identify frames without spectral variation
    flat_frames = np.ptp(envelope, axis=0) < 1e-6

    # Remove undefined peak estimates
    frequency_hz[flat_frames] = np.nan

    # Convert frequency to semitone scale
    frequency_midi = hz_to_midi(frequency_hz)

    # Generate timestamps
    time = librosa.times_like(
        frequency_hz,                # One timestamp per analysis frame
        sr=sr,                       # Sampling rate
        hop_length=HOP_LENGTH,       # Frame spacing
    )

    return EnvelopeGesture(             # Pack the extracted gesture
        time=time,                      # Frame timestamps
        frequency_hz=frequency_hz,      # Peak frequency in Hz
        frequency_midi=frequency_midi,  # Peak frequency in MIDI
        envelope=envelope,              # Full mel envelope
        frequencies=frequencies,        # Mel-band center frequencies
    )


# ===============================================================================
# ------------------------------- Entry points ----------------------------------
# ===============================================================================

def extract_mel_gesture(
    audio: NDArray[np.float32],         # Input waveform
    sr: int,                            # Sample rate in Hz
    n_mels: int = N_MELS,               # Number of mel bands
) -> EnvelopeGesture:
    """Extract a dominant mel-band frequency gesture."""

    envelope, frequencies = estimate_mel_envelope(
        audio, sr, n_mels               # Build the mel envelope
    )

    return extract_envelope_gesture(envelope, frequencies, sr)  # Track the peak band
