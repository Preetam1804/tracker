import type { EncounterType, EnemyEncounter, Person } from "./types";

interface QuestTemplate {
  tags: string[];
  quest_title: string;
  quest_detail: string;
}

interface EnemyArchetype {
  enemy_name: string;
  enemy_title: string;
}

const ENEMIES: EnemyArchetype[] = [
  { enemy_name: "Stone Golem", enemy_title: "Ridge Guardian" },
  { enemy_name: "Iron Colossus", enemy_title: "Granite Warden" },
  { enemy_name: "Avalanche Brute", enemy_title: "Crag Crusher" },
  { enemy_name: "Frost Stalker", enemy_title: "Glacier Sentinel" },
  { enemy_name: "Obsidian Titan", enemy_title: "Cliff Enforcer" },
  { enemy_name: "Storm Goliath", enemy_title: "Summit Gatekeeper" },
];

const QUEST_POOL: QuestTemplate[] = [
  // Athletic Strength & Explosiveness
  {
    tags: ["strength", "explosive", "athlete", "pull", "upper", "general"],
    quest_title: "10 Strict Pull-ups",
    quest_detail:
      "Perform 10 clean pull-ups (can split into 2 quick sets, or 15 inverted rows if no bar is nearby).",
  },
  {
    tags: ["strength", "explosive", "athlete", "push", "upper", "general"],
    quest_title: "20 Explosive Push-ups",
    quest_detail:
      "Drop down and hit 20 chest-to-floor push-ups with fast explosive drive on every rep.",
  },
  {
    tags: ["explosive", "athlete", "legs", "jump", "strength"],
    quest_title: "15 Max-Effort Squat Jumps",
    quest_detail:
      "Sink into a controlled squat and explode upward as high as possible for 15 crisp reps.",
  },
  {
    tags: ["explosive", "athlete", "cardio", "conditioning", "stamina", "general"],
    quest_title: "150 Fast Skipping Rope Jumps",
    quest_detail:
      "Knock out 150 light-foot skipping jumps (or 150 fast shadow-rope hops if without a rope).",
  },
  {
    tags: ["strength", "isometric", "legs", "athlete", "stamina", "general"],
    quest_title: "75-Second Wall Sit Hold",
    quest_detail:
      "Lock thighs parallel to the ground against a wall and hold steady for 75 seconds.",
  },
  {
    tags: ["strength", "legs", "athlete", "toning", "general"],
    quest_title: "30 Deep Bodyweight Squats",
    quest_detail:
      "Complete 30 full-depth squats with controlled tempo and strong hip drive.",
  },
  {
    tags: ["explosive", "athlete", "cardio", "conditioning", "full"],
    quest_title: "15 Burpee Broad Jumps",
    quest_detail:
      "Perform 15 burpees finishing each with a powerful forward jump or vertical leap.",
  },
  {
    tags: ["isometric", "core", "strength", "athlete", "toning", "general"],
    quest_title: "60-Second Hollow / Plank Hold",
    quest_detail:
      "Hold a tight hollow-body or forearm plank with braced core for 60 unbroken seconds.",
  },
  {
    tags: ["explosive", "legs", "athlete", "conditioning"],
    quest_title: "24 Alternating Jump Lunges",
    quest_detail:
      "Perform 24 total (12 per leg) switching lunge jumps with soft landings and upright torso.",
  },
  {
    tags: ["strength", "toning", "legs", "stamina", "general"],
    quest_title: "20 Bulgarian / Reverse Lunges",
    quest_detail:
      "Complete 10 clean lunges per leg focusing on balance, depth, and glute/quad drive.",
  },
  {
    tags: ["cardio", "conditioning", "stamina", "toning", "general"],
    quest_title: "45-Second Max High Knees + 15 Push-ups",
    quest_detail:
      "Sprint in place with high knees for 45 seconds, then immediately finish 15 push-ups.",
  },
  {
    tags: ["isometric", "core", "toning", "stamina", "general"],
    quest_title: "45s Side Plank (Each Side)",
    quest_detail:
      "Hold a crisp side plank for 45 seconds on the left side and 45 seconds on the right.",
  },
];

function scoreQuestForGoal(quest: QuestTemplate, goal: string): number {
  const g = goal.toLowerCase();
  let score = 1;
  if (g.includes("explos") && quest.tags.includes("explosive")) score += 4;
  if (g.includes("strength") && quest.tags.includes("strength")) score += 3;
  if (g.includes("athlet") && quest.tags.includes("athlete")) score += 3;
  if ((g.includes("leg") || g.includes("jump")) && quest.tags.includes("legs")) score += 3;
  if ((g.includes("condit") || g.includes("stamina") || g.includes("cardio")) && quest.tags.includes("conditioning")) score += 3;
  if ((g.includes("ton") || g.includes("lean")) && quest.tags.includes("toning")) score += 3;
  if (g.includes("core") && quest.tags.includes("core")) score += 3;
  if (g.includes("isometric") && quest.tags.includes("isometric")) score += 3;
  return score;
}

export function generateEncounterPayload(opts: {
  person: Person;
  encounterDate: string;
  encounterType: EncounterType;
  goal: string;
  excludeQuestTitles?: string[];
}): Omit<EnemyEncounter, "id" | "created_at"> {
  const { person, encounterDate, encounterType, goal, excludeQuestTitles = [] } = opts;

  const available = QUEST_POOL.filter((q) => !excludeQuestTitles.includes(q.quest_title));
  const pool = available.length > 0 ? available : QUEST_POOL;

  // Weighted random selection biased toward the person's stated goal
  const weighted: QuestTemplate[] = [];
  for (const q of pool) {
    const weight = scoreQuestForGoal(q, goal);
    for (let i = 0; i < weight; i += 1) {
      weighted.push(q);
    }
  }

  const chosenQuest = weighted[Math.floor(Math.random() * weighted.length)] ?? pool[0];
  const chosenEnemy = ENEMIES[Math.floor(Math.random() * ENEMIES.length)];

  return {
    person,
    encounter_date: encounterDate,
    encounter_type: encounterType,
    enemy_name: chosenEnemy.enemy_name,
    enemy_title: encounterType === "daily" ? `${chosenEnemy.enemy_title} · Daily Ambush` : `${chosenEnemy.enemy_title} · Bonus Spar`,
    quest_title: chosenQuest.quest_title,
    quest_detail: chosenQuest.quest_detail,
    status: "active",
    step_penalty: encounterType === "daily" ? 0.5 : 0,
    resolved_at: null,
  };
}
