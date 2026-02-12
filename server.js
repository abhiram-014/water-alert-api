require("dotenv").config();

const express = require("express");
const admin = require("firebase-admin");
const twilio = require("twilio");

const app = express();
app.use(express.json());

// 🔐 Load Firebase service account from ENV
const serviceAccount = JSON.parse(
  process.env.FIREBASE_SERVICE_ACCOUNT
);

// 🔥 Initialize Firebase
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: process.env.FIREBASE_DATABASE_URL,
});

console.log("✅ Firebase initialized");

const db = admin.database();

// 📲 Initialize Twilio
const client = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

// 📩 Send SMS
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

let alertSent = false;

console.log("🔥 Attaching Firebase listener...");

db.ref("sensorData").on(
  "value",
  async (snapshot) => {
    const data = snapshot.val();

    if (!data || data.waterLevel === undefined) return;

    const level = data.waterLevel;

    console.log("💧 Water Level:", level);

    if (level > 85 && !alertSent) {
      console.log("🚨 Sending alert...");
      await sendSMS(
        `🚨 ALERT! Water level is ${level}. Above safe limit!`
      );
      alertSent = true;
    }

    if (level <= 85 && alertSent) {
      console.log("✅ Water back to safe range.");
      alertSent = false;
    }
  },
  (error) => {
    console.error("❌ Firebase Listener Error:", error);
  }
);

app.get("/", (req, res) => {
  res.send("Backend + Firebase + Twilio connected!");
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
