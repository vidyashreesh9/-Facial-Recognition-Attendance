import React, { useState, useRef, useCallback } from 'react';
import Webcam from 'react-webcam';
import axios from 'axios';
import './App.css';

const API_URL = 'http://127.0.0.1:8000';

function App() {
  const webcamRef = useRef<Webcam>(null);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [attendance, setAttendance] = useState<any>({});

  const videoConstraints = {
    width: 1280,
    height: 720,
    facingMode: 'user',
  };

  const capture = useCallback(() => {
    if (webcamRef.current) {
      const imageSrc = webcamRef.current.getScreenshot();
      return imageSrc;
    }
    return null;
  }, [webcamRef]);

  const dataURLtoFile = (dataurl: string, filename: string) => {
    const arr = dataurl.split(',');
    const mime = arr[0].match(/:(.*?);/)![1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new File([u8arr], filename, { type: mime });
  };

  const handleRegister = async () => {
    const imageSrc = capture();
    if (imageSrc && name) {
      const file = dataURLtoFile(imageSrc, `${name}.jpeg`);
      const formData = new FormData();
      formData.append('file', file);
      formData.append('name', name);

      try {
        const response = await axios.post(`${API_URL}/register`, formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        });
        setMessage(`Registration status: ${response.data.status} - ${response.data.message || response.data.name}`);
      } catch (error: any) {
        setMessage(`Registration failed: ${error.response?.data?.message || error.message}`);
      }
    } else {
      setMessage('Please enter a name and allow webcam access.');
    }
  };

  const handleRecognize = async () => {
    const imageSrc = capture();
    if (imageSrc) {
      const file = dataURLtoFile(imageSrc, 'recognition.jpeg');
      const formData = new FormData();
      formData.append('file', file);

      try {
        const response = await axios.post(`${API_URL}/recognize`, formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        });
        setMessage(`Recognition status: ${response.data.status} - ${response.data.message || response.data.name}`);
        if(response.data.status === 'success') {
          fetchAttendance();
        }
      } catch (error: any) {
        setMessage(`Recognition failed: ${error.response?.data?.message || error.message}`);
      }
    }
  };

  const fetchAttendance = async () => {
    try {
      const response = await axios.get(`${API_URL}/attendance`);
      setAttendance(response.data);
    } catch (error) {
      console.error('Failed to fetch attendance', error);
    }
  };

  React.useEffect(() => {
    fetchAttendance();
  }, []);

  return (
    <div className="App">
      <header className="App-header">
        <h1>Facial Recognition Attendance</h1>
        <div className="container">
          <div className="webcam-section">
            <Webcam
              audio={false}
              ref={webcamRef}
              screenshotFormat="image/jpeg"
              videoConstraints={videoConstraints}
              className="webcam"
            />
            <div className="controls">
              <button onClick={handleRecognize}>Mark Attendance</button>
            </div>
          </div>
          <div className="registration-section">
            <h2>Register New User</h2>
            <input
              type="text"
              placeholder="Enter Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button onClick={handleRegister}>Register</button>
          </div>
        </div>
        <div className="message">
          <p>{message}</p>
        </div>
        <div className="attendance-log">
          <h2>Attendance Log</h2>
          <button onClick={fetchAttendance}>Refresh Log</button>
          <pre>{JSON.stringify(attendance, null, 2)}</pre>
        </div>
      </header>
    </div>
  );
}

export default App;
