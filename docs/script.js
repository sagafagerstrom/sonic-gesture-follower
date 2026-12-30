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

    drawSignal([], []);                       // Clear the previous control signal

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

        drawSignal(data.time, data.control);  // Plot the returned control signal against time
        extractStatus.textContent = "Control signal extracted."; // Show success
    } catch (error) {                         // Handle network or extraction errors
        extractStatus.textContent = error.message; // Show the error message
    } finally {
        extractButton.disabled = false;       // Re-enable the extract button
    }

}



// Draw a normalized control signal against time

function drawSignal(time, signal) {                            // Plot a signal on the canvas

    const width = canvas.width;                 // Get canvas width
    const height = canvas.height;               // Get canvas height
    const left = 64;                            // Space for the y-axis label
    const right = 18;                           // Space at the right edge
    const top = 18;                             // Space above the plot
    const bottom = 48;                          // Space for the x-axis label
    const plotWidth = width - left - right;     // Width of the plotting area
    const plotHeight = height - top - bottom;   // Height of the plotting area
    const yPad = 0.06;                          // Keep end dots inside the plot
    const yMin = 0 - yPad;                      // Lower y limit
    const yMax = 1 + yPad;                      // Upper y limit
    const duration = (                          // Time span shown on the x-axis
        Number.isFinite(audioPlayer.duration) && audioPlayer.duration > 0
            ? audioPlayer.duration              // Prefer the loaded audio duration
            : (time.length ? time[time.length - 1] : 1) // Otherwise use the last timestamp
    );

    ctx.clearRect(0, 0, width, height);          // Clear previous drawing
    ctx.fillStyle = "#f8f7f4";                  // Match the page background
    ctx.fillRect(0, 0, width, height);          // Fill the canvas


    // Convert data coordinates into canvas coordinates

    function xFromTime(seconds) {               // Map seconds to an x-coordinate
        return left + (seconds / duration) * plotWidth;
    }

    function yFromValue(value) {                // Map a control value to a y-coordinate
        return top + ((yMax - value) / (yMax - yMin)) * plotHeight;
    }


    // Draw axis labels

    ctx.fillStyle = "#536b60";                  // Use the site accent color
    ctx.font = "13px Helvetica, Arial, sans-serif"; // Match the site typeface
    ctx.textAlign = "center";                   // Center the x-axis label
    ctx.textBaseline = "alphabetic";            // Use the default text baseline
    ctx.fillText("Time (s)", left + plotWidth / 2, height - 12); // Draw the x-axis label

    ctx.save();                                 // Store the current drawing state
    ctx.translate(16, top + plotHeight / 2);    // Move to the y-axis label position
    ctx.rotate(-Math.PI / 2);                   // Rotate the label vertically
    ctx.fillText("Control value", 0, 0);        // Draw the y-axis label
    ctx.restore();                              // Restore the previous drawing state


    // Draw light guides and tick values

    ctx.strokeStyle = "#e4e1db";                // Use a soft guide color
    ctx.fillStyle = "#536b60";                  // Use the accent color for tick values
    ctx.lineWidth = 1;                          // Use thin guide lines
    ctx.font = "11px Helvetica, Arial, sans-serif"; // Set the tick-label font

    const yTicks = [0, 0.25, 0.5, 0.75, 1];     // Control-value tick positions
    ctx.textAlign = "right";                    // Place y tick labels left of the axis
    ctx.textBaseline = "middle";                // Vertically center y tick labels

    for (const tick of yTicks) {                // Draw each horizontal guide
        const y = yFromValue(tick);             // Convert the tick to a y-coordinate
        ctx.beginPath();                        // Start a new path
        ctx.moveTo(left, y);                    // Start at the left plot edge
        ctx.lineTo(left + plotWidth, y);        // End at the right plot edge
        ctx.stroke();                           // Render the guide line
        ctx.fillText(tick.toFixed(2), left - 8, y); // Label the tick
    }

    const xTickCount = 5;                       // Number of time ticks
    ctx.textAlign = "center";                   // Center x tick labels
    ctx.textBaseline = "top";                   // Place x tick labels below the axis

    for (let i = 0; i <= xTickCount; i++) {     // Draw each time tick
        const seconds = (duration * i) / xTickCount; // Compute the tick time
        const x = xFromTime(seconds);           // Convert the tick to an x-coordinate
        ctx.beginPath();                        // Start a new path
        ctx.moveTo(x, top);                     // Start at the top of the plot
        ctx.lineTo(x, top + plotHeight);        // Draw down to the x-axis
        ctx.stroke();                           // Render the vertical guide
        ctx.fillText(seconds.toFixed(2), x, top + plotHeight + 8); // Label the tick
    }


    // Draw simple x and y axes

    ctx.strokeStyle = "#cccccc";                // Match the site border color
    ctx.beginPath();                            // Start a new path
    ctx.moveTo(left, top);                      // Start at the top of the y-axis
    ctx.lineTo(left, top + plotHeight);         // Draw the y-axis
    ctx.lineTo(left + plotWidth, top + plotHeight); // Draw the x-axis
    ctx.stroke();                               // Render the axes


    if (!signal.length) {                       // Stop if there is no signal to draw
        return;                                 // Leave the empty labeled plot visible
    }


    // Draw control signal

    ctx.beginPath();                            // Start a new path
    ctx.strokeStyle = "#536b60";                // Use the site accent color
    ctx.lineWidth = 2;                          // Use a clear trajectory line

    let drawing = false;                        // Track whether a line is currently open

    for (let i = 0; i < signal.length; i++) {   // Iterate over signal values

        const value = signal[i];                // Read the current control value
        const seconds = time[i] ?? 0;           // Read the matching timestamp

        if (value === null || Number.isNaN(value)) { // Skip missing values
            drawing = false;                    // Break the line at gaps
            continue;                           // Move to the next sample
        }

        const x = xFromTime(seconds);           // Map time to x-coordinate
        const y = yFromValue(value);            // Map the control value to y-coordinate

        if (!drawing) {                         // Start a new segment after a gap
            ctx.moveTo(x, y);                   // Set the starting point
            drawing = true;                     // Mark the line as open
        } else {                                // Continue an existing segment
            ctx.lineTo(x, y);                   // Connect to the next point
        }

    }

    ctx.stroke();                               // Render the signal


    // Draw sample markers

    ctx.fillStyle = "#536b60";                  // Use the same accent color for markers

    for (let i = 0; i < signal.length; i++) {   // Iterate over signal values

        const value = signal[i];                // Read the current control value
        const seconds = time[i] ?? 0;           // Read the matching timestamp

        if (value === null || Number.isNaN(value)) { // Skip missing values
            continue;                           // Do not mark gaps
        }

        ctx.beginPath();                        // Start a new marker
        ctx.arc(xFromTime(seconds), yFromValue(value), 2.5, 0, 2 * Math.PI); // Draw a small circle
        ctx.fill();                             // Fill the marker
    }

}


// Register event listeners

fileInput.addEventListener("change", loadAudio); // Load selected audio file
extractButton.addEventListener("click", extractControlSignal); // Extract the control signal


// Initialize control signal

drawSignal([], []);                           // Start with an empty labeled plot
