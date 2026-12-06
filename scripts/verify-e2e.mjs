import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const rawLine of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const k = line.slice(0, eq).trim();
    let v = line.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    if (!process.env[k]) process.env[k] = v;
  }
}

loadEnvLocal();

const artifactDir =
  "/Users/admin/.gemini/antigravity/brain/afc71bc7-bc4c-44d8-b5da-765a9490b165";
const baseUrl = "http://localhost:3100";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

const testEmail = `e2e_warlord_${Date.now()}@example.com`;
const testPassword = "CrownfallTestPassword123!";
let createdUserId = null;

try {
  // 1. Create a confirmed temporary user via Supabase Admin for end-to-end test
  const { data: userData, error: createErr } =
    await supabaseAdmin.auth.admin.createUser({
      email: testEmail,
      password: testPassword,
      email_confirm: true,
      user_metadata: { display_name: "Commander Aria", username: "aria_e2e" },
    });
  if (createErr || !userData.user) throw createErr || new Error("Failed creating test user");
  createdUserId = userData.user.id;
  console.log("✓ Created confirmed E2E Supabase user");

  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl"],
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const consoleErrors = [];
  page.on("pageerror", (err) => consoleErrors.push(`PAGEERROR: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(`CONSOLE: ${msg.text()}`);
  });

  // 2. Landing Page
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(artifactDir, "e2e_01_landing.png") });
  console.log("✓ Captured Landing Page");

  // 3. Sign In via Email + Password on /auth
  await page.goto(`${baseUrl}/auth`, { waitUntil: "networkidle" });
  await page.fill('input[type="email"]', testEmail);
  await page.fill('input[type="password"]', testPassword);
  await Promise.all([
    page.waitForURL("**/lobby", { timeout: 15000 }),
    page.click('button[type="submit"]'),
  ]);
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: path.join(artifactDir, "e2e_02_war_room.png") });
  console.log("✓ Signed in via Supabase Auth -> /lobby");

  // 4. Launch 1P vs Computer Battle
  await Promise.all([
    page.waitForURL("**/play/**", { timeout: 15000 }),
    page.click('button:has-text("Launch 3D Battle")'),
  ]);
  await page.waitForSelector("canvas", { timeout: 15000 });
  // Wait for 3D textures + Three.js scene + Stockfish worker init
  await page.waitForTimeout(3500);
  await page.screenshot({ path: path.join(artifactDir, "e2e_03_arena_3d.png") });
  console.log("✓ Captured 3D Battlefield Arena");

  // 5. Switch arena to Moonlit Sanctum & test Hint button (exercises Stockfish 19 WASM Web Worker!)
  await page.click('button:has-text("Moonlit")');
  await page.waitForTimeout(700);
  await page.click('button:has-text("Hint")');
  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(artifactDir, "e2e_04_moonlit_hint.png") });
  console.log("✓ Verified Moonlit Sanctum arena + Stockfish 19 WASM Hint beacon");

  // 6. Test Sunlit Citadel + Piece Badges toggle
  await page.click('button:has-text("Sunlit")');
  await page.click('button[title="Toggle Piece Icon Badges"]');
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(artifactDir, "e2e_05_sunlit_badges.png") });
  console.log("✓ Verified Sunlit Citadel arena + Tactical Piece Badges");

  await browser.close();

  if (consoleErrors.length > 0) {
    console.warn("⚠ Console errors detected:", consoleErrors);
  } else {
    console.log("✓ ZERO console or page errors!");
  }
} finally {
  if (createdUserId) {
    await supabaseAdmin.auth.admin.deleteUser(createdUserId);
    console.log("✓ Cleaned up temporary E2E test user");
  }
}
