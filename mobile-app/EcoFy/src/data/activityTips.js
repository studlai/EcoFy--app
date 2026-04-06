// activityTips.js
// eco tips shown in the tip sheet after logging a habit
// each activity has a tip that suggests a greener alternative
// for example logging "car" suggests switching to bus or metro
// tips include real co2 savings numbers to motivate the user

export const ACTIVITY_TIPS = {
  bus: {
    icon: "🚌",
    title: "Level up: try cycling next time",
    body: "You're already using public transport , great work! Cycling short trips (under 5 km) saves even more CO₂ and costs nothing. One cycle commute per week makes a real difference.",
    saving: "~4.2 kg CO₂ saved vs driving",
  },
  walk: {
    icon: "🚶🏻‍♀️",
    title: "Walking = zero emissions, forever",
    body: "You chose the greenest option possible. Walking produces literally zero CO₂. If you do it daily, that's roughly 15 kg of CO₂ savings per week compared to short car trips.",
    saving: "~0.5 kg CO₂ saved per 2 km",
  },
  bicycle: {
    icon: "🚴‍♀️",
    title: "Cycling champion! Try carpooling for longer trips",
    body: "Cycling is one of the best habits on the planet. For distances over 15 km where cycling isn't feasible, carpooling cuts per-person emissions by up to 75% vs solo driving.",
    saving: "~4.2 kg CO₂ saved vs car",
  },
  car: {
    icon: "🏎️",
    title: "Switch to bus or metro , cut emissions 70%",
    body: "A single car trip produces up to 2.4 kg CO₂. The same journey by bus or metro emits less than 0.5 kg. Making the switch just 3 times a week saves ~60 kg CO₂ monthly.",
    saving: "~2.0 kg CO₂ saved per switch",
  },
  metro: {
    icon: "🚊",
    title: "Metro rider , try walking the last km",
    body: "Metro is excellent! You can make it even greener by walking the final stretch instead of taking a taxi or rideshare. That last-km habit saves an extra ~0.3 kg CO₂ per trip.",
    saving: "~1.9 kg CO₂ saved vs car",
  },
  carpool: {
    icon: "🚙",
    title: "Carpooling is smart , bus is even better",
    body: "Carpooling already cuts your per-person emissions by 50%. If a bus or metro route covers your journey, that drops emissions by another 60% on top. Worth checking your local routes!",
    saving: "~1.2 kg CO₂ saved vs solo drive",
  },
  vegetables: {
    icon: "🌱",
    title: "Plant-powered , the best food choice",
    body: "Vegetables produce up to 10x less CO₂ than beef. A veggie-heavy diet is the single biggest dietary change for your carbon footprint. Keep it up every day!",
    saving: "~1.5 kg CO₂ saved vs meat meal",
  },
  chicken: {
    icon: "🥗",
    title: "Chicken is OK , veggies are even better",
    body: "Chicken has a much lower carbon footprint than beef (about 6x less). But swapping one chicken meal per week for a veggie meal saves an extra ~0.5 kg CO₂. Small steps add up!",
    saving: "~0.5 kg CO₂ saved if swapped to veg",
  },
  beef: {
    icon: "🍖",
    title: "Beef has the highest food carbon cost",
    body: "Beef produces ~27 kg CO₂ per kg , more than any other common food. Swapping one beef meal per week for chicken saves ~20 kg CO₂ a month. For veggies, it's even more.",
    saving: "~5.0 kg CO₂ if swapped to plant-based",
  },
  rice: {
    icon: "🍚",
    title: "Rice is moderate , pair it with veggies",
    body: "Rice produces methane during cultivation, giving it a moderate carbon footprint. Pairing rice with vegetables and reducing beef in the same meal lowers your overall impact significantly.",
    saving: "~0.9 kg CO₂ saved with veggie pairing",
  },
  fish: {
    icon: "🐟",
    title: "Fish is a smart swap from beef",
    body: "Fish produces 5–10x less CO₂ than beef and still delivers protein. Sustainable seafood (certified or local) has an even smaller footprint. A great weekly habit!",
    saving: "~1.2 kg CO₂ saved vs beef meal",
  },
  fruits: {
    icon: "🍎",
    title: "Fruit: natural, low-carbon, powerful",
    body: "Fruits have one of the lowest carbon footprints of any food. Choosing local and seasonal fruit cuts transport emissions further. You're making great choices!",
    saving: "~1.0 kg CO₂ saved vs meat snack",
  },
  solar_panel: {
    icon: "☀️",
    title: "Solar is your biggest energy win",
    body: "A home solar setup offsets ~900 kg of CO₂ per year. Even partial solar use during peak hours (10am–4pm) dramatically cuts grid dependency. Every hour of solar counts.",
    saving: "~2.1 kg CO₂ saved per day",
  },
  led_bulb: {
    icon: "💡",
    title: "LED is 75% more efficient",
    body: "Switching your whole home to LED saves ~30 kg CO₂ per year with zero lifestyle change. Make sure all rooms are covered , kitchen and bathroom are often forgotten.",
    saving: "~0.8 kg CO₂ saved per room/year",
  },
  ac_efficient: {
    icon: "❄️",
    title: "Smart AC use saves big in the UAE heat",
    body: "AC is the biggest energy consumer in UAE homes. Setting it to 24°C instead of 20°C cuts consumption by ~40%. Using ceiling fans alongside lets you raise the thermostat comfortably.",
    saving: "~1.5 kg CO₂ saved per day",
  },
  unplug_devices: {
    icon: "🔌",
    title: "Standby mode steals 10% of your energy",
    body: "Devices on standby , TVs, chargers, microwaves , account for up to 10% of household energy. A simple power strip makes it easy to cut them all at once every night.",
    saving: "~0.4 kg CO₂ saved per day",
  },
  recycle_plastic: {
    icon: "♻️",
    title: "Recycling plastic saves energy & ocean waste",
    body: "Recycling one plastic bottle saves enough energy to power a phone for 25 minutes. Crushed bottles also take up 80% less bin space. Small habit, real impact at scale.",
    saving: "~0.6 kg CO₂ saved per kg recycled",
  },
  recycle_paper: {
    icon: "📄",
    title: "Paper recycling uses 60% less energy",
    body: "Making paper from recycled material is far cleaner than virgin wood pulp production. 1 kg of recycled paper saves ~0.9 kg CO₂ and preserves trees that absorb carbon.",
    saving: "~0.9 kg CO₂ saved per kg recycled",
  },
  compost: {
    icon: "🌱",
    title: "Composting stops methane at the source",
    body: "Food waste in landfills releases methane, which is 25x more potent than CO₂ as a greenhouse gas. Composting converts the same waste into nutrient-rich soil with zero methane.",
    saving: "~0.9 kg CO₂-equivalent saved per kg",
  },
};

export const CATEGORY_TIPS = {
  transport: [
    {
      icon: "🚌",
      title: "Public transport cuts emissions 70%",
      body: "Switching from driving to bus or metro for your daily commute is one of the highest-impact transport changes you can make. Even 3 days a week makes a measurable difference.",
      saving: "~2.6 kg CO₂ saved per trip",
    },
    {
      icon: "🚴",
      title: "Cycling short trips is zero-emission",
      body: "For trips under 5 km, cycling emits zero CO₂ and is often faster than driving in city traffic. It also saves fuel costs , a real win on every front.",
      saving: "~4.2 kg CO₂ saved per ride",
    },
    {
      icon: "🚶",
      title: "Walking replaces the most car trips",
      body: "Most urban car trips are under 2 km. Walking those instead saves over 0.5 kg CO₂ per trip and adds healthy movement to your day at no extra cost.",
      saving: "~0.5 kg CO₂ saved per 2 km",
    },
  ],
  food: [
    {
      icon: "🥗",
      title: "One veggie day a week saves 79 kg/year",
      body: "A plant-based meal produces up to 10x less CO₂ than a beef meal. Just one meatless day per week saves about 79 kg CO₂ annually.",
      saving: "~1.5 kg CO₂ saved per veggie meal",
    },
    {
      icon: "🐟",
      title: "Fish is 5–10x lower carbon than beef",
      body: "Swapping beef for fish is one of the fastest ways to reduce food emissions. Sustainable seafood (certified, local) has an even smaller footprint.",
      saving: "~1.2 kg CO₂ saved vs beef meal",
    },
    {
      icon: "🌾",
      title: "Local & seasonal food cuts emissions",
      body: "Food grown locally and in season travels less distance to reach you, cutting transport emissions by up to 50%. Farmers markets are a great source.",
      saving: "~0.7 kg CO₂ saved per local meal",
    },
  ],
  energy: [
    {
      icon: "💡",
      title: "LED lighting: 75% less energy",
      body: "Replacing every bulb in your home with LED is one of the most cost-effective energy changes. It pays for itself in less than a year through electricity savings.",
      saving: "~0.8 kg CO₂ saved per room/year",
    },
    {
      icon: "☀️",
      title: "Solar peak hours: maximise savings",
      body: "Solar panels produce the most energy between 10am and 4pm. Running high-energy appliances during these hours maximises your clean energy use.",
      saving: "~2.1 kg CO₂ saved per solar day",
    },
    {
      icon: "❄️",
      title: "Set AC to 24°C , saves 40% energy",
      body: "Every degree you raise your thermostat setting cuts AC energy use by ~8%. In the UAE, 24°C with a ceiling fan is comfortable and dramatically cuts your bill and emissions.",
      saving: "~1.5 kg CO₂ saved per day",
    },
  ],
  waste: [
    {
      icon: "♻️",
      title: "Recycling plastic prevents ocean pollution",
      body: "Only 9% of plastic ever produced has been recycled. Every bottle, bag or container you recycle directly reduces demand for virgin plastic and prevents ocean contamination.",
      saving: "~0.6 kg CO₂ saved per kg",
    },
    {
      icon: "🌱",
      title: "Composting turns food waste into soil",
      body: "Food in landfills produces methane , 25x more potent than CO₂. Composting at home produces zero methane and creates nutrient-rich soil for plants.",
      saving: "~0.9 kg CO₂-equivalent saved per kg",
    },
    {
      icon: "📄",
      title: "Paper recycling saves trees",
      body: "Trees absorb ~22 kg of CO₂ per year. Recycling paper reduces demand for new wood pulp, keeping forests intact and continuing their role as carbon sinks.",
      saving: "~0.9 kg CO₂ saved per kg recycled",
    },
  ],
};

export const GREEN_ACTIVITIES = new Set([
  "bus",
  "walk",
  "bicycle",
  "metro",
  "vegetables",
  "fruits",
  "fish",
  "rice",
  "solar_panel",
  "led_bulb",
  "ac_efficient",
  "unplug_devices",
  "recycle_plastic",
  "recycle_paper",
  "compost",
]);

// picks the next tip to show, rotates through activity specific + category tips
// so the user doesnt see the same tip every time they log the same activity
export const getTipForActivity = (activity, category, lastShownIndex) => {
  const pool = [];
  if (ACTIVITY_TIPS[activity]) pool.push(ACTIVITY_TIPS[activity]);
  const catPool = CATEGORY_TIPS[category] || CATEGORY_TIPS.transport;
  pool.push(...catPool);
  const safeIdx = typeof lastShownIndex === "number" ? lastShownIndex : -1;
  const nextIndex = (safeIdx + 1) % pool.length;
  return { tip: pool[nextIndex], nextIndex };
};
