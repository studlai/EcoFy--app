const pool = require("./src/config/database");

const challenges = [
  { id: 1, title: "Kite Beach Walk", desc: "Walk at Kite Beach", type: "transport", diff: "easy", loc: "Kite Beach", lat: 25.2048, lng: 55.2531, radius: 500, city: "Dubai", tokens: 100, points: 10, photo: true, gps: true, dist: 1.0 },
  { id: 2, title: "JBR Boardwalk", desc: "Walk at JBR", type: "transport", diff: "medium", loc: "JBR", lat: 25.0772, lng: 55.134, radius: 500, city: "Dubai", tokens: 175, points: 17, photo: true, gps: true, dist: 2.0 },
  { id: 3, title: "Marina Sunset Walk", desc: "Walk at Dubai Marina", type: "transport", diff: "hard", loc: "Dubai Marina", lat: 25.0764, lng: 55.1383, radius: 500, city: "Dubai", tokens: 300, points: 30, photo: true, gps: true, dist: 3.0 },
  { id: 4, title: "La Mer to Kite Beach", desc: "Walk along coast", type: "transport", diff: "hard", loc: "La Mer Beach", lat: 25.234, lng: 55.263, radius: 500, city: "Dubai", tokens: 500, points: 50, photo: true, gps: true, dist: 5.0 },
  { id: 5, title: "Yas Beach Stroll", desc: "Walk at Yas Beach", type: "transport", diff: "easy", loc: "Yas Beach", lat: 24.4631, lng: 54.6085, radius: 600, city: "Abu Dhabi", tokens: 100, points: 10, photo: true, gps: true, dist: 1.0 },
  { id: 6, title: "Saadiyat Beach Walk", desc: "Walk at Saadiyat", type: "transport", diff: "medium", loc: "Saadiyat Beach", lat: 24.5474, lng: 54.4414, radius: 500, city: "Abu Dhabi", tokens: 175, points: 17, photo: true, gps: true, dist: 2.0 },
  { id: 7, title: "Hudayriyat Loop", desc: "Walk at Hudayriyat", type: "transport", diff: "hard", loc: "Hudayriyat Island", lat: 24.4284, lng: 54.485, radius: 600, city: "Abu Dhabi", tokens: 300, points: 30, photo: true, gps: true, dist: 3.0 },
  { id: 8, title: "Corniche 5K", desc: "Walk at AD Corniche", type: "transport", diff: "hard", loc: "AD Corniche", lat: 24.4672, lng: 54.3729, radius: 500, city: "Abu Dhabi", tokens: 500, points: 50, photo: true, gps: true, dist: 5.0 },
  { id: 9, title: "Al Majaz Waterfront", desc: "Walk at Al Majaz", type: "transport", diff: "easy", loc: "Al Majaz", lat: 25.3345, lng: 55.3867, radius: 400, city: "Sharjah", tokens: 100, points: 10, photo: true, gps: true, dist: 1.0 },
  { id: 10, title: "Flag Island Walk", desc: "Walk at Flag Island", type: "transport", diff: "medium", loc: "Flag Island", lat: 25.359, lng: 55.3882, radius: 400, city: "Sharjah", tokens: 175, points: 17, photo: true, gps: true, dist: 2.0 },
  { id: 11, title: "Al Qasba Canal Walk", desc: "Walk at Al Qasba", type: "transport", diff: "hard", loc: "Al Qasba", lat: 25.3384, lng: 55.3862, radius: 400, city: "Sharjah", tokens: 300, points: 30, photo: true, gps: true, dist: 3.0 },
  { id: 12, title: "Al Noor Island Explorer", desc: "Walk at Al Noor", type: "transport", diff: "hard", loc: "Al Noor Island", lat: 25.344, lng: 55.391, radius: 400, city: "Sharjah", tokens: 500, points: 50, photo: true, gps: true, dist: 5.0 },
  { id: 13, title: "Ajman Beach Walk", desc: "Walk at Ajman Beach", type: "transport", diff: "easy", loc: "Ajman Beach", lat: 25.4052, lng: 55.4533, radius: 400, city: "Ajman", tokens: 100, points: 10, photo: true, gps: true, dist: 1.0 },
  { id: 14, title: "Corniche Stroll", desc: "Walk at Ajman Corniche", type: "transport", diff: "medium", loc: "Ajman Corniche", lat: 25.4111, lng: 55.4439, radius: 400, city: "Ajman", tokens: 175, points: 17, photo: true, gps: true, dist: 2.0 },
  { id: 15, title: "Al Zorah Nature Trail", desc: "Walk at Al Zorah", type: "transport", diff: "hard", loc: "Al Zorah", lat: 25.4272, lng: 55.4868, radius: 500, city: "Ajman", tokens: 300, points: 30, photo: true, gps: true, dist: 3.0 },
  { id: 16, title: "Ajman Full Loop", desc: "Walk at Ajman Corniche", type: "transport", diff: "hard", loc: "Ajman Corniche", lat: 25.3928, lng: 55.461, radius: 500, city: "Ajman", tokens: 500, points: 50, photo: true, gps: true, dist: 5.0 },
  { id: 17, title: "RAK Corniche Walk", desc: "Walk at RAK Corniche", type: "transport", diff: "easy", loc: "RAK Corniche", lat: 25.7904, lng: 55.9457, radius: 500, city: "Ras Al Khaimah", tokens: 100, points: 10, photo: true, gps: true, dist: 1.0 },
  { id: 18, title: "Al Marjan Island Walk", desc: "Walk at Al Marjan", type: "transport", diff: "medium", loc: "Al Marjan", lat: 25.8227, lng: 55.7329, radius: 600, city: "Ras Al Khaimah", tokens: 175, points: 17, photo: true, gps: true, dist: 2.0 },
  { id: 19, title: "Jebel Jais Hike", desc: "Hike at Jebel Jais", type: "transport", diff: "hard", loc: "Jebel Jais", lat: 25.9373, lng: 56.0187, radius: 1000, city: "Ras Al Khaimah", tokens: 350, points: 35, photo: true, gps: true, dist: 3.0 },
  { id: 20, title: "Dhayah Fort Trek", desc: "Trek at Dhayah Fort", type: "transport", diff: "hard", loc: "Dhayah Fort", lat: 25.876, lng: 56.047, radius: 600, city: "Ras Al Khaimah", tokens: 500, points: 50, photo: true, gps: true, dist: 5.0 },
  { id: 21, title: "Khorfakkan Beach Walk", desc: "Walk at Khorfakkan", type: "transport", diff: "easy", loc: "Khorfakkan Beach", lat: 25.3407, lng: 56.3513, radius: 500, city: "Fujairah", tokens: 100, points: 10, photo: true, gps: true, dist: 1.0 },
  { id: 22, title: "Sandy Beach Chill", desc: "Walk at Sandy Beach", type: "transport", diff: "medium", loc: "Sandy Beach", lat: 25.493, lng: 56.358, radius: 500, city: "Fujairah", tokens: 175, points: 17, photo: true, gps: true, dist: 2.0 },
  { id: 23, title: "Wadi Adventure", desc: "Hike at Wadi", type: "transport", diff: "hard", loc: "Wadi Al Wurayah", lat: 25.3847, lng: 56.2468, radius: 800, city: "Fujairah", tokens: 300, points: 30, photo: true, gps: true, dist: 3.0 },
  { id: 24, title: "East Coast 5K", desc: "Walk at Fujairah Corniche", type: "transport", diff: "hard", loc: "Fujairah Corniche", lat: 25.128, lng: 56.341, radius: 500, city: "Fujairah", tokens: 500, points: 50, photo: true, gps: true, dist: 5.0 },
  { id: 25, title: "UAQ Beach Walk", desc: "Walk at UAQ Beach", type: "transport", diff: "easy", loc: "UAQ Beach", lat: 25.5641, lng: 55.5553, radius: 500, city: "Umm Al Quwain", tokens: 100, points: 10, photo: true, gps: true, dist: 1.0 },
  { id: 26, title: "Mangrove Boardwalk", desc: "Walk at UAQ mangroves", type: "transport", diff: "medium", loc: "Khor Al Beidah", lat: 25.558, lng: 55.548, radius: 500, city: "Umm Al Quwain", tokens: 175, points: 17, photo: true, gps: true, dist: 2.0 },
  { id: 27, title: "Al Sinniyah Coastline", desc: "Walk at UAQ coastline", type: "transport", diff: "hard", loc: "Al Sinniyah", lat: 25.575, lng: 55.56, radius: 600, city: "Umm Al Quwain", tokens: 300, points: 30, photo: true, gps: true, dist: 3.0 },
  { id: 28, title: "UAQ Full Explorer", desc: "Walk at UAQ Dreamland", type: "transport", diff: "hard", loc: "Dreamland", lat: 25.5362, lng: 55.5646, radius: 600, city: "Umm Al Quwain", tokens: 500, points: 50, photo: true, gps: true, dist: 5.0 },
  { id: 29, title: "Plastic Pickup", desc: "Pick up plastic waste", type: "waste", diff: "easy", loc: "Anywhere", lat: 25.2048, lng: 55.2708, radius: 50000, city: "Anywhere", tokens: 80, points: 15, photo: true, gps: false, dist: 0 },
  { id: 30, title: "Green Plate", desc: "Eat vegetarian meal", type: "lifestyle", diff: "easy", loc: "Anywhere", lat: 25.2048, lng: 55.2708, radius: 50000, city: "Anywhere", tokens: 60, points: 25, photo: true, gps: false, dist: 0 },
  { id: 31, title: "No Car Day", desc: "Go one day without driving", type: "transport", diff: "medium", loc: "Anywhere", lat: 25.2048, lng: 55.2708, radius: 50000, city: "Anywhere", tokens: 150, points: 80, photo: true, gps: false, dist: 0 },
  { id: 32, title: "Refill Not Landfill", desc: "Use reusable water bottle", type: "waste", diff: "easy", loc: "Anywhere", lat: 25.2048, lng: 55.2708, radius: 50000, city: "Anywhere", tokens: 40, points: 5, photo: true, gps: false, dist: 0 },
  { id: 33, title: "The Seven", desc: "Complete challenge in all 7 emirates", type: "transport", diff: "hard", loc: "UAE", lat: 24.4539, lng: 54.3773, radius: 5000, city: "UAE", tokens: 1000, points: 50, photo: true, gps: true, dist: 1.0 },
  { id: 34, title: "Emirate Rivalry", desc: "Complete 3 challenges in your emirate", type: "transport", diff: "medium", loc: "UAE", lat: 25.2048, lng: 55.2708, radius: 5000, city: "UAE", tokens: 200, points: 20, photo: true, gps: true, dist: 1.0 },
];

async function seed() {
  for (const c of challenges) {
    await pool.query(
      `INSERT INTO challenges (challenge_id, title, description, challenge_type, difficulty, location_name, latitude, longitude, geofence_radius, city, tokens_reward, points_reward, requires_photo, requires_gps, min_distance_km, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15, true)
       ON CONFLICT (challenge_id) DO NOTHING`,
      [c.id, c.title, c.desc, c.type, c.diff, c.loc, c.lat, c.lng, c.radius, c.city, c.tokens, c.points, c.photo, c.gps, c.dist]
    );
  }
  const count = await pool.query("SELECT COUNT(*) FROM challenges");
  console.log("Seeded challenges:", count.rows[0].count);
  pool.end();
}

seed().catch((e) => {
  console.error("Seed error:", e.message);
  pool.end();
});
