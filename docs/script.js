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
const spectrogramStatus = document.getElementById("spectrogram-status"); // Spectrogram status text
const canvas = document.getElementById("control-signal");      // Signal canvas
const ctx = canvas.getContext("2d");                           // 2D drawing context
const spectrogramCanvas = document.getElementById("spectrogram"); // Spectrogram canvas
const spectrogramCtx = spectrogramCanvas.getContext("2d");     // Spectrogram drawing context


// Global variables

let audioURL = null;          // Temporary URL for the audio file
let selectedFile = null;      // Currently loaded audio file
let spectrogramRequestId = 0; // Ignore outdated spectrogram responses
let lastSpectrogram = null;   // Last spectrogram drawn on the canvas
let lastSignalTime = [];      // Last control-signal timestamps
let lastSignal = [];          // Last control-signal values


// Read a color from the page stylesheet

function siteColor(name) {                                     // Look up a CSS color variable

    return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); // Return the current value

}


function graphFont(sizePx) {                                   // Match canvas text to the body typeface

    const family = getComputedStyle(document.body).fontFamily; // Read the body font stack
    return `${sizePx}px ${family}`;             // Build a canvas font string

}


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
    spectrogramStatus.textContent = "Waiting for the audio player to load..."; // Show spectrogram wait state

    drawSpectrogram(null);                    // Clear the previous spectrogram
    drawSignal([], []);                       // Clear the previous control signal

}



// Load the spectrogram after the audio player has loaded the file

async function loadSpectrogram() {                             // Compute and display the spectrogram

    if (!selectedFile) {                      // Require a loaded file
        return;                               // Stop if no file is loaded
    }

    const requestId = ++spectrogramRequestId; // Mark this spectrogram request
    spectrogramStatus.textContent = "Loading spectrogram..."; // Show the loading message
    drawSpectrogram(null);                    // Clear the previous spectrogram

    const formData = new FormData();          // Create a multipart upload body
    formData.append("file", selectedFile);    // Attach the loaded audio file

    try {
        const response = await fetch("/spectrogram", { // Call the backend spectrogram endpoint
            method: "POST",                   // Upload the file with POST
            body: formData,                   // Send the multipart file data
        });

        const data = await response.json();   // Read the JSON response

        if (requestId !== spectrogramRequestId) { // Ignore a response for an older file
            return;                           // Keep the newer spectrogram request
        }

        if (!response.ok) {                   // Handle backend errors
            throw new Error(data.detail || "Spectrogram failed."); // Use the backend error message
        }

        drawSpectrogram(data);                // Draw the returned spectrogram
        spectrogramStatus.textContent = "Spectrogram loaded."; // Show success
    } catch (error) {                         // Handle network or spectrogram errors
        if (requestId !== spectrogramRequestId) { // Ignore errors from an older file
            return;                           // Keep the newer spectrogram request
        }

        spectrogramStatus.textContent = error.message; // Show the error message
    }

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



// Draw a spectrogram with time on the x-axis and frequency on the y-axis

function spectrogramColor(value, minDb, maxDb) {                // Map a dB value to a classical spectrogram color

    const span = Math.max(maxDb - minDb, 1e-6); // Avoid division by zero
    const t = Math.min(Math.max((value - minDb) / span, 0), 1); // Normalize into [0, 1]
    const stops = [                             // Magma color stops from quiet to loud
        [0, 0, 4],
        [59, 15, 112],
        [140, 41, 129],
        [222, 73, 104],
        [252, 253, 191],
    ];
    const scaled = t * (stops.length - 1);      // Place the value between color stops
    const index = Math.min(Math.floor(scaled), stops.length - 2); // Choose the lower stop
    const localT = scaled - index;              // Blend amount toward the next stop
    const start = stops[index];                 // Lower color stop
    const end = stops[index + 1];               // Upper color stop
    const rgb = start.map((channel, i) => Math.round(channel + localT * (end[i] - channel))); // Blend the colors

    return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`; // Return a CSS color string

}


function frequencyTicks(maxFrequency) {                        // Build even frequency tick values

    const targetTicks = 5;                      // Aim for about five labeled ticks
    const rawStep = maxFrequency / targetTicks; // Unrounded spacing between ticks
    const magnitude = 10 ** Math.floor(Math.log10(Math.max(rawStep, 1))); // Order of magnitude of the step
    const residual = rawStep / magnitude;       // Step size relative to that magnitude
    const niceResidual = residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 5 ? 5 : 10; // Choose 1, 2, 5, or 10
    const step = niceResidual * magnitude;      // Even tick spacing in Hz
    const ticks = [];                           // Collect tick frequencies

    for (let frequency = 0; frequency <= maxFrequency + 1e-6; frequency += step) { // Step through even values
        ticks.push(frequency);                  // Store the current tick
    }

    return ticks;                               // Return the even tick list

}


function drawSpectrogram(spectrogram) {                        // Plot a spectrogram on the canvas

    lastSpectrogram = spectrogram;              // Remember the spectrogram for later redraws
    const width = spectrogramCanvas.width;      // Get canvas width
    const height = spectrogramCanvas.height;    // Get canvas height
    const left = 72;                            // Space for the y-axis label
    const right = 18;                           // Space at the right edge
    const top = 18;                             // Space above the plot
    const bottom = 48;                          // Space for the x-axis label
    const plotWidth = width - left - right;     // Width of the plotting area
    const plotHeight = height - top - bottom;   // Height of the plotting area
    const times = spectrogram?.time ?? [];      // Spectrogram timestamps
    const frequencies = spectrogram?.frequencies ?? []; // Spectrogram frequency bins
    const magnitudeDb = spectrogram?.magnitude_db ?? []; // Spectrogram dB values
    const duration = (                          // Time span shown on the x-axis
        Number.isFinite(audioPlayer.duration) && audioPlayer.duration > 0
            ? audioPlayer.duration              // Prefer the loaded audio duration
            : (times.length ? times[times.length - 1] : 1) // Otherwise use the last timestamp
    );
    const maxFrequency = frequencies.length ? frequencies[frequencies.length - 1] : 1; // Highest displayed frequency

    spectrogramCtx.clearRect(0, 0, width, height); // Clear previous drawing
    spectrogramCtx.fillStyle = siteColor("--background"); // Match the page background
    spectrogramCtx.fillRect(0, 0, width, height); // Fill the canvas


    // Convert data coordinates into canvas coordinates

    function xFromTime(seconds) {               // Map seconds to an x-coordinate
        return left + (seconds / duration) * plotWidth;
    }

    function yFromFrequency(frequency) {        // Map frequency to a y-coordinate
        return top + ((maxFrequency - frequency) / maxFrequency) * plotHeight;
    }


    if (magnitudeDb.length && times.length && frequencies.length) { // Draw the spectrogram image

        const image = spectrogramCtx.createImageData(magnitudeDb[0].length, magnitudeDb.length); // Create a pixel buffer
        let minDb = Infinity;                   // Start above any real dB value
        let maxDb = -Infinity;                  // Start below any real dB value

        for (const row of magnitudeDb) {        // Visit every spectrogram row
            for (const value of row) {          // Visit every spectrogram value
                if (value === null) {           // Skip missing values
                    continue;
                }
                if (value < minDb) {            // Track the quietest value
                    minDb = value;
                }
                if (value > maxDb) {            // Track the loudest value
                    maxDb = value;
                }
            }
        }

        for (let row = 0; row < magnitudeDb.length; row++) { // Visit frequency rows from low to high
            const imageRow = magnitudeDb.length - 1 - row; // Flip so high frequencies appear at the top

            for (let col = 0; col < magnitudeDb[row].length; col++) { // Visit time frames
                const value = magnitudeDb[row][col] ?? minDb; // Read the current dB value
                const color = spectrogramColor(value, minDb, maxDb); // Convert dB to a site color
                const match = color.match(/\d+/g).map(Number); // Parse the RGB channels
                const index = (imageRow * magnitudeDb[row].length + col) * 4; // Find the pixel offset

                image.data[index] = match[0];   // Write the red channel
                image.data[index + 1] = match[1]; // Write the green channel
                image.data[index + 2] = match[2]; // Write the blue channel
                image.data[index + 3] = 255;    // Make the pixel opaque
            }

        }

        const buffer = document.createElement("canvas"); // Create an offscreen canvas
        buffer.width = magnitudeDb[0].length;   // Match the spectrogram width
        buffer.height = magnitudeDb.length;     // Match the spectrogram height
        buffer.getContext("2d").putImageData(image, 0, 0); // Place the pixels on the buffer
        spectrogramCtx.imageSmoothingEnabled = false; // Keep the spectrogram cells sharp
        spectrogramCtx.drawImage(buffer, left, top, plotWidth, plotHeight); // Scale the image into the plot

    }


    // Draw axis labels

    spectrogramCtx.fillStyle = siteColor("--pink"); // Use the axis color for axis names
    spectrogramCtx.font = graphFont(16);        // Match the body typeface and size
    spectrogramCtx.textAlign = "center";        // Center the x-axis label
    spectrogramCtx.textBaseline = "alphabetic"; // Use the default text baseline
    spectrogramCtx.fillText("Time (s)", left + plotWidth / 2, height - 12); // Draw the x-axis label

    spectrogramCtx.save();                      // Store the current drawing state
    spectrogramCtx.translate(16, top + plotHeight / 2); // Move to the y-axis label position
    spectrogramCtx.rotate(-Math.PI / 2);        // Rotate the label vertically
    spectrogramCtx.fillText("Frequency (Hz)", 0, 0); // Draw the y-axis label
    spectrogramCtx.restore();                   // Restore the previous drawing state


    // Draw light guides and tick values

    spectrogramCtx.strokeStyle = siteColor("--yellow"); // Use the spectrogram yellow for guides
    spectrogramCtx.fillStyle = siteColor("--pink"); // Use the axis color for tick values
    spectrogramCtx.lineWidth = 1;               // Use thin guide lines
    spectrogramCtx.font = graphFont(14);        // Use a slightly smaller body typeface for ticks

    spectrogramCtx.textAlign = "right";         // Place y tick labels left of the axis
    spectrogramCtx.textBaseline = "middle";     // Vertically center y tick labels

    for (const frequency of frequencyTicks(maxFrequency)) { // Draw even frequency ticks
        const y = yFromFrequency(frequency);    // Convert the tick to a y-coordinate
        spectrogramCtx.fillText(frequency.toString(), left - 8, y); // Label the tick
    }

    const xTickCount = 5;                       // Number of time ticks
    spectrogramCtx.textAlign = "center";        // Center x tick labels
    spectrogramCtx.textBaseline = "top";        // Place x tick labels below the axis

    for (let i = 0; i <= xTickCount; i++) {     // Draw each time tick
        const seconds = (duration * i) / xTickCount; // Compute the tick time
        const x = xFromTime(seconds);           // Convert the tick to an x-coordinate
        spectrogramCtx.fillText(seconds.toFixed(2), x, top + plotHeight + 8); // Label the tick
    }


    // Draw simple x and y axes

    spectrogramCtx.strokeStyle = siteColor("--pink"); // Use the magma pink axis color
    spectrogramCtx.beginPath();                 // Start a new path
    spectrogramCtx.moveTo(left, top);           // Start at the top of the y-axis
    spectrogramCtx.lineTo(left, top + plotHeight); // Draw the y-axis
    spectrogramCtx.lineTo(left + plotWidth, top + plotHeight); // Draw the x-axis
    spectrogramCtx.stroke();                    // Render the axes

}


// Draw a normalized control signal against time

function drawSignal(time, signal) {                            // Plot a signal on the canvas

    lastSignalTime = time;                      // Remember the timestamps for later redraws
    lastSignal = signal;                        // Remember the values for later redraws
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
    ctx.fillStyle = siteColor("--background");  // Match the page background
    ctx.fillRect(0, 0, width, height);          // Fill the canvas


    // Convert data coordinates into canvas coordinates

    function xFromTime(seconds) {               // Map seconds to an x-coordinate
        return left + (seconds / duration) * plotWidth;
    }

    function yFromValue(value) {                // Map a control value to a y-coordinate
        return top + ((yMax - value) / (yMax - yMin)) * plotHeight;
    }


    // Draw axis labels

    ctx.fillStyle = siteColor("--pink");        // Use the axis color for axis names
    ctx.font = graphFont(16);                   // Match the body typeface and size
    ctx.textAlign = "center";                   // Center the x-axis label
    ctx.textBaseline = "alphabetic";            // Use the default text baseline
    ctx.fillText("Time (s)", left + plotWidth / 2, height - 12); // Draw the x-axis label

    ctx.save();                                 // Store the current drawing state
    ctx.translate(16, top + plotHeight / 2);    // Move to the y-axis label position
    ctx.rotate(-Math.PI / 2);                   // Rotate the label vertically
    ctx.fillText("Control value", 0, 0);        // Draw the y-axis label
    ctx.restore();                              // Restore the previous drawing state


    // Draw light guides and tick values

    ctx.strokeStyle = siteColor("--yellow");    // Use the spectrogram yellow for guides
    ctx.fillStyle = siteColor("--pink");        // Use the axis color for tick values
    ctx.lineWidth = 1;                          // Use thin guide lines
    ctx.font = graphFont(14);                   // Use a slightly smaller body typeface for ticks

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

    ctx.strokeStyle = siteColor("--pink");      // Use the magma pink axis color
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
    ctx.strokeStyle = siteColor("--accent");    // Keep the control signal in one color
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

    ctx.fillStyle = siteColor("--accent");      // Use the same single color for markers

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
audioPlayer.addEventListener("loadeddata", loadSpectrogram); // Load the spectrogram after the player is ready
extractButton.addEventListener("click", extractControlSignal); // Extract the control signal


// Initialize control signal

drawSpectrogram(null);                        // Start with an empty spectrogram
drawSignal([], []);                           // Start with an empty labeled plot

document.fonts.ready.then(() => {             // Redraw after the body font has loaded
    drawSpectrogram(lastSpectrogram);         // Refresh spectrogram labels in the body font
    drawSignal(lastSignalTime, lastSignal);   // Refresh control-signal labels in the body font
});
