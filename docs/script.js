/*
 * JavaScript for interactive website functionality.
 *
 * Potential features:
 * - Custom audio playback controls
 * - Interactive visualizations of extracted control signals
 * - Loading and displaying precomputed analysis data
 * - Synchronizing visualizations with audio playback
 * - Interactive demonstrations of sound transformations
 *
 * Add functionality as needed.
 */

// Get HTML elements

const fileInput = document.getElementById("file-input");       // Audio file selector
const audioPlayer = document.getElementById("audio-player");   // Audio player
const extractButton = document.getElementById("extract-button"); // Extract button
const extractStatus = document.getElementById("extract-status"); // Status text
const canvas = document.getElementById("control-signal");      // Signal canvas
const ctx = canvas.getContext("2d");                           // 2D drawing context


// Global variables

let audioURL = null;          // Temporary URL for the audio file
let selectedFile = null;      // Currently loaded audio file


// Load the selected audio file

function loadAudio(event) {                                    // Handle file-input changes

    const file = event.target.files[0];       // Get the selected file

    if (!file) return;                        // Exit if no file was selected

    if (audioURL) {                           // Check for a previous file
        URL.revokeObjectURL(audioURL);        // Release the previous URL
    }

    selectedFile = file;                      // Remember the file for extraction
    audioURL = URL.createObjectURL(file);     // Create a temporary local URL

    audioPlayer.src = audioURL;               // Assign the file to the player

    audioPlayer.load();                       // Load the audio and metadata

    extractStatus.textContent = "File loaded. Press Extract control signal."; // Update status

    drawSignal([]);                           // Clear the previous control signal

}



// Send the loaded file to the backend and draw the returned control signal

async function extractControlSignal() {                        // Handle extract-button clicks

    if (!selectedFile) {                      // Require a loaded file
        extractStatus.textContent = "Load an audio file first."; // Explain the missing file
        return;                               // Stop if no file is loaded
    }

    extractButton.disabled = true;            // Prevent repeated clicks during extraction
    extractStatus.textContent = "Extracting control signal..."; // Show progress

    const formData = new FormData();          // Create a multipart upload body
    formData.append("file", selectedFile);    // Attach the loaded audio file

    try {
        const response = await fetch("/extract", { // Call the backend extraction endpoint
            method: "POST",                   // Upload the file with POST
            body: formData,                   // Send the multipart file data
        });

        const data = await response.json();   // Read the JSON response

        if (!response.ok) {                   // Handle backend errors
            throw new Error(data.detail || "Extraction failed."); // Use the backend error message
        }

        drawSignal(data.control);             // Plot the returned control signal
        extractStatus.textContent = "Control signal extracted."; // Show success
    } catch (error) {                         // Handle network or extraction errors
        extractStatus.textContent = error.message; // Show the error message
    } finally {
        extractButton.disabled = false;       // Re-enable the extract button
    }

}



// Draw a control signal with values in [0, 1]

function drawSignal(signal) {                                  // Plot a signal on the canvas

    const width = canvas.width;                 // Get canvas width
    const height = canvas.height;               // Get canvas height
    const padding = 20;                         // Reserve space around the curve

    ctx.clearRect(0, 0, width, height);          // Clear previous drawing


    // Draw horizontal baseline

    ctx.beginPath();                            // Start a new path
    ctx.strokeStyle = "#cccccc";                // Set axis color
    ctx.lineWidth = 1;                          // Set axis thickness
    ctx.moveTo(0, height - padding);            // Start at the lower-left plot edge
    ctx.lineTo(width, height - padding);        // Draw to the lower-right plot edge
    ctx.stroke();                               // Render the axis


    if (!signal.length) {                       // Stop if there is no signal to draw
        return;                                 // Leave the empty canvas visible
    }


    // Draw control signal

    ctx.beginPath();                            // Start a new path
    ctx.strokeStyle = "#536b60";                // Set signal color
    ctx.lineWidth = 3;                          // Set signal thickness

    let drawing = false;                        // Track whether a line is currently open

    for (let i = 0; i < signal.length; i++) {   // Iterate over signal values

        const value = signal[i];                // Read the current control value

        if (value === null || Number.isNaN(value)) { // Skip missing values
            drawing = false;                    // Break the line at gaps
            continue;                           // Move to the next sample
        }

        const t = signal.length === 1 ? 0 : i / (signal.length - 1); // Normalize sample position

        const x = t * width;                    // Map time to x-coordinate

        const y = height - padding              // Start at the bottom padding
                - value                         // Move upward with the control value
                * (height - 2 * padding);       // Scale [0, 1] into the plot area

        if (!drawing) {                         // Start a new segment after a gap
            ctx.moveTo(x, y);                   // Set the starting point
            drawing = true;                     // Mark the line as open
        } else {                                // Continue an existing segment
            ctx.lineTo(x, y);                   // Connect to the next point
        }

    }

    ctx.stroke();                               // Render the signal

}


// Register event listeners

fileInput.addEventListener("change", loadAudio); // Load selected audio file
extractButton.addEventListener("click", extractControlSignal); // Extract the control signal


// Initialize control signal

drawSignal([]);                               // Start with an empty canvas
