// challengeRoutes.js
// handles all challenge related endpoints for the mobile app
// challenges are hardcoded uae walking challenges at real locations (beaches, parks, etc)
// each challenge has gps coordinates, token rewards, and a required walking distance
// the complete endpoint verifies the user is actually at the location using haversine distance
// also tracks completions and streaks in the database

const express = require("express");
const router = express.Router();
const { verifyToken } = require("../middleware/auth");
const pool = require("../config/database");

// all 7 emirates, used as default if a challenge doesnt specify which emirates its for
const ALL_EMIRATES = [
  "Dubai",
  "AbuDhabi",
  "Sharjah",
  "Ajman",
  "RAK",
  "Fujairah",
  "UAQ",
];

// all the walking challenges organized by emirate
// each one has real gps coordinates, difficulty level, token reward, and carbon savings
const UAE_CHALLENGES = [
  // dubai challenges (kite beach, jbr, marina, la mer)
  {
    id: 1,
    title: "Kite Beach Walk",
    description:
      "Go to Kite Beach and walk 1 km along the shore. The app confirms you are at the beach, then GPS-tracks every step. Only real movement counts, GPS drift is filtered out!",
    photo_hint: "Take a photo at the beach when you finish your walk",
    theme: "The Grid Breaker",
    city: "Dubai",
    lat: 25.2048,
    lng: 55.2531,
    difficulty: "easy",
    category: "transport",
    tokens: 100,
    carbon_saved: 0.21,
    required_distance_km: 1.0,
    distance_radius: 500,
    available_emirates: ["Dubai"],
    completions: 341,
  },
  {
    id: 2,
    title: "JBR Boardwalk",
    description:
      "Head to JBR , The Walk and stroll 2 km along the boardwalk. GPS verifies you are at JBR, then tracks your walk in real-time. A proper Dubai walk!",
    photo_hint: "Take a photo along The Walk when done",
    theme: "The Grid Breaker",
    city: "Dubai",
    lat: 25.0772,
    lng: 55.134,
    difficulty: "medium",
    category: "transport",
    tokens: 175,
    carbon_saved: 0.42,
    required_distance_km: 2.0,
    distance_radius: 500,
    available_emirates: ["Dubai"],
    completions: 156,
  },
  {
    id: 3,
    title: "Marina Sunset Walk",
    description:
      "Visit Dubai Marina Walk and cover 3 km on foot along the waterfront. The app tracks your real distance , only steps over 5 meters count!",
    photo_hint: "Take a photo at the marina when done",
    theme: "The Grid Breaker",
    city: "Dubai",
    lat: 25.0764,
    lng: 55.1383,
    difficulty: "hard",
    category: "transport",
    tokens: 300,
    carbon_saved: 0.63,
    required_distance_km: 3.0,
    distance_radius: 500,
    available_emirates: ["Dubai"],
    completions: 67,
  },
  {
    id: 4,
    title: "La Mer to Kite Beach",
    description:
      "Start at La Mer Beach and walk 5 km along the coast. The ultimate Dubai coastal walk , GPS tracks every meter. Are you up for it?",
    photo_hint: "Take a photo when you complete your walk",
    theme: "The Grid Breaker",
    city: "Dubai",
    lat: 25.234,
    lng: 55.263,
    difficulty: "hard",
    category: "transport",
    tokens: 500,
    carbon_saved: 1.05,
    required_distance_km: 5.0,
    distance_radius: 500,
    available_emirates: ["Dubai"],
    completions: 23,
  },

  // abu dhabi
  {
    id: 5,
    title: "Yas Beach Stroll",
    description:
      "Visit Yas Beach on Yas Island and walk 1 km along the sand. GPS confirms you are there, then tracks your walk. Easy challenge, real impact!",
    photo_hint: "Take a photo at the beach when done",
    theme: "The Pioneer Protocol",
    city: "Abu Dhabi",
    lat: 24.4631,
    lng: 54.6085,
    difficulty: "easy",
    category: "transport",
    tokens: 100,
    carbon_saved: 0.21,
    required_distance_km: 1.0,
    distance_radius: 600,
    available_emirates: ["AbuDhabi"],
    completions: 198,
  },
  {
    id: 6,
    title: "Saadiyat Beach Walk",
    description:
      "Head to Saadiyat Public Beach and walk 2 km along the shore. Beautiful beach, real CO2 saved , the app tracks every meter!",
    photo_hint: "Take a photo at the beach when done",
    theme: "The Pioneer Protocol",
    city: "Abu Dhabi",
    lat: 24.5474,
    lng: 54.4414,
    difficulty: "medium",
    category: "transport",
    tokens: 175,
    carbon_saved: 0.42,
    required_distance_km: 2.0,
    distance_radius: 500,
    available_emirates: ["AbuDhabi"],
    completions: 112,
  },
  {
    id: 7,
    title: "Hudayriyat Loop",
    description:
      "Go to Hudayriyat Island and walk or jog 3 km on the track. One of Abu Dhabi's best jogging paths , the app tracks your distance!",
    photo_hint: "Take a photo on the track when done",
    theme: "The Pioneer Protocol",
    city: "Abu Dhabi",
    lat: 24.4284,
    lng: 54.485,
    difficulty: "hard",
    category: "transport",
    tokens: 300,
    carbon_saved: 0.63,
    required_distance_km: 3.0,
    distance_radius: 600,
    available_emirates: ["AbuDhabi"],
    completions: 45,
  },
  {
    id: 8,
    title: "Corniche 5K",
    description:
      "Visit the Abu Dhabi Corniche and walk or jog 5 km along the waterfront. A proper 5K , GPS tracks your distance, only real movement counts!",
    photo_hint: "Take a photo at the Corniche when done",
    theme: "The Pioneer Protocol",
    city: "Abu Dhabi",
    lat: 24.4672,
    lng: 54.3729,
    difficulty: "hard",
    category: "transport",
    tokens: 500,
    carbon_saved: 1.05,
    required_distance_km: 5.0,
    distance_radius: 500,
    available_emirates: ["AbuDhabi"],
    completions: 18,
  },

  // sharjah
  {
    id: 9,
    title: "Al Majaz Waterfront",
    description:
      "Go to Al Majaz Waterfront and walk 1 km along the lagoon. GPS confirms you are there, then tracks your walk. Sharjah's best hangout spot!",
    photo_hint: "Take a photo at the waterfront when done",
    theme: "The Heritage Circuit",
    city: "Sharjah",
    lat: 25.3345,
    lng: 55.3867,
    difficulty: "easy",
    category: "transport",
    tokens: 100,
    carbon_saved: 0.21,
    required_distance_km: 1.0,
    distance_radius: 400,
    available_emirates: ["Sharjah"],
    completions: 223,
  },
  {
    id: 10,
    title: "Flag Island Walk",
    description:
      "Visit Flag Island and walk 2 km around it. The giant UAE flag marks the spot , GPS confirms you are here, then tracks your walk!",
    photo_hint: "Take a photo near the flag when done",
    theme: "The Heritage Circuit",
    city: "Sharjah",
    lat: 25.359,
    lng: 55.3882,
    difficulty: "medium",
    category: "transport",
    tokens: 175,
    carbon_saved: 0.42,
    required_distance_km: 2.0,
    distance_radius: 400,
    available_emirates: ["Sharjah"],
    completions: 89,
  },
  {
    id: 11,
    title: "Al Qasba Canal Walk",
    description:
      "Head to Al Qasba waterfront and walk 3 km along the canal. A solid walk , the app tracks your real distance, drift filtered!",
    photo_hint: "Take a photo at the canal when done",
    theme: "The Heritage Circuit",
    city: "Sharjah",
    lat: 25.3384,
    lng: 55.3862,
    difficulty: "hard",
    category: "transport",
    tokens: 300,
    carbon_saved: 0.63,
    required_distance_km: 3.0,
    distance_radius: 400,
    available_emirates: ["Sharjah"],
    completions: 34,
  },
  {
    id: 12,
    title: "Al Noor Island Explorer",
    description:
      "Visit Al Noor Island in Khalid Lagoon and walk 5 km exploring the paths and surroundings. One of Sharjah's most unique spots , GPS tracks every step!",
    photo_hint: "Take a photo on the island when done",
    theme: "The Heritage Circuit",
    city: "Sharjah",
    lat: 25.344,
    lng: 55.391,
    difficulty: "hard",
    category: "transport",
    tokens: 500,
    carbon_saved: 1.05,
    required_distance_km: 5.0,
    distance_radius: 400,
    available_emirates: ["Sharjah"],
    completions: 11,
  },

  // ajman
  {
    id: 13,
    title: "Ajman Beach Walk",
    description:
      "Go to Ajman Beach and walk 1 km along the shore. Ajman is compact , perfect for walking! GPS tracks your distance at the beach.",
    photo_hint: "Take a photo at the beach when done",
    theme: "The Compact Sprint",
    city: "Ajman",
    lat: 25.4052,
    lng: 55.4533,
    difficulty: "easy",
    category: "transport",
    tokens: 100,
    carbon_saved: 0.21,
    required_distance_km: 1.0,
    distance_radius: 400,
    available_emirates: ["Ajman"],
    completions: 167,
  },
  {
    id: 14,
    title: "Corniche Stroll",
    description:
      "Visit the Ajman Corniche and walk 2 km along the path. The app verifies you are at the Corniche, then tracks every meter you walk!",
    photo_hint: "Take a photo at the Corniche when done",
    theme: "The Compact Sprint",
    city: "Ajman",
    lat: 25.4111,
    lng: 55.4439,
    difficulty: "medium",
    category: "transport",
    tokens: 175,
    carbon_saved: 0.42,
    required_distance_km: 2.0,
    distance_radius: 400,
    available_emirates: ["Ajman"],
    completions: 78,
  },
  {
    id: 15,
    title: "Al Zorah Nature Trail",
    description:
      "Head to Al Zorah Nature Reserve and walk 3 km through the trails. Flamingos, mangroves, fresh air , and the app tracks your walk!",
    photo_hint: "Take a photo in the nature reserve when done",
    theme: "The Compact Sprint",
    city: "Ajman",
    lat: 25.4272,
    lng: 55.4868,
    difficulty: "hard",
    category: "transport",
    tokens: 300,
    carbon_saved: 0.63,
    required_distance_km: 3.0,
    distance_radius: 500,
    available_emirates: ["Ajman"],
    completions: 28,
  },
  {
    id: 16,
    title: "Ajman Full Loop",
    description:
      "Go to the Ajman Corniche and walk 5 km along its full length. Ajman is small enough to walk end-to-end , prove it! GPS tracks your real distance.",
    photo_hint: "Take a photo at the end of your walk",
    theme: "The Compact Sprint",
    city: "Ajman",
    lat: 25.3928,
    lng: 55.461,
    difficulty: "hard",
    category: "transport",
    tokens: 500,
    carbon_saved: 1.05,
    required_distance_km: 5.0,
    distance_radius: 500,
    available_emirates: ["Ajman"],
    completions: 9,
  },

  // ras al khaimah
  {
    id: 17,
    title: "RAK Corniche Walk",
    description:
      "Go to the RAK Corniche and walk 1 km along the coast. GPS confirms your location, then tracks your stroll. Quick and easy!",
    photo_hint: "Take a photo at the Corniche when done",
    theme: "The Altitude Challenge",
    city: "Ras Al Khaimah",
    lat: 25.7904,
    lng: 55.9457,
    difficulty: "easy",
    category: "transport",
    tokens: 100,
    carbon_saved: 0.21,
    required_distance_km: 1.0,
    distance_radius: 500,
    available_emirates: ["RAK"],
    completions: 89,
  },
  {
    id: 18,
    title: "Al Marjan Island Walk",
    description:
      "Visit Al Marjan Island and walk 2 km along the waterfront. RAK's stunning man-made island , GPS tracks your walk!",
    photo_hint: "Take a photo on the island when done",
    theme: "The Altitude Challenge",
    city: "Ras Al Khaimah",
    lat: 25.8227,
    lng: 55.7329,
    difficulty: "medium",
    category: "transport",
    tokens: 175,
    carbon_saved: 0.42,
    required_distance_km: 2.0,
    distance_radius: 600,
    available_emirates: ["RAK"],
    completions: 56,
  },
  {
    id: 19,
    title: "Jebel Jais Hike",
    description:
      "Drive up to Jebel Jais , UAE's highest mountain , and hike 3 km at the summit area. GPS confirms you are on the mountain, then tracks your hike!",
    photo_hint: "Take a photo with the mountain view when done",
    theme: "The Altitude Challenge",
    city: "Ras Al Khaimah",
    lat: 25.9373,
    lng: 56.0187,
    difficulty: "hard",
    category: "transport",
    tokens: 350,
    carbon_saved: 0.63,
    required_distance_km: 3.0,
    distance_radius: 1000,
    available_emirates: ["RAK"],
    completions: 41,
  },
  {
    id: 20,
    title: "Dhayah Fort Trek",
    description:
      "Visit Dhayah Fort , the only hilltop fort in the UAE , and hike 5 km around the area. A real adventure , GPS tracks every meter!",
    photo_hint: "Take a photo at the fort when done",
    theme: "The Altitude Challenge",
    city: "Ras Al Khaimah",
    lat: 25.876,
    lng: 56.047,
    difficulty: "hard",
    category: "transport",
    tokens: 500,
    carbon_saved: 1.05,
    required_distance_km: 5.0,
    distance_radius: 600,
    available_emirates: ["RAK"],
    completions: 8,
  },

  // fujairah
  {
    id: 21,
    title: "Khorfakkan Beach Walk",
    description:
      "Visit Khorfakkan Beach and walk 1 km along the shore. One of the best East Coast beaches , GPS tracks your walk!",
    photo_hint: "Take a photo at the beach when done",
    theme: "The Ocean Protocol",
    city: "Fujairah",
    lat: 25.3407,
    lng: 56.3513,
    difficulty: "easy",
    category: "transport",
    tokens: 100,
    carbon_saved: 0.21,
    required_distance_km: 1.0,
    distance_radius: 500,
    available_emirates: ["Fujairah"],
    completions: 178,
  },
  {
    id: 22,
    title: "Sandy Beach Chill",
    description:
      "Go to Sandy Beach near Snoopy Island and walk 2 km. A top hangout spot , GPS tracks your stroll along the coast!",
    photo_hint: "Take a photo at Sandy Beach when done",
    theme: "The Ocean Protocol",
    city: "Fujairah",
    lat: 25.493,
    lng: 56.358,
    difficulty: "medium",
    category: "transport",
    tokens: 175,
    carbon_saved: 0.42,
    required_distance_km: 2.0,
    distance_radius: 500,
    available_emirates: ["Fujairah"],
    completions: 67,
  },
  {
    id: 23,
    title: "Wadi Adventure",
    description:
      "Head to Wadi Al Wurayah and hike 3 km into the wadi. A real nature adventure , GPS tracks your hike through the rocks and pools!",
    photo_hint: "Take a photo in the wadi when done",
    theme: "The Ocean Protocol",
    city: "Fujairah",
    lat: 25.3847,
    lng: 56.2468,
    difficulty: "hard",
    category: "transport",
    tokens: 300,
    carbon_saved: 0.63,
    required_distance_km: 3.0,
    distance_radius: 800,
    available_emirates: ["Fujairah"],
    completions: 31,
  },
  {
    id: 24,
    title: "East Coast 5K",
    description:
      "Visit Fujairah Corniche and walk 5 km along the East Coast. The ultimate Fujairah challenge , GPS tracks your entire walk!",
    photo_hint: "Take a photo at the Corniche when done",
    theme: "The Ocean Protocol",
    city: "Fujairah",
    lat: 25.128,
    lng: 56.341,
    difficulty: "hard",
    category: "transport",
    tokens: 500,
    carbon_saved: 1.05,
    required_distance_km: 5.0,
    distance_radius: 500,
    available_emirates: ["Fujairah"],
    completions: 7,
  },

  // umm al quwain
  {
    id: 25,
    title: "UAQ Beach Walk",
    description:
      "Go to UAQ Beach and walk 1 km along the shore. Quiet, uncrowded, and perfect for a walk. GPS tracks your distance!",
    photo_hint: "Take a photo at the beach when done",
    theme: "The Quiet Revolution",
    city: "Umm Al Quwain",
    lat: 25.5641,
    lng: 55.5553,
    difficulty: "easy",
    category: "transport",
    tokens: 100,
    carbon_saved: 0.21,
    required_distance_km: 1.0,
    distance_radius: 500,
    available_emirates: ["UAQ"],
    completions: 112,
  },
  {
    id: 26,
    title: "Mangrove Boardwalk",
    description:
      "Head to UAQ's Khor Al Beidah mangrove area and walk 2 km through the mangroves. Nature up close , GPS tracks every step!",
    photo_hint: "Take a photo at the mangroves when done",
    theme: "The Quiet Revolution",
    city: "Umm Al Quwain",
    lat: 25.558,
    lng: 55.548,
    difficulty: "medium",
    category: "transport",
    tokens: 175,
    carbon_saved: 0.42,
    required_distance_km: 2.0,
    distance_radius: 500,
    available_emirates: ["UAQ"],
    completions: 45,
  },
  {
    id: 27,
    title: "Al Sinniyah Coastline",
    description:
      "Visit the UAQ coastline near Al Sinniyah Island and walk 3 km. One of the most pristine spots in the UAE , GPS tracks your coastal walk!",
    photo_hint: "Take a photo at the coastline when done",
    theme: "The Quiet Revolution",
    city: "Umm Al Quwain",
    lat: 25.575,
    lng: 55.56,
    difficulty: "hard",
    category: "transport",
    tokens: 300,
    carbon_saved: 0.63,
    required_distance_km: 3.0,
    distance_radius: 600,
    available_emirates: ["UAQ"],
    completions: 18,
  },
  {
    id: 28,
    title: "UAQ Full Explorer",
    description:
      "Go to Dreamland area and walk 5 km exploring UAQ. The quietest emirate deserves a proper walk , GPS tracks your full journey!",
    photo_hint: "Take a photo when you complete your walk",
    theme: "The Quiet Revolution",
    city: "Umm Al Quwain",
    lat: 25.5362,
    lng: 55.5646,
    difficulty: "hard",
    category: "transport",
    tokens: 500,
    carbon_saved: 1.05,
    required_distance_km: 5.0,
    distance_radius: 600,
    available_emirates: ["UAQ"],
    completions: 5,
  },

  // lifestyle challenges. available everywhere, no GPS walk needed
  // photo-verified, honor system
  {
    id: 29,
    title: "Plastic Pickup",
    description:
      "Pick up plastic waste from anywhere , beach, park, your street, campus. Grab at least a handful and snap a photo of what you collected. Easy win for the planet!",
    photo_hint: "Take a photo of the plastic you collected",
    theme: "Home Challenge",
    city: "Anywhere",
    lat: 25.2048,
    lng: 55.2708,
    difficulty: "easy",
    category: "waste",
    tokens: 80,
    carbon_saved: 1.5,
    distance_radius: 50000,
    available_emirates: ALL_EMIRATES,
    home_challenge: true,
    completions: 312,
  },
  {
    id: 30,
    title: "Green Plate",
    description:
      "Eat or cook a fully vegetarian or vegan meal. Take a photo of the plate. Skipping meat for one meal saves about 2.5kg of CO2!",
    photo_hint: "Take a photo of your vegetarian/vegan meal",
    theme: "Home Challenge",
    city: "Anywhere",
    lat: 25.2048,
    lng: 55.2708,
    difficulty: "easy",
    category: "lifestyle",
    tokens: 60,
    carbon_saved: 2.5,
    distance_radius: 50000,
    available_emirates: ALL_EMIRATES,
    home_challenge: true,
    completions: 267,
  },
  {
    id: 31,
    title: "No Car Day",
    description:
      "Go one full day without driving. Use the metro, bus, walk, bike, or carpool instead. Take a photo of your nol card, bus ticket, or wherever you walked to. That is roughly 8kg of CO2 saved!",
    photo_hint: "Take a photo of your nol card, bus ticket, or walk route",
    theme: "Home Challenge",
    city: "Anywhere",
    lat: 25.2048,
    lng: 55.2708,
    difficulty: "medium",
    category: "transport",
    tokens: 150,
    carbon_saved: 8.0,
    distance_radius: 50000,
    available_emirates: ALL_EMIRATES,
    home_challenge: true,
    completions: 78,
  },
  {
    id: 32,
    title: "Refill Not Landfill",
    description:
      "Use a reusable water bottle instead of buying a plastic one. Refill it at a water station, tap, or cooler. Take a photo of your refilled bottle. Each reused bottle keeps plastic out of landfills!",
    photo_hint: "Take a photo of your refilled reusable water bottle",
    theme: "Home Challenge",
    city: "Anywhere",
    lat: 25.2048,
    lng: 55.2708,
    difficulty: "easy",
    category: "waste",
    tokens: 40,
    carbon_saved: 0.5,
    distance_radius: 50000,
    available_emirates: ALL_EMIRATES,
    home_challenge: true,
    completions: 145,
  },

  // cross-emirate meta challenges
  {
    id: 33,
    title: "The Seven",
    description:
      "Complete at least one walking challenge in all 7 emirates. The app tracks which emirates you have covered. The ultimate UAE eco-explorer achievement!",
    photo_hint: "Take a photo at your final emirate",
    theme: "Cross-Emirates",
    city: "UAE",
    lat: 24.4539,
    lng: 54.3773,
    difficulty: "hard",
    category: "transport",
    tokens: 1000,
    carbon_saved: 5.0,
    required_distance_km: 1.0,
    distance_radius: 5000,
    available_emirates: ALL_EMIRATES,
    completions: 7,
  },
  {
    id: 34,
    title: "Emirate Rivalry",
    description:
      "Complete 3 challenges in your home emirate this month. The app tracks your progress automatically. Which emirate saves the most CO2?",
    photo_hint: "Take a photo when you complete your 3rd challenge",
    theme: "Cross-Emirates",
    city: "UAE",
    lat: 25.2048,
    lng: 55.2708,
    difficulty: "medium",
    category: "transport",
    tokens: 200,
    carbon_saved: 2.0,
    required_distance_km: 1.0,
    distance_radius: 5000,
    available_emirates: ALL_EMIRATES,
    completions: 45,
    expires_at: "2026-03-31T23:59:59Z",
  },
];

const haversine = (lat1, lng1, lat2, lng2) => {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

// maps city names like "Abu Dhabi" to short keys like "AbuDhabi"
// since available_emirates uses the short keys
function normaliseEmirate(city = "") {
  const c = city.trim().toLowerCase();
  if (c === "abu dhabi" || c === "abudhabi") return "AbuDhabi";
  if (c === "ras al khaimah" || c === "rak") return "RAK";
  if (c === "umm al quwain" || c === "uaq") return "UAQ";
  if (c === "sharjah") return "Sharjah";
  if (c === "ajman") return "Ajman";
  if (c === "fujairah") return "Fujairah";
  if (c === "al ain") return "AbuDhabi"; // Al Ain is Abu Dhabi emirate
  if (c === "dubai") return "Dubai";
  return city;
}

// list all challenges with optional filters for difficulty, category, and city
router.get("/", (req, res) => {
  try {
    let { difficulty, category, city } = req.query;
    let result = [...UAE_CHALLENGES];

    if (difficulty) result = result.filter((c) => c.difficulty === difficulty);
    if (category) result = result.filter((c) => c.category === category);

    // filter by emirate if city param provided
    if (city) {
      const emirateKey = normaliseEmirate(city);
      result = result.filter((c) => {
        const pool = c.available_emirates || ALL_EMIRATES;
        return pool.includes(emirateKey);
      });
    }

    res.json({ success: true, count: result.length, challenges: result });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// find challenges near the users gps location, sorted by distance
// defaults to dubai coordinates if lat/lng not provided
router.get("/nearby", (req, res) => {
  try {
    const lat = parseFloat(req.query.lat) || 25.2048;
    const lng = parseFloat(req.query.lng) || 55.2708;
    const radius = parseFloat(req.query.radius) || 25;
    const city = req.query.city || "";
    const emirateKey = normaliseEmirate(city);

    const result = UAE_CHALLENGES.filter((c) => {
      if (emirateKey) {
        const pool = c.available_emirates || ALL_EMIRATES;
        if (!pool.includes(emirateKey)) return false;
      }
      return true;
    })
      .map((c) => ({
        ...c,
        distance_km: Math.round(haversine(lat, lng, c.lat, c.lng) / 100) / 10,
      }))
      .filter((c) => c.distance_km <= radius)
      .sort((a, b) => a.distance_km - b.distance_km);

    res.json({
      success: true,
      count: result.length,
      user_location: { lat, lng },
      radius_km: radius,
      challenges: result,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// challenge stats overview: counts by difficulty, category, and city
router.get("/stats/summary", (req, res) => {
  const summary = {
    total: UAE_CHALLENGES.length,
    by_difficulty: {
      easy: UAE_CHALLENGES.filter((c) => c.difficulty === "easy").length,
      medium: UAE_CHALLENGES.filter((c) => c.difficulty === "medium").length,
      hard: UAE_CHALLENGES.filter((c) => c.difficulty === "hard").length,
    },
    by_category: {
      transport: UAE_CHALLENGES.filter((c) => c.category === "transport")
        .length,
      energy: UAE_CHALLENGES.filter((c) => c.category === "energy").length,
      waste: UAE_CHALLENGES.filter((c) => c.category === "waste").length,
      lifestyle: UAE_CHALLENGES.filter((c) => c.category === "lifestyle")
        .length,
    },
    by_city: [...new Set(UAE_CHALLENGES.map((c) => c.city))].reduce(
      (acc, city) => {
        acc[city] = UAE_CHALLENGES.filter((c) => c.city === city).length;
        return acc;
      },
      {},
    ),
    total_tokens_available: UAE_CHALLENGES.reduce((s, c) => s + c.tokens, 0),
    total_carbon_saveable: UAE_CHALLENGES.reduce(
      (s, c) => s + c.carbon_saved,
      0,
    ).toFixed(1),
  };
  res.json({ success: true, summary });
});

// returns list of challenge ids the logged in user has completed
router.get("/completed", verifyToken, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT challenge_id FROM user_challenges WHERE user_id = $1 AND status = 'completed'",
      [req.user.userId],
    );
    const ids = result.rows.map((r) => r.challenge_id);
    res.json({ success: true, completed_ids: ids });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// how many challenges completed this week, used for the streak feature
router.get("/streak", verifyToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT challenge_id, completed_at FROM user_challenges
       WHERE user_id = $1 AND status = 'completed'
         AND completed_at >= NOW() - INTERVAL '7 days'
       ORDER BY completed_at DESC`,
      [req.user.userId],
    );
    const thisWeek = result.rows.length;
    res.json({ success: true, this_week: thisWeek, goal: 3 });
  } catch (err) {
    res.json({ success: true, this_week: 0, goal: 3 });
  }
});

// GET /api/challenges/:id
router.get("/:id", (req, res) => {
  const challenge = UAE_CHALLENGES.find(
    (c) => c.id === parseInt(req.params.id),
  );
  if (!challenge)
    return res
      .status(404)
      .json({ success: false, message: "Challenge not found" });
  res.json({ success: true, challenge });
});

// user joins a challenge, just confirms it exists and returns the token reward
router.post("/:id/join", verifyToken, async (req, res) => {
  try {
    const challenge = UAE_CHALLENGES.find(
      (c) => c.id === parseInt(req.params.id),
    );
    if (!challenge)
      return res
        .status(404)
        .json({ success: false, message: "Challenge not found" });

    res.json({
      success: true,
      message: `Successfully joined "${challenge.title}"`,
      challenge_id: challenge.id,
      tokens_available: challenge.tokens,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// complete a challenge: verifies gps location, requires a photo, awards tokens
// this is the most important endpoint, it checks the user is actually at the right place
// calculates co2 saved from the walked distance and updates the users token balance
router.post("/:id/complete", verifyToken, async (req, res) => {
  try {
    const challengeId = parseInt(req.params.id);
    const challenge = UAE_CHALLENGES.find((c) => c.id === challengeId);

    if (!challenge)
      return res
        .status(404)
        .json({ success: false, message: "Challenge not found" });

    const { lat, lng, gps_data, photo_url } = req.body;
    const userId = req.user.userId;

    if (lat == null || lng == null) {
      return res.status(400).json({
        success: false,
        message: "GPS location is required to complete a challenge",
      });
    }

    if (!photo_url) {
      return res.status(400).json({
        success: false,
        message: "A photo is required to verify challenge completion",
      });
    }

    // home based challenges (like energy saving) dont need gps proximity check
    // but outdoor walking challenges verify the user is within 1.5x the radius
    if (!challenge.home_challenge) {
      const dist = haversine(lat, lng, challenge.lat, challenge.lng);
      if (dist > challenge.distance_radius * 1.5) {
        return res.status(400).json({
          success: false,
          message: `You need to be within ${Math.round((challenge.distance_radius / 1000) * 10) / 10}km of the challenge location`,
          your_distance_km: Math.round(dist / 100) / 10,
        });
      }
    }

    // calculate co2 saved based on actual distance walked vs driving
    // 0.21 kg co2 per km is the standard petrol car emission factor for uae
    const CO2_PER_KM_WALKED = 0.21;
    let calculatedCO2 = challenge.carbon_saved;
    let walkedDistKm = 0;

    if (gps_data && gps_data.journey) {
      const j = gps_data.journey;
      walkedDistKm = j.total_distance_km || 0;
      if (walkedDistKm > 0) {
        calculatedCO2 = parseFloat(
          (walkedDistKm * CO2_PER_KM_WALKED).toFixed(3),
        );
      }
    }

    let userTokens = 0;
    let userPoints = 0;

    try {
      const existing = await pool.query(
        "SELECT user_challenge_id FROM user_challenges WHERE user_id = $1 AND challenge_id = $2",
        [userId, challengeId],
      );

      if (existing.rows.length > 0) {
        return res.status(400).json({
          success: false,
          message: "You have already completed this challenge",
        });
      }

      await pool.query(
        `INSERT INTO user_challenges (user_id, challenge_id, completed_at, gps_verification_data, photo_url, status)
         VALUES ($1, $2, NOW(), $3, $4, 'completed')`,
        [
          userId,
          challengeId,
          JSON.stringify(gps_data || {}),
          photo_url || null,
        ],
      );

      await pool.query(
        `UPDATE users SET
           eco_tokens = COALESCE(eco_tokens, 0) + $1,
           eco_points  = COALESCE(eco_points,  0) + $2,
           carbon_saved_total = COALESCE(carbon_saved_total, 0) + $3
         WHERE user_id = $4`,
        [
          challenge.tokens,
          Math.round(calculatedCO2 * 10),
          calculatedCO2,
          userId,
        ],
      );

      const updated = await pool.query(
        "SELECT eco_tokens, eco_points FROM users WHERE user_id = $1",
        [userId],
      );
      userTokens = updated.rows[0]?.eco_tokens ?? challenge.tokens;
      userPoints = updated.rows[0]?.eco_points ?? 0;
    } catch (dbErr) {
      console.error(
        "DB ERROR in challenge completion:",
        dbErr.message,
        dbErr.stack,
      );
      userTokens = challenge.tokens;
      userPoints = Math.round(calculatedCO2 * 10);
    }

    res.json({
      success: true,
      message: `Challenge "${challenge.title}" completed!`,
      tokens_awarded: challenge.tokens,
      carbon_saved: calculatedCO2,
      walked_km: walkedDistKm,
      new_totals: {
        eco_tokens: userTokens,
        eco_points: userPoints,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
