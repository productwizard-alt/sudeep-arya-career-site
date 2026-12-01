#!/usr/bin/env node
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.env.PORTFOLIO_QA_BASE_URL || "http://127.0.0.1:4178";
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] });
try {
  for (const width of [1440, 768, 390, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 920 }, reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", route => new URL(route.request().url()).origin === new URL(base).origin ? route.continue() : route.abort());
    const verifyLayout = async (label) => {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert(overflow <= 1, `${label}: ${width}px horizontal overflow ${overflow}`);
    };
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await verifyLayout("home");
    await page.getByRole("link", { name: "For Recruiters", exact: true }).click();
    await page.waitForURL("**/recruiters/");
    await verifyLayout("recruiters");
    assert.match(await page.getByRole("link", { name: "Schedule Recruiter Call", exact: true }).first().getAttribute("href"), /calendly\.com\/zsudeepharya\/30min$/);
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.getByRole("link", { name: "For Brands", exact: true }).click();
    await page.waitForURL("**/audit/");
    await verifyLayout("brand audit");
    await page.getByRole("link", { name: "Request an Audit", exact: true }).first().click();
    await page.waitForURL("**/contact/?intent=audit#contact-form");
    await verifyLayout("contact");
    const reason = page.getByLabel("Reason for contact");
    assert.equal(await reason.inputValue(), "Digital acceleration audit");
    assert.equal(await page.locator("#contact-form").getAttribute("action"), "/contact/success/");
    assert.equal(await page.locator("#contact-form").getAttribute("data-netlify"), "true");
    await page.goto(base + "/contact/?intent=unexpected#contact-form");
    assert.equal(await reason.inputValue(), "");
    assert.deepEqual(errors, []);
    console.log(`PASS: recruiter, audit, and contact paths at ${width}px`);
    await page.close();
  }
} finally {
  await browser.close();
}
