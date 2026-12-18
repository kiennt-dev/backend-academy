import { test, expect, Page } from "@playwright/test";
import { strToU8, zipSync, unzipSync, strFromU8 } from "fflate";
import { readFileSync } from "node:fs";
const file = process.env.PRIVATE_LESSON;
const fixture = {
  id: "TEST-01",
  chapter: "Test",
  title: "Bài kiểm thử",
  course: "Test",
  priority: "Test",
  minutes: 1,
  version: "1",
  requires: [],
  goals: ["Test"],
  sections: [{ title: "Chạy mã", body: "Kiểm tra", code: "print(2 + 3)" }],
  tasks: [
    {
      id: "T-1",
      title: "Tác vụ kiểm thử",
      prompt: "Trả 1",
      level: 1,
      required: true,
      starter: "def f():\n    return 1",
      solution: "def f():\n    return 1",
      fn: "f",
      hints: ["Cố lên"],
      why: "Trả số",
      tests: [{ expected: 1 }],
    },
  ],
  quiz: [
    {
      id: "Q-1",
      ask: "Câu kiểm tra",
      options: ["Đúng", "Sai"],
      answers: ["Đúng"],
      topic: "Thử",
      explain: "Đối chiếu",
    },
  ],
  terms: [],
  cards: [{ front: "A", back: "B" }],
};
function pack(lessons: any[]) {
  return {
    name: "test.zip",
    mimeType: "application/zip",
    buffer: Buffer.from(
      zipSync({ "academy.json": strToU8(JSON.stringify({ lessons })) }),
    ),
  };
}
async function load(p: Page, f: any = pack([fixture])) {
  await p.goto("/#quan-ly");
  await p.locator("input[type=file]").setInputFiles(f);
  await p.getByText("Xác nhận nạp").click();
  await expect(p.locator("article")).toBeVisible();
}
test("privacy and invalid package", async ({ page: p }) => {
  await p.goto("/");
  await expect(p.locator("main h1")).toHaveText("Bắt đầu học Python");
  await p.goto("/#quan-ly");
  await p.locator("input[type=file]").setInputFiles(pack([fixture, fixture]));
  await expect(p.getByRole("alert")).toContainText("Trùng mã");
});
test("quiz, progress, spaced review and page reload", async ({ page: p }) => {
  await load(p);
  await p.goto("/#thi");
  await p.getByText("Quiz bài học").first().click();
  await p.getByText("Sai", { exact: true }).click();
  await p.waitForTimeout(450);
  await p.reload();
  await expect(p.getByRole("radio").last()).toBeChecked();
  await p.getByText("Nộp bài thi").click();
  await expect(p.locator(".panel")).toContainText("Cần ôn lại");
  await p.goto("/#on");
  await p.getByText("Câu sai", { exact: true }).click();
  await p.getByText("Lật thẻ").click();
  await expect(p.locator(".flash")).toContainText("Đối chiếu");
  await p.getByText("Đã nhớ").click();
});
test("encrypted full backup, incorrect password, clean device restore", async ({
  page: p,
  browser,
}) => {
  await load(p);
  await p.locator("article input[type=checkbox]").check();
  await p.goto("/#quan-ly");
  await p.getByLabel("Mật khẩu").fill("example testing");
  const wait = p.waitForEvent("download");
  await p.getByText("Full Backup", { exact: true }).click();
  const backup = await (await wait).path();
  expect(readFileSync(backup).includes(Buffer.from("Test"))).toBeFalsy();
  const q = await browser.newPage();
  await q.goto("http://127.0.0.1:4173/#quan-ly");
  await q.getByLabel("Mật khẩu").fill("wrong");
  await q.locator("input[type=file]").setInputFiles(backup);
  await expect(q.getByRole("alert")).toContainText("Sai mật khẩu");
  await q.getByLabel("Mật khẩu").fill("example testing");
  await q.locator("input[type=file]").setInputFiles(backup);
  await q.getByText("Xác nhận nạp").click();
  await expect(q.locator("article input[type=checkbox]")).toBeChecked();
  await q.close();
});
test("responsive routes", async ({ page: p }) => {
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await load(p, file || pack([fixture]));
  for (let width of [360, 1280]) {
    await p.setViewportSize({ width, height: 800 });
    for (let r of [
      "hoc",
      "tap",
      "tap/" +
        (file
          ? JSON.parse(
              strFromU8(unzipSync(readFileSync(file))["academy.json"]),
            ).lessons[0].tasks.at(-1).id
          : "T-1"),
      "thi",
      "du-an",
      "code",
      "on",
      "tong-quan",
      "lo-trinh",
      "so",
      "tu-dien",
      "quan-ly",
      "cai-dat",
    ]) {
      await p.goto("/#" + r);
      await p.waitForTimeout(130);
      expect(
        await p.evaluate(() => document.documentElement.scrollWidth),
        r,
      ).toBeLessThanOrEqual(width + 1);
      expect(await p.locator("h1").count(), r).toBeGreaterThan(0);
    }
  }
  expect(errors).toEqual([]);
});
test("offline Python, input, function trace and grading", async ({
  page: p,
  context,
}) => {
  await load(p);
  await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, {
    timeout: 20000,
  });
  const failures: string[] = [];
  p.on("requestfailed", (req) => failures.push(req.url()));
  await p.waitForFunction(async () => {
    const stores = await indexedDB.databases();
    const name = stores.find((db) =>
      db.name?.startsWith("backend-academy:"),
    )?.name;
    if (!name) return false;
    return new Promise<boolean>((resolve) => {
      const db = indexedDB.open(name);
      db.onsuccess = () => {
        const req = db.result
          .transaction("state")
          .objectStore("state")
          .get("current");
        req.onsuccess = () => {
          db.result.close();
          resolve(req.result?.lessons?.length === 1);
        };
      };
    });
  });
  await context.setOffline(true);
  await p.reload();
  await expect(p.locator("article")).toBeVisible();
  expect(failures).toEqual([]);
  await p.locator(".lab summary").first().click();
  await p.locator(".lab textarea").first().fill("37");
  await p
    .locator(".cm-content")
    .first()
    .fill("def add(x):\n    return x + 5\nprint(add(int(input())))");
  await p.getByText("Từng bước").first().click();
  await expect(p.locator(".output")).toContainText("42");
  await expect(p.locator(".trace")).toBeVisible();
  await p.goto("/#tap/T-1");
  await p.getByText("Nộp bài", { exact: true }).click();
  await expect(p.locator(".output")).toContainText("Đạt 1 / 1");
  await p.locator(".cm-content").fill("def f():\n    print(1)");
  await p.getByText("Nộp bài", { exact: true }).click();
  await expect(p.locator(".output")).toContainText("Đạt 0 / 1");
});
test("private pack samples and reference solutions", async ({ page: p }) => {
  test.skip(!file);
  await load(p, file);
  const lesson = JSON.parse(
    strFromU8(unzipSync(readFileSync(file!))["academy.json"]),
  ).lessons[0];
  let n = 0;
  for (let s of lesson.sections.filter((x: any) => x.code)) {
    const lab = p.locator(".lab").nth(n++);
    await lab.getByText("Chạy thử").click();
    await expect(lab.locator(".output")).toContainText(
      s.expected.split("\n").pop(),
    );
  }
  for (const task of lesson.tasks) {
    await p.goto("/#tap/" + task.id);
    await expect(p.locator("h1")).toHaveText(task.title);
    await p.locator(".cm-content").fill(task.solution);
    await p.getByText("Nộp bài", { exact: true }).click();
    await expect(p.locator(".output")).toContainText(
      "Đạt " + task.tests.length + " / " + task.tests.length,
    );
  }
});
test("timed programming exam and new lesson creation", async ({ page: p }) => {
  await load(p);
  await p.goto("/#thi");
  await p.getByText("Thi lập trình").click();
  await p.getByRole("button", { name: "Nộp bài", exact: true }).click();
  await expect(p.locator(".output")).toContainText("Đạt 1 / 1");
  await p.getByRole("button", { name: "Hoàn tất" }).click();
  await expect(p.locator(".panel h2")).toContainText("100%");
  await p.goto("/#quan-ly");
  await p.getByText("Soạn bài").click();
  await p.getByText("Lưu bài").click();
  await expect(p.locator("main")).toContainText("Nháp");
});
test("edit note, progress across update, rollback", async ({ page: p }) => {
  await load(p);
  await p.locator("article input[type=checkbox]").check();
  await load(p, pack([{ ...fixture, title: "Phiên bản mới", version: "2" }]));
  await expect(p.locator("article h1")).toHaveText("Phiên bản mới");
  await expect(p.locator("article input[type=checkbox]")).toBeChecked();
  await p.goto("/#quan-ly");
  await p.getByText("Đổi về giáo trình trước").click();
  await p.goto("/#hoc");
  await expect(p.locator("article h1")).toHaveText(fixture.title);
});
test("multi-file workspace, cancellation, trace studio", async ({
  page: p,
}) => {
  await p.goto("/#code");
  p.once("dialog", (d) => d.accept("lib.py"));
  await p.getByText("+ Tệp mới").click();
  await p.locator(".cm-content").fill("value = 317");
  await p.getByRole("button", { name: "main.py", exact: true }).click();
  await p.locator(".cm-content").fill("import lib\nprint(lib.value)");
  await p.getByText("Chạy thử").click();
  await expect(p.locator(".output")).toContainText("317");
  await p.locator(".cm-content").fill("while True: pass");
  await p.getByText("Chạy thử").click();
  await p.getByText("Dừng", { exact: true }).click();
  await expect(p.locator(".output")).toContainText("Đã dừng");
  await p.goto("/#mo-phong");
  await p.locator("select").first().selectOption({ label: "Đệ quy" });
  await p.getByRole("button", { name: "Từng bước" }).click();
  await expect(p.locator(".output")).toContainText("24");
});
test("milestones and offline persisted XP without duplication", async ({
  page: p,
}) => {
  await load(p);
  await p.locator("article input[type=checkbox]").check();
  await p.goto("/#tap/T-1");
  for (let i = 0; i < 2; i++) {
    await p.getByText("Nộp bài", { exact: true }).click();
    await expect(p.locator(".output")).toContainText("Đạt 1 / 1");
  }
  await p.goto("/#thi");
  await p.getByText("Quiz bài học").first().click();
  await p.getByText("Đúng", { exact: true }).click();
  await p.getByText("Nộp bài thi").click();
  await p.goto("/#tong-quan");
  await expect(p.locator("main")).toContainText("90 XP");
});

test("full backup resumes second lesson", async ({ page: p, browser }) => {
  const second = {
    ...fixture,
    id: "TEST-02",
    title: "Bài thử kế tiếp",
    tasks: [{ ...fixture.tasks[0], id: "T-2" }],
    quiz: [{ ...fixture.quiz[0], id: "Q-2" }],
  };
  await load(p, pack([fixture, second]));
  await p.locator(".chapters").getByText(second.title).click();
  await p.goto("/#quan-ly");
  const wait = p.waitForEvent("download");
  await p.getByText("Full Backup", { exact: true }).click();
  const file = await (await wait).path();
  const q = await browser.newPage();
  await q.goto("http://127.0.0.1:4173/#quan-ly");
  await q.locator("input[type=file]").setInputFiles(file);
  await q.getByText("Xác nhận nạp").click();
  await expect(q.locator("article h1")).toHaveText(second.title);
  await q.close();
});
test("115 lessons, append quiz as independent supplement", async ({
  page: p,
}) => {
  const many = Array.from({ length: 115 }, (_, n) => ({
    ...fixture,
    id: "L-" + n,
    title: "Mục " + n,
    chapter: "Chương " + Math.floor(n / 5),
    sections: [{ ...fixture.sections[0], body: "Dữ liệu thử ".repeat(600) }],
    tasks: [{ ...fixture.tasks[0], id: "T-" + n }],
    quiz: [{ ...fixture.quiz[0], id: "Q-" + n }],
  }));
  await load(p, pack(many));
  await expect(p.locator(".chapters")).toContainText("Mục 114");
  await load(p, {
    name: "add.zip",
    mimeType: "application/zip",
    buffer: Buffer.from(
      zipSync({
        "academy.json": strToU8(
          JSON.stringify({
            supplements: [
              {
                id: "L-5",
                baseVersion: "1",
                version: "2",
                quiz: [{ ...fixture.quiz[0], id: "NEW" }],
              },
            ],
          }),
        ),
      }),
    ),
  });
  await expect(p.locator(".chapters")).toContainText("Mục 114");
  await p.goto("/#thi");
  await p.getByText("Quiz bài học").first().click();
  await expect(p.locator("section")).toHaveCount(2);
});
