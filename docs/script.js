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
const canvas = document.getElementById("control-signal");      // Signal canvas
const ctx = canvas.getContext("2d");                           // 2D drawing context


// Global variables

let audioURL = null;          // Temporary URL for the audio file
const numSamples = 1000;      // Number of control signal samples


// Load the selected audio file

function loadAudio(event) {                                    // Handle file-input changes

    const file = event.target.files[0];       // Get the selected file

    if (!file) return;                        // Exit if no file was selected

    if (audioURL) {                           // Check for a previous file
        URL.revokeObjectURL(audioURL);        // Release the previous URL
    }

    audioURL = URL.createObjectURL(file);     // Create a temporary local URL

    audioPlayer.src = audioURL;               // Assign the file to the player

    audioPlayer.load();                       // Load the audio and metadata

}



// Generate one period of a sine wave

function generateSineWave(numSamples) {                        // Build a placeholder signal

    const signal = [];                         // Initialize an empty array

    for (let i = 0; i < numSamples; i++) {      // Iterate over all samples

        const t = i / (numSamples - 1);        // Normalize time to [0, 1]

        const value = Math.sin(2 * Math.PI * t); // Calculate sine amplitude

        signal.push(value);                    // Append value to the array

    }

    return signal;                             // Return the control signal

}



// Draw a control signal with values in [-1, 1]

function drawSignal(signal) {                                  // Plot a signal on the canvas

    const width = canvas.width;                 // Get canvas width
    const height = canvas.height;               // Get canvas height
    const padding = 20;                         // Reserve space around the curve

    ctx.clearRect(0, 0, width, height);          // Clear previous drawing


    // Draw horizontal zero line

    ctx.beginPath();                            // Start a new path
    ctx.strokeStyle = "#cccccc";                // Set axis color
    ctx.lineWidth = 1;                          // Set axis thickness
    ctx.moveTo(0, height / 2);                  // Start at the left edge
    ctx.lineTo(width, height / 2);              // Draw to the right edge
    ctx.stroke();                               // Render the axis


    // Draw control signal

    ctx.beginPath();                            // Start a new path
    ctx.strokeStyle = "#536b60";                // Set signal color
    ctx.lineWidth = 3;                          // Set signal thickness

    for (let i = 0; i < signal.length; i++) {   // Iterate over signal values

        const t = i / (signal.length - 1);      // Normalize sample position

        const x = t * width;                    // Map time to x-coordinate

        const y = height / 2                    // Start at vertical center
                - signal[i]                     // Invert the signal vertically
                * (height / 2 - padding);      // Scale amplitude to pixels

        if (i === 0) {                          // Handle the first sample

            ctx.moveTo(x, y);                   // Set the starting point

        } else {                                // Handle remaining samples

            ctx.lineTo(x, y);                   // Connect to the next point

        }

    }

    ctx.stroke();                               // Render the signal

}


// Register event listeners

fileInput.addEventListener("change", loadAudio); // Load selected audio file


// Initialize control signal

const controlSignal = generateSineWave(numSamples); // Generate placeholder signal

drawSignal(controlSignal);                         // Draw initial signal
