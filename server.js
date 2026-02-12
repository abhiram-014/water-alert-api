require("dotenv").config();

const express = require("express");
const admin = require("firebase-admin");
const twilio = require("twilio");

const app = express();
app.use(express.json());

// 🔐 Load Firebase service account
const serviceAccount = require("./serviceAccountKey.json");

// 🔥 Initialize Firebase
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL:
    "https://smartwatersystem-74f77-default-rtdb.asia-southeast1.firebasedatabase.app",
});

console.log("✅ Firebase initialized");

// 📡 Get database reference
const db = admin.database();

// 📲 Initialize Twilio
const client = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

// 📩 Send SMS function
async function sendSMS(message) {
  try {
    const msg = await client.messages.create({
      body: message,
      from: process.env.TWILIO_PHONE,
      to: process.env.ALERT_PHONE,
    });

    console.log("✅ SMS Sent:", msg.sid);
  } catch (err) {
    console.error("❌ SMS Error:", err.message);
  }
}

// 🚨 Anti-spam flag
let alertSent = false;

console.log("🔥 Attaching Firebase listener...");

// 🔁 Real-time Firebase listener
db.ref("sensorData").on(
  "value",
  async (snapshot) => {
    const data = snapshot.val();

    console.log("📊 Sensor Data Changed:", data);

    if (!data) {
      console.log("⚠️ No sensorData found");
      return;
    }

    if (data.waterLevel === undefined) {
      console.log("⚠️ waterLevel field not found in database");
      return;
    }

    const level = data.waterLevel;

    console.log("💧 Current Water Level:", level);

    // 🚨 Alert when water level > 85
    if (level > 85 && !alertSent) {
      console.log("🚨 Water level above 85. Sending SMS...");
      await sendSMS(`🚨 ALERT! Water level is ${level}. Above safe limit!`);
      alertSent = true;
    }

    // Reset when safe
    if (level <= 85 && alertSent) {
      console.log("✅ Water level back to safe range.");
      alertSent = false;
    }
  },
  (error) => {
    console.error("❌ Firebase Listener Error:", error);
  }
);

console.log("🌐 Starting Express server...");

// Test route
app.get("/", (req, res) => {
  res.send("Backend + Firebase + Twilio connected!");
});

// Start server
app.listen(5000, () => {
  console.log("🚀 Server running on port 5000");
});
