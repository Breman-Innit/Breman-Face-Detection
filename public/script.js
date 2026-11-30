const imageInput = document.getElementById("imageInput");
const uploadArea = document.getElementById("uploadArea");
const browseButton = document.getElementById("browseButton");
const imagePreview = document.getElementById("imagePreview");
const imageStage = document.getElementById("imageStage");
const boundingBoxes = document.getElementById("boundingBoxes");
const uploadMessage = document.getElementById("uploadMessage");
const detectButton = document.getElementById("detectButton");
const statusMessage = document.getElementById("statusMessage");
const resultsCard = document.getElementById("resultsCard");
const results = document.getElementById("results");

let selectedImage = null;

// Open the file picker
browseButton.addEventListener("click", (event) => {
    event.stopPropagation();
    imageInput.click();
});

uploadArea.addEventListener("click", () => {
    imageInput.click();
});

// Handle image selection
imageInput.addEventListener("change", () => {
    const file = imageInput.files[0];

    if (file) {
        displayImage(file);
    }
});

// Display the selected image
function displayImage(file) {
    if (!file.type.startsWith("image/")) {
        statusMessage.textContent = "Please select a valid image.";
        return;
    }

    selectedImage = file;

    const imageURL = URL.createObjectURL(file);

    imagePreview.src = imageURL;
    imagePreview.hidden = false;
    imageStage.hidden = false;
    uploadMessage.hidden = true;
    clearBoundingBoxes();

    detectButton.disabled = false;
    statusMessage.textContent = "Image ready for detection.";

    resultsCard.hidden = true;
}

// Drag and drop support
uploadArea.addEventListener("dragover", (event) => {
    event.preventDefault();
    uploadArea.style.borderColor = "#2340e0";
});

uploadArea.addEventListener("dragleave", () => {
    uploadArea.style.borderColor = "#c5cce0";
});

uploadArea.addEventListener("drop", (event) => {
    event.preventDefault();
    uploadArea.style.borderColor = "#c5cce0";

    const file = event.dataTransfer.files[0];

    if (file) {
        displayImage(file);
    }
});

// Send image to Flask backend
detectButton.addEventListener("click", async() => {
    if (!selectedImage) return;

    detectButton.disabled = true;
    statusMessage.textContent = "Detecting faces... Please wait.";
    resultsCard.hidden = true;

    const formData = new FormData();
    formData.append("file", selectedImage);

    try {
        const response = await fetch("/api/predict", {
            method: "POST",
            body: formData
        });

        const data = await response.json();
        console.log("FULL RESPONSE:", JSON.stringify(data, null, 2));

        if (!response.ok) {
            throw new Error(data.error || "Detection failed.");
        }

        displayResults(data);

        statusMessage.textContent = "Detection completed successfully.";

    } catch (error) {
        statusMessage.textContent = error.message;
    } finally {
        detectButton.disabled = false;
    }
});

// Display prediction information
function displayResults(data) {
    results.innerHTML = "";
    clearBoundingBoxes();

    const images = data.images || [];

    if (images.length === 0) {
        results.textContent = "The model returned no image results.";
        resultsCard.hidden = false;
        return;
    }

    const detections = images.flatMap(image => image.results || []);
    drawBoundingBoxes(detections);

    if (detections.length === 0) {
        results.textContent = "No faces detected in this image.";
    } else {
        const heading = document.createElement("p");
        heading.textContent = `Faces detected: ${detections.length}`;
        results.appendChild(heading);

        detections.forEach((detection, index) => {
            const item = document.createElement("p");

            const confidence = (detection.confidence * 100).toFixed(2);
            const name = detection.name || "Face";

            item.textContent = `${index + 1}. ${name} — ${confidence}% confidence`;

            results.appendChild(item);
        });
    }

    resultsCard.hidden = false;
}

function drawBoundingBoxes(detections) {
    if (!imagePreview.complete || !imagePreview.naturalWidth) {
        imagePreview.addEventListener("load", () => drawBoundingBoxes(detections), { once: true });
        return;
    }

    boundingBoxes.width = imagePreview.naturalWidth;
    boundingBoxes.height = imagePreview.naturalHeight;
    const context = boundingBoxes.getContext("2d");
    const displayWidth = imagePreview.clientWidth || imagePreview.naturalWidth;
    context.lineWidth = Math.max(2, imagePreview.naturalWidth / displayWidth * 3);
    context.strokeStyle = "#ff3b30";

    detections.forEach((detection) => {
        const coordinates = getBoxCoordinates(detection);
        if (!coordinates) return;

        const { x1, y1, x2, y2 } = coordinates;
        context.strokeRect(x1, y1, x2 - x1, y2 - y1);
    });
}

function clearBoundingBoxes() {
    boundingBoxes.width = 0;
    boundingBoxes.height = 0;
}

function getBoxCoordinates(detection) {
    if (!detection || typeof detection !== "object") return null;
    const box = detection.box || detection.bbox || detection;
    if (!box) return null;

    let coordinates;
    if (Array.isArray(box.xyxy) && box.xyxy.length >= 4) {
        coordinates = box.xyxy.slice(0, 4);
    } else if (Array.isArray(box) && box.length >= 4) {
        coordinates = box.slice(0, 4);
    } else if (["x1", "y1", "x2", "y2"].every((key) => box[key] !== undefined)) {
        coordinates = [box.x1, box.y1, box.x2, box.y2];
    } else if (["x", "y", "width", "height"].every((key) => box[key] !== undefined)) {
        coordinates = [box.x, box.y, Number(box.x) + Number(box.width), Number(box.y) + Number(box.height)];
    }

    if (!coordinates) return null;
    const [x1, y1, x2, y2] = coordinates.map(Number);
    return [x1, y1, x2, y2].every(Number.isFinite) ? { x1, y1, x2, y2 } : null;
}