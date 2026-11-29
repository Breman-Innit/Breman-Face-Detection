
import os
import requests

from flask import Flask, request, jsonify, send_from_directory
from dotenv import load_dotenv

# Load credentials from backend/.env
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, ".env"))

# Frontend directory
FRONTEND_DIR = os.path.join(BASE_DIR, "..", "frontend")

# Create Flask application
app = Flask(
    __name__,
    static_folder=FRONTEND_DIR,
    static_url_path=""
)


@app.route("/")
def home():
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.route("/api/predict", methods=["POST"])
def predict():

    # Check whether an image was uploaded
    if "file" not in request.files:
        return jsonify({"error": "Please upload an image."}), 400

    image = request.files["file"]

    if not image.filename:
        return jsonify({"error": "No image selected."}), 400

    # Get Ultralytics deployment credentials
    endpoint = os.getenv("ULTRALYTICS_ENDPOINT")
    api_key = os.getenv("ULTRALYTICS_API_KEY")

    if not endpoint or not api_key:
        return jsonify({
            "error": "Deployment credentials are not configured."
        }), 500

    try:
        # Send image to the hosted Ultralytics model
        response = requests.post(
            f"{endpoint.rstrip('/')}/predict",

            headers={
                "Authorization": f"Bearer {api_key}"
            },

            files={
                "file": (
                    image.filename,
                    image.stream,
                    image.mimetype or "application/octet-stream"
                )
            },

            # Match the Ultralytics Predict settings
            data={
                "conf": 0.25,
                "iou": 0.5,
                "imgsz": 640
            },

            timeout=120
        )

        # Read prediction response
        try:
            result = response.json()
        except ValueError:
            result = {
                "error": "The prediction service returned an invalid response."
            }

        return jsonify(result), response.status_code

    except requests.RequestException as error:
        return jsonify({
            "error": "Could not connect to the prediction service.",
            "details": str(error)
        }), 502


if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True
    )
