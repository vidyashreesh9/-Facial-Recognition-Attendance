import uvicorn
from fastapi import FastAPI, File, UploadFile, Form
from fastapi.middleware.cors import CORSMiddleware
import face_recognition
import numpy as np
import io
from PIL import Image
import datetime

app = FastAPI()

# CORS middleware to allow frontend to communicate with backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory database for registered users and attendance
known_face_encodings = []
known_face_names = []
attendance_log = {}

@app.post("/register")
async def register(file: UploadFile = File(...), name: str = Form(...)):
    """
    Registers a new user.
    - Receives an image file and a name.
    - Extracts face encoding from the image.
    - Stores the encoding and name.
    """
    contents = await file.read()
    image = Image.open(io.BytesIO(contents)).convert("RGB")
    image_np = np.array(image)
    
    face_encodings = face_recognition.face_encodings(image_np)
    
    if len(face_encodings) == 1:
        encoding = face_encodings[0]
        if any(np.allclose(encoding, existing_encoding) for existing_encoding in known_face_encodings):
            return {"status": "error", "message": "Face already registered."}
        
        known_face_encodings.append(encoding)
        known_face_names.append(name)
        return {"status": "success", "name": name}
    elif len(face_encodings) > 1:
        return {"status": "error", "message": "More than one face found in the image."}
    else:
        return {"status": "error", "message": "No face found in the image."}

@app.post("/recognize")
async def recognize(file: UploadFile = File(...)):
    """
    Recognizes a face from an image and marks attendance.
    - Receives an image file.
    - Compares the face with registered faces.
    - Logs attendance with a timestamp.
    """
    contents = await file.read()
    image = Image.open(io.BytesIO(contents)).convert("RGB")
    image_np = np.array(image)
    
    face_locations = face_recognition.face_locations(image_np)
    face_encodings = face_recognition.face_encodings(image_np, face_locations)
    
    recognized_name = "Unknown"
    for face_encoding in face_encodings:
        matches = face_recognition.compare_faces(known_face_encodings, face_encoding)
        name = "Unknown"
        
        face_distances = face_recognition.face_distance(known_face_encodings, face_encoding)
        if len(face_distances) > 0:
            best_match_index = np.argmin(face_distances)
            if matches[best_match_index]:
                name = known_face_names[best_match_index]
                
                # Log attendance
                today = str(datetime.date.today())
                if name not in attendance_log:
                    attendance_log[name] = {}
                
                if today not in attendance_log[name]:
                     attendance_log[name][today] = str(datetime.datetime.now())
                     recognized_name = name

    if recognized_name != "Unknown":
        return {"status": "success", "name": recognized_name, "timestamp": attendance_log[recognized_name][str(datetime.date.today())]}
    else:
        return {"status": "error", "message": "Face not recognized."}

@app.get("/attendance")
async def get_attendance():
    """
    Returns the attendance log.
    """
    return attendance_log

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
