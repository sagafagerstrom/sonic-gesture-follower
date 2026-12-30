"""HTTP server that receives an uploaded audio file and returns the extracted control signal."""

from pathlib import Path                # Filesystem paths for docs and temp files
import tempfile                         # Temporary files for uploaded audio

import numpy as np                      # Numerical arrays and NaN checks
from fastapi import FastAPI, File, HTTPException, UploadFile  # API app and upload types
from fastapi.responses import FileResponse  # Send the HTML page to the browser
from fastapi.staticfiles import StaticFiles  # Serve CSS and JavaScript files

from .audio_utils import load_mono      # Read audio as a mono waveform
from .control_signal import normalize_signal  # Scale the trajectory into [0, 1]
from .mel_extractor import extract_mel_gesture  # Extract the mel-band peak trajectory


# ===============================================================================
# --------------------------------- Paths ---------------------------------------
# ===============================================================================

BACKEND_DIR = Path(__file__).resolve().parent  # Folder that contains this file
DOCS_DIR = BACKEND_DIR.parent / "docs"         # Frontend HTML, CSS, and JavaScript


# ===============================================================================
# -------------------------------- FastAPI app ----------------------------------
# ===============================================================================

app = FastAPI()                         # Create the API application


def to_json_values(values: np.ndarray) -> list[float | None]:
    """Convert an array to JSON-safe numbers, using null for missing values."""

    json_values: list[float | None] = []  # Collect JSON-safe values

    for value in values:                # Visit every sample in the array
        if np.isfinite(value):          # Keep ordinary finite numbers
            json_values.append(float(value))  # Convert NumPy numbers to Python floats
        else:                           # JSON cannot store NaN or infinity
            json_values.append(None)    # Use null for missing values

    return json_values                  # Return the JSON-ready list


# ===============================================================================
# -------------------------------- API routes -----------------------------------
# ===============================================================================

@app.post("/extract")                   # Accept uploaded audio at POST /extract
async def extract_control_signal(
    file: UploadFile = File(...),       # Required uploaded audio file
) -> dict[str, list[float | None]]:
    """Extract a normalized mel-band peak control signal from an uploaded file."""

    if not file.filename:               # Reject uploads without a filename
        raise HTTPException(status_code=400, detail="No audio file was uploaded.")

    suffix = Path(file.filename).suffix or ".wav"  # Keep the original file extension
    contents = await file.read()        # Read the uploaded bytes into memory

    if not contents:                    # Reject empty uploads
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")

    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as temp_file:
        temp_path = Path(temp_file.name)  # Remember the temporary file path
        temp_file.write(contents)       # Save the upload so soundfile can read it

    try:
        audio, sr = load_mono(str(temp_path))  # Load the file as mono audio
        gesture = extract_mel_gesture(audio, sr)  # Extract the mel-band peak gesture
        control = normalize_signal(gesture.frequency_midi)  # Normalize MIDI peaks to [0, 1]
    except Exception as error:          # Convert analysis failures into API errors
        raise HTTPException(status_code=400, detail=str(error)) from error
    finally:
        temp_path.unlink(missing_ok=True)  # Delete the temporary audio file

    return {                            # Send the control signal back as JSON
        "time": to_json_values(gesture.time),      # Frame timestamps in seconds
        "control": to_json_values(control),        # Normalized control values
    }


# ===============================================================================
# ------------------------------- Frontend files --------------------------------
# ===============================================================================

@app.get("/")                           # Open the website at the server root
def serve_index() -> FileResponse:
    """Serve the project homepage."""

    return FileResponse(DOCS_DIR / "index.html")  # Return the main HTML page


app.mount("/", StaticFiles(directory=DOCS_DIR), name="docs")  # Serve CSS and JavaScript
