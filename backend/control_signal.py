"""Normalize the extracted mel-band peak trajectory into a control signal."""

import numpy as np                      # Numerical arrays
from numpy.typing import NDArray        # Array type hints


def normalize_signal(signal):
    """Normalize a signal to the range [0, 1], preserving NaN values."""

    if not np.isfinite(signal).any():   # Reject signals with no valid values
        raise ValueError("No valid pitch values detected.")

    minimum = np.nanmin(signal)         # Lowest valid value
    maximum = np.nanmax(signal)         # Highest valid value

    if maximum == minimum:              # Handle a constant signal
        return np.where(np.isfinite(signal), 0.5, np.nan)  # Map valid values to midpoint

    return (signal - minimum) / (maximum - minimum)  # Scale values into [0, 1]
