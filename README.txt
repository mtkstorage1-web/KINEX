Continuity Camera pairing
Open Devices → Connect Mac + iPhone. Allow camera access and keep one person visible to both cameras at right angles. Each view automatically follows the sole visible person, including after a dropout. This does not verify identity. KINEX lists the cameras the browser exposes, checks for the iPhone for up to 10 seconds and attempts to put the built-in Mac camera first. If a device uses an unfamiliar name, select the main camera manually under Setup, then choose the phone in the side dropdown and Start side view.
If missing, connect by USB, trust the Mac, lock and mount your phone. Look in FaceTime → Video, then quit FaceTime before returning to Devices → Refresh. If FaceTime sees the phone but the browser does not, check camera permission and try desktop Chrome. If two streams fail, test one camera with Setup → Use iPhone. See https://support.apple.com/en-us/102546

KINEX 12 • Individual tracker checks
Flash the included v11 sketch on each board. Older firmware can show measurements but cannot report a missing chip. Use the included bridge.py for Wi-Fi. Each tracker needs its own ID.

Run this check for each glove, the waist and both ankles
1. Power the ESP32. On means KINEX received a sample or diagnostic packet within the past second. No signal or Link lost means check the power switch, USB or network. A silent board's power state cannot be established remotely.
2. Hold still through calibration. Not detected means no expected MPU6050 ID responded at 0x68 or 0x69. Read error means communication failed. Power down before checking wiring. Hold still means calibration needs a retry. Firmware automatically retries.
3. Streaming means samples are arriving. Rotate just that unit to check Moving and verify its row. Still is normal at rest. Moving uses a 25 deg/s rotation or 0.15 g deviation threshold and a short display hold. This checks response, not measurement accuracy.
4. Mark worn is a manual toggle. It clears after signal loss. For optional automatic detection, connect a normally open dry contact between an available GPIO (e.g. GPIO4 if free on your board) and GND, closing the contact when the buckle closes. Set STRAP_PIN to that GPIO and flash again. Leave -1 without the contact. The contact reports buckle state only. A closed buckle does not verify body contact.
5. Count shows units streaming valid axes. A board reporting a fault stays visible but is excluded from tracking. USB takes precedence for matching IDs.

KINEX • Hardware prototype
Start with one tracker over USB. The dashboard shows only received sensor readings.

1  Camera
Run python3 bridge.py from the extracted directory on your Mac. Open http://127.0.0.1:8765 in Chrome. Select the built-in Mac camera in Setup. If a different camera automatically opens, stop it in the picker first. Select your body and confirm. To add an iPhone for side tracking, lock and mount it, choose Refresh in Devices, then Start side view. Use the side dropdown for a custom camera name. Use Setup → Use iPhone instead for single-camera tracking on iPhone. Simultaneous streams depend on macOS and browser support. In Motion Lab, select the same person in the side image and confirm. Green lines show the independent side pose. Elbow and knee angles are 2D projections from the better-visible limb. The two views are not synchronized or fused. Main tracking drives the avatar and sports scores. Stop camera ends both feeds. USB sensors remain active until disconnected.

2  Wire one 3.3 V compatible MPU6050 breakout with power disconnected
For the ESP32-C3 Super Mini sketch defaults connect VCC to 3V3, GND to GND, SDA to GPIO8 and SCL to GPIO9. Check the board pinout and edit SDA_PIN and SCL_PIN for your board. Classic ESP32 boards often use 21 and 22. The sketch checks 0x68 and 0x69. Use one MPU6050 per ESP32.

3  Flash
Open KINEX_IMU/KINEX_IMU.ino in Arduino IDE with Espressif's esp32 board package installed. Select your board and port. For native USB C3 boards enable USB CDC On Boot. Leave SSID blank for USB only. Upload. Hold still during startup for gyro bias calibration. Close Serial Monitor. Click Connect USB in desktop Chrome and choose the serial port. One USB port at a time. Use a USB data cable. If no data, disconnect in KINEX and check Serial Monitor at 230400 baud, then close it and reconnect. Reset the board if needed.

4  Verify
Left glove should show USB. At rest the combined acceleration magnitude should be near 1 g and gyro readings near zero. Rotate gently and see gyro values change. Unplug to check Offline. Sensor axes follow the board. No absolute position or height is inferred. The firmware aims for 100 samples/sec and the panel refreshes 10 times/sec. It displays recent readings, not every peak.

5  Wireless
Set a unique ID per tracker from the list below. Edit SSID, PASSWORD and macIP in your private sketch only. Find the Mac IPv4 address in System Settings → Wi-Fi → Details → TCP/IP. Use a trusted local network with 2.4 GHz support and no client isolation. Upload again. Do not share the configured sketch. Keep the Mac receiver running and allow incoming UDP 4210 on the trusted network. UDP packets are unauthenticated. USB takes priority for duplicate IDs. The hosted version supports USB directly, while Wi-Fi requires the local page.

KINEX Motion Lab • Local edition
Canvas opens in Pointer mode. Use P, D and E or the onscreen toolbar. Pinch thumb and index finger to draw or erase. Mouse and touch also work. Undo, redo, clear and save are in Drawing tools. PNG files contain only ink. Save before reloading.
Camera and wearable prototype. Click Enable camera and allow access. With permission already granted, the camera starts automatically on opening. Use Stop camera to release it.
On a Mac, extract this folder, open Terminal in it, and run python3 bridge.py
Python 3.9+ recommended. The site opens at http://127.0.0.1:8765
Allow camera access. Ctrl+C in Terminal closes the server. Keep dist next to bridge.py.
All camera models are bundled locally (MediaPipe Tasks Vision 0.10.22-rc.20250304, Google hand_landmarker and pose_landmarker_lite float16 v1).
To try sensors, use a trusted Wi-Fi network. Allow UDP 4210 from your LAN. Each ESP32 must send one JSON datagram per sample to your computer's LAN IP on port 4210, with acceleration in g and angular speed in degrees per second:
{"id":"left_hand","ax":0,"ay":0,"az":1,"gx":0,"gy":95,"gz":0}
IDs: left_hand, right_hand, waist, left_ankle, right_ankle
Setup shows angular speed. Session CSV includes angular speeds alongside camera measurements. Data expires in one second.
Gesture classification is camera-based. This version has no haptic output or clinical motion scoring.

Grab mode: Start camera, select Grab, then pinch the cube. Open your fingers while moving to launch, or slow down before opening to place. Reset retrieves the cube. Two pinches rotate and resize. The dots show a short projected arc.
Power is based on the palm trajectory and its change in speed in the camera plane. The acceleration readout is an estimate in screen pixels per second squared. If the corresponding wrist is identified and glove packets are available, the recent acceleration magnitude deviation from 1 g provides a limited boost. Direction always comes from the camera.

Avatar opens first. Allow camera access, face the camera, and keep shoulders visible. Choose Full body for standing or Upper body for seated use. Drag the 3D stage to orbit. Camera inset hides the inset without stopping the camera. Stop camera releases the stream. This is a fixed-proportion robot driven by MediaPipe's estimated pose and hand landmarks, not a reconstruction of your appearance or exact room position. The model stays centered. A WebGL-capable browser is required. Three.js r160 is bundled, see dist/THREE-LICENSE.txt.

KINEX Sports
Choose a sport and one of three drills. Learn previews each reference movement, with numbered phases, playback speed and pause. Start the camera, then choose Follow the coach. The current step waits for a pose match. Practice runs a timed round. Adaptive mode raises the required match after each rep.
Ghost overlays the two 3D characters. Rotate changes the viewpoint. Inset cycles to a camera view with a 2D guide, then video off, then inset again. Video off only hides the picture. Use Stop camera to release it.
End a session using Finish & review. Analysis shows recent summaries by sport. Replay uses the latest session's landmarks in this tab (up to 2800 samples); no raw video is saved. Up to 100 summaries are stored in local browser storage. Export CSV saves summaries for the selected sport.
Scores compare 3D segment directions to illustrative reference poses. They do not measure ball contact, impact force or medical fitness. The drills use only the camera. Use empty hands and no ball.

Apple Continuity Camera
Open KINEX on your Mac. Put your locked iPhone in landscape orientation nearby with the rear camera facing you. Turn on Wi-Fi and Bluetooth and use the same Apple Account with two-factor authentication. Under Camera source, choose Use iPhone. If the label is different, select the device manually and click Use selected camera. The browser must have camera permission. If it does not list the phone, connect by USB, trust the Mac, lock the phone and select Refresh. See https://support.apple.com/en-us/102546

Automatic tracking
Both views acquire a visible torso automatically. Keep one person in both views. With additional people, each camera independently prefers its previous target, then a central subject. Identity is not verified across views. Adjust framing with the aspect ratio and crop controls.

First-person view
Start your main camera, select Avatar → First-person POV. Raise your hands and adjust Look down to frame them. The virtual camera follows estimated head movement in a 3D studio. It does not reproduce the physical room or track eye gaze. Keep your face, shoulders and hands visible. Return with Full body or Upper body. Requires WebGL.

Device dashboard
Choose Devices in the header for main and side camera controls, USB, local Wi-Fi, and the five tracker channels. Select a tile to inspect X, Y and Z. Mini graphs show acceleration. The larger graphs show acceleration including gravity and angular velocity in board coordinates. Each plot scales independently. Choose a 5, 10 or 30 second window. Freeze holds the graph snapshot while the diagnostics table and 30-second in-memory buffer continue updating. Resume returns to the latest readings. Plots use dashboard updates at about 10 Hz, so rapid peaks can be missed. Sensor waveforms are not saved on reload. Motion Lab sessions can continue while inspecting Devices.

Avatar movement recognition
The starter model uses nearest-neighbor classification with dynamic time warping on 15 synthetic drill sequences. It compares relative bone directions, so position and body size have little effect. Match labels are estimates. Accuracy on people has not been measured.
In Avatar, open Teach a movement. Enter a label and record a 2-second repetition after the countdown. Repeat 3–5 times with your whole body visible. Up to 60 labeled feature sequences are stored locally in this browser, without video. Undo last removes the most recent example. Clearing site data removes all examples.
Spine and neck motion is estimated from the hip, shoulder and head landmarks. Drag to orbit or change elevation.

Boxing • Muay Thai
Choose Boxing for free play or a 45-second reaction round. Choose your lead hand, start the camera, and stand in view. Return to a relaxed guard between actions. Raise both hands for a high guard. The front camera works alone. An optional perpendicular side camera contributes depth. The fighter performs authored clips triggered by detected motion, with no live pose retargeting in this mode.
Technique vocabulary references include https://muaythai.com/muay-thai-techniques/ and https://www.ambushmuaythai.com/foundations . The coordinates and timing in strikes.js are illustrative original keyframes. Detection uses normalized distances, motion history and thresholds. The tests use synthetic poses and do not measure accuracy on athletes. No athlete recordings or trained strike classifier are bundled.

Dynamic boxing stance and 3D tracking
Stand upright in view and press Recenter to establish your baseline. Keep both feet visible where possible. Crouch depth is estimated from chest travel and the supporting leg. The fighter blends that estimate into its authored strikes. The percentage describes the animation range, not a physical measurement.
Setup lets you change the front model. Full is the default on both cameras. Heavy trades speed for model complexity. Lite is available for slower devices. The side camera stays on Full.
Google MediaPipe Pose Landmarker float16 v1 models, retrieved unmodified from:
https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task
https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/1/pose_landmarker_heavy.task
