import { expect, test, type Page } from "@playwright/test";

// Logs in through the real UI with seeded accounts (password from env, never
// hardcoded) and checks each role lands on its home and is denied other areas.
const PASSWORD = process.env.SEED_TEST_PASSWORD ?? "";
const email = (local: string) => `${local}@remotesea.test`;

test.beforeAll(() => {
  if (PASSWORD.length < 12)
    throw new Error(
      "SEED_TEST_PASSWORD is not set (source remotesea-api/test/seed/.env.seed.local)"
    );
});

async function login(page: Page, local: string) {
  await page.goto("/login");
  await page.locator('input[type="email"]').fill(email(local));
  await page.locator('input[type="password"]').fill(PASSWORD);
  await page.locator('button[type="submit"]').click();
}

const cases: { local: string; home: RegExp; role: string }[] = [
  { local: "talent.active.01", home: /\/talent(\/|$|\?)/, role: "TALENT" },
  { local: "talent.new.01", home: /\/talent(\/|$|\?)/, role: "TALENT" },
  {
    local: "employer.verified.01",
    home: /\/employer-dashboard/,
    role: "EMPLOYER owner",
  },
  {
    local: "employer.recruiter.01",
    home: /\/employer-dashboard/,
    role: "EMPLOYER recruiter",
  },
  {
    local: "employer.pending.01",
    home: /\/employer-dashboard/,
    role: "EMPLOYER pending",
  },
  { local: "admin.01", home: /\/admin/, role: "ADMIN" },
];

for (const c of cases) {
  test(`UI login ${c.local} (${c.role}) lands on its home`, async ({
    page,
  }) => {
    await login(page, c.local);
    await expect(page).toHaveURL(c.home, { timeout: 20_000 });
  });
}

test("UI login with a wrong password shows an error and stays on /login", async ({
  page,
}) => {
  await page.goto("/login");
  await page.locator('input[type="email"]').fill(email("talent.edge-case.01"));
  await page
    .locator('input[type="password"]')
    .fill("definitely-not-the-password");
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole("alert").first()).toBeVisible({
    timeout: 10_000,
  });
});

test("Banned account cannot sign in", async ({ page }) => {
  await login(page, "talent.banned.01");
  await page.waitForTimeout(2_000);
  await expect(page).toHaveURL(/\/login/);
});

test("Talent is kept out of the admin area", async ({ page }) => {
  await login(page, "talent.active.01");
  await expect(page).toHaveURL(/\/talent/, { timeout: 20_000 });
  await page.goto("/admin");
  await expect(page).not.toHaveURL(/\/admin(\/|$)/, { timeout: 10_000 });
});

test("Seeded flagship job is visible on the public job page", async ({
  page,
}) => {
  await page.goto("/jobs");
  await expect(page.getByText("QA Mekong Cloud").first()).toBeVisible({
    timeout: 20_000,
  });
});
