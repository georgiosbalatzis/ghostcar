import { expect, test } from "@playwright/test";
import { collectPageErrors, comparisonUrl, routeOpenF1, setPreferences, suzukaUrl } from "./fixtures.js";

async function openScene(page, url, { circuit = "monza", vz } = {}) {
  await setPreferences(page, { trackView: "3d" });
  await routeOpenF1(page, { circuit });
  await page.goto(vz ? `${url}&vz=${vz}` : url);
  await expect(page.locator(".stage canvas").first()).toBeVisible();
  await page.waitForFunction(() => window.__ghostcar3d?.ready === true);
}

const bandVisible = (page) => page.evaluate(() => window.__ghostcar3d.band.visible);
const menu = (page) => page.getByRole("button", { name: "Επιλογές προβολής" }).click();

test("3D shows the dominance band and legend", async ({ page }) => {
  const errors = collectPageErrors(page);
  await openScene(page, comparisonUrl);
  expect(await bandVisible(page)).toBe(true);
  await expect(page.locator(".stage__legend")).toContainText("Κυριαρχία πίστας");
  await menu(page);
  await expect(page.getByRole("menuitemradio", { name: "Κυριαρχία πίστας" })).toHaveAttribute("aria-checked", "true");
  expect(errors).toEqual([]);
});

test("Unreliable gaps leave 3D plain and select no colouring", async ({ page }) => {
  await openScene(page, comparisonUrl.replace("l1=7", "l1=5"));
  expect(await bandVisible(page)).toBe(false);
  await expect(page.locator(".stage__legend")).toHaveText("Πίστα");
  await menu(page);
  await expect(page.getByRole("menuitemradio", { name: "Χωρίς χρωματισμό" })).toHaveAttribute("aria-checked", "true");
});

test("Speed and brake legends work even with unreliable gaps", async ({ page }) => {
  await openScene(page, comparisonUrl.replace("l1=7", "l1=5"), { vz: "heatmap" });
  expect(await bandVisible(page)).toBe(true);
  await expect(page.locator(".scene-legend")).toContainText("Ταχύτητα · VER");
  await menu(page);
  await page.getByRole("menuitemradio", { name: "Φρενάρισμα" }).click();
  expect(await bandVisible(page)).toBe(true);
  await expect(page.locator(".scene-legend")).toContainText("Φρενάρισμα · VER");
  await menu(page);
  await page.getByRole("menuitemradio", { name: "Χωρίς χρωματισμό" }).click();
  expect(await bandVisible(page)).toBe(false);
  await expect(page.locator(".scene-legend")).toHaveCount(0);
});

test("The racing lines toggle starts off and its caption survives reload", async ({ page }) => {
  const errors = collectPageErrors(page);
  await openScene(page, suzukaUrl, { circuit: "suzuka" });
  await expect(page.locator(".scene-caption")).toHaveCount(0);
  await menu(page);
  const lines = page.getByRole("menuitemcheckbox", { name: "Γραμμές οδηγών" });
  await expect(lines).toHaveAttribute("aria-checked", "false");
  await lines.click();
  await expect(page.locator(".scene-caption")).toHaveText("Ενδεικτικές γραμμές · δείγματα θέσης ~4 Hz");
  expect(await page.evaluate(() => localStorage.getItem("f1s-3d-lines"))).toBe("1");
  await page.reload();
  await page.waitForFunction(() => window.__ghostcar3d?.ready === true);
  await expect(page.locator(".scene-caption")).toBeVisible();
  expect(errors).toEqual([]);
});

test("Sector chips appear with reliable gaps and disappear with unreliable gaps", async ({ page }) => {
  const errors = collectPageErrors(page);
  await openScene(page, `${comparisonUrl}&cam=top`);
  await expect(page.locator(".scene-sector")).toHaveCount(2);
  await expect(page.locator('.scene-sector[data-sector="0"]')).toHaveText("S1 | S2");
  await expect
    .poll(() => page.locator('.scene-sector[data-sector="1"]').evaluate((node) => getComputedStyle(node).opacity))
    .toBe("1");
  await page.goto(`${comparisonUrl.replace("l1=7", "l1=5")}&cam=top`);
  await expect(page.locator(".stage canvas").first()).toBeVisible();
  await expect(page.locator(".scene-sector")).toHaveCount(0);
  expect(errors).toEqual([]);
});
