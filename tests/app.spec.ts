import { test, expect, Page } from "@playwright/test";
import { strToU8, zipSync, unzipSync, strFromU8 } from "fflate";
import { crc32, deflateSync } from "node:zlib";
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
  const url = p.url();
  await p.close();
  await context.setOffline(true);
  p = await context.newPage();
  p.on("requestfailed", (req) => failures.push(req.url()));
  await p.goto(url);
  await expect(p.locator("article")).toBeVisible();
  await p.reload();
  if (!(await p.locator("article").isVisible())) {
    console.log(
      "Offline check",
      p.url(),
      failures,
      (await p.locator("body").innerText()).slice(0, 100),
    );
  }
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
    if (await p.locator(".predict").count()) {
      await p.getByText("Nộp bài", { exact: true }).click();
      await expect(p.locator(".output")).toContainText("điền dự đoán");
      for (const [i, t] of task.tests.entries()) {
        const answers = JSON.parse(process.env.PRIVATE_PREDICTIONS || "{}");
        if (!answers[task.id])
          throw Error(
            "Set PRIVATE_PREDICTIONS for output prediction exercises",
          );
        await p.locator(".predict textarea").nth(i).fill(answers[task.id][i]);
      }
    }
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
function sampleImage() {
  function word(n: number) {
    const b = Buffer.alloc(4);
    b.writeUInt32BE(n);
    return b;
  }
  function chunk(key: string, data: Buffer) {
    const contents = Buffer.concat([Buffer.from(key), data]);
    return Buffer.concat([word(data.length), contents, word(crc32(contents))]);
  }
  const raw = Buffer.alloc(256 * 257);
  let seed = 17;
  for (let i = 0; i < raw.length; i++)
    if (i % 257) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      raw[i] = seed >>> 24;
    }
  const png = Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk(
      "IHDR",
      Buffer.concat([word(256), word(256), Buffer.from([8, 0, 0, 0, 0])]),
    ),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  return "data:image/png;base64," + png.toString("base64");
}
test("115 lessons, append quiz as independent supplement", async ({
  page: p,
}) => {
  const image = sampleImage();
  const many = Array.from({ length: 115 }, (_, n) => ({
    ...fixture,
    id: "L-" + n,
    title: "Mục " + n,
    chapter: "Chương " + Math.floor(n / 5),
    sections: [
      { ...fixture.sections[0], body: "Dữ liệu thử ".repeat(600), image },
    ],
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

test("two tabs protect the latest save", async ({ page: p, context }) => {
  await load(p);
  await p.goto("/#so");
  const q = await context.newPage();
  await q.goto("/#so");
  await expect(q.locator("main h1")).toContainText("Sổ tay");
  await expect(q.locator(".conflict")).toHaveCount(0);
  await p.locator("textarea").first().fill("Ghi chú mới từ tab 1");
  await expect(q.locator(".conflict")).toBeVisible();
  await q.getByText("Tải lại dữ liệu").click();
  await expect(q.locator("textarea").first()).toHaveValue(
    "Ghi chú mới từ tab 1",
  );
});
test("backup conflict picker, digest and checkpoint preview", async ({
  page: p,
}) => {
  await load(p);
  await p.goto("/#so");
  await p.locator("textarea").first().fill("Old");
  await p.goto("/#quan-ly");
  const download = p.waitForEvent("download");
  await p.getByText("Full Backup", { exact: true }).click();
  const backup = await (await download).path();
  await p.goto("/#so");
  await p.locator("textarea").first().fill("New");
  await p.goto("/#quan-ly");
  const files = unzipSync(readFileSync(backup));
  files["academy.json"][10] ^= 1;
  await p.locator("input[type=file]").setInputFiles({
    name: "broken.zip",
    mimeType: "application/zip",
    buffer: Buffer.from(zipSync(files)),
  });
  await expect(p.getByRole("alert")).toContainText("không khớp");
  await p.locator("input[type=file]").setInputFiles(backup);
  await p.getByText("Giữ tất cả trên máy").click();
  await p.getByText("Xác nhận nạp").click();
  await expect(p.locator("article")).toBeVisible();
  await p.goto("/#so");
  await expect(p.locator("textarea").first()).toHaveValue("New");
  await p.goto("/#quan-ly");
  await p.getByText("Tạo mốc khôi phục").click();
  await expect(p.getByText(/Mốc thủ công/)).toBeVisible();
  await p.getByText(/Mốc thủ công/).click();
  await expect(p.getByText("Xem trước dữ liệu")).toBeVisible();
});
test("changes to tests retire old scores but keep the attempt", async ({
  page: p,
}) => {
  await load(p);
  await p.goto("/#tap/T-1");
  await p.getByText("Nộp bài", { exact: true }).click();
  await expect(p.locator(".output")).toContainText("Đạt 1 / 1");
  await expect(p.getByText("So sánh với lời giải mẫu")).toBeVisible();
  await load(
    p,
    pack([
      {
        ...fixture,
        tasks: [{ ...fixture.tasks[0], tests: [{ expected: 2 }] }],
      },
    ]),
  );
  await p.goto("/#tap");
  await expect(p.locator("main")).toContainText("Làm lại");
  await p.goto("/#tap/T-1");
  await p.getByText("Lịch sử · 1 lần").click();
  await expect(p.getByText(/Đề cũ/)).toBeVisible();
});
test("project tests reject wrong code then accept correct solution", async ({
  page: p,
}) => {
  const project = {
    title: "Project",
    brief: "Test",
    steps: ["Test"],
    starter: "def f():\n    return 0",
    tests: "from main import f\nassert f() == 1",
    solution: "def f():\n    return 1",
  };
  await load(p, pack([{ ...fixture, project }]));
  await p.goto("/#du-an");
  await p.getByText("Chấm dự án").click();
  await expect(p.locator(".output")).toContainText("AssertionError");
  await p.locator(".cm-content").fill(project.solution);
  await p.getByText("Chấm dự án").click();
  await expect(p.locator(".output")).toContainText("Qua bộ kiểm thử");
  await p.getByRole("checkbox").check();
  await expect(p.getByText("Đã hoàn thành dự án")).toBeVisible();
});
test("plan, topic results, chapter and quiz retake after correction", async ({
  page: p,
}) => {
  await load(p);
  await p.goto("/#tong-quan");
  await p.getByText("Lịch gợi ý 7 ngày").click();
  await p.getByText("Điền vào ngày trống").click();
  await expect(p.getByPlaceholder("Nhiệm vụ cá nhân").first()).toHaveValue(
    /TEST-01/,
  );
  await p.goto("/#thi");
  await p.getByText("Kiểm tra chương", { exact: true }).click();
  await p.getByText("Sai", { exact: true }).click();
  await p.getByText("Nộp bài thi").click();
  await expect(p.locator(".panel")).toContainText("Thử · 0/1");
  await p.goto("/#tong-quan");
  await expect(p.locator(".coach")).toContainText("Đọc lại phần Thử");
  await p.goto("/#thi");
  await p.getByText("Quiz bài học", { exact: true }).click();
  await p.getByText("Đúng", { exact: true }).click();
  await p.getByText("Nộp bài thi").click();
  await expect(p.locator(".panel")).toContainText("100%");
  await load(
    p,
    pack([{ ...fixture, quiz: [{ ...fixture.quiz[0], answers: ["Sai"] }] }]),
  );
  await expect(p.locator(".chapters")).toContainText("0%");
  await p.goto("/#tong-quan");
  await expect(p.locator("main")).toContainText("0 XP");
});
test("accessible transitions and Python catalogue", async ({ page: p }) => {
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.goto("/#cai-dat");
  await p.locator("nav a[href='#code']").click();
  await expect(p.locator("main")).toHaveCSS("animation-name", "arrive");
  await p.goto("/#cai-dat");
  await p.getByText("Giảm chuyển động").click();
  await p.goto("/#tu-dien");
  await expect(p.locator("main")).toHaveCSS("animation-name", "none");
  await p.getByText("Mở danh mục hàm và phương thức").click();
  await p.locator("main input").fill("str.upper");
  await expect(p.locator("summary code")).toHaveText("str.upper");
});
test("reject prerequisite cycles, edit a quiz via form", async ({
  page: p,
}) => {
  await p.goto("/#quan-ly");
  await p.locator("input[type=file]").setInputFiles(
    pack([
      { ...fixture, requires: ["TEST-02"] },
      {
        ...fixture,
        id: "TEST-02",
        draft: true,
        tasks: [],
        quiz: [],
        requires: [fixture.id],
      },
    ]),
  );
  await expect(p.getByRole("alert")).toContainText("Vòng lặp");
  await load(p);
  await p.goto("/#quan-ly");
  await p.getByText("Sửa", { exact: true }).click();
  await p.getByText("Q-1 · Câu kiểm tra").click();
  await p
    .getByRole("textbox", { name: "Câu hỏi", exact: true })
    .fill("Câu vừa sửa");
  await p.getByText("Lưu bài").click();
  await expect(p.getByText("Quản lý nội dung")).toBeVisible();
  await p.goto("/#thi");
  await p.getByText("Quiz bài học", { exact: true }).click();
  await expect(p.getByText("Câu vừa sửa")).toBeVisible();
});

test("upgrades the original IndexedDB layout without losing work", async ({
  page: p,
}) => {
  await p.goto("/");
  await p.evaluate(async (lesson) => {
    const request = indexedDB.open("backend-academy:/");
    await new Promise<void>((resolve, reject) => {
      request.onsuccess = () => {
        const tx = request.result.transaction("state", "readwrite");
        tx.objectStore("state").put(
          {
            lessons: [lesson],
            data: {
              current: lesson.id,
              marks: { ["read" + lesson.id]: true },
              numbers: { ["quiz" + lesson.id]: 100 },
              files: { "main.py": "print(123)" },
            },
          },
          "current",
        );
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      };
    });
  }, fixture);
  await p.reload();
  await expect(p.locator("article input[type=checkbox]")).toBeChecked();
  await expect(p.locator(".chapters")).toContainText("100%");
  await p.goto("/#code");
  await expect(p.locator(".cm-content")).toContainText("print(123)");
  await p.locator(".cm-content").fill("print(456)");
  await p.waitForTimeout(550);
  await p.reload();
  await expect(p.locator(".cm-content")).toContainText("print(456)");
});

test("indicator follows interrupted navigation and resizes with the tabs", async ({
  page: p,
}) => {
  await load(p);
  const active = p.locator("nav .current");
  const offset = () =>
    active.evaluate((el) => {
      const target = el.getBoundingClientRect(),
        line = document.querySelector(".indicator")!.getBoundingClientRect();
      return Math.abs(target.x - line.x) + Math.abs(target.right - line.right);
    });
  await expect.poll(offset).toBeLessThan(1);
  await p.locator("nav [href='#on']").click();
  await p.locator("nav [href='#tap']").click();
  await expect(p.locator(".page")).toHaveAttribute("data-direction", "back");
  await expect.poll(offset).toBeLessThan(1);
  await p.setViewportSize({ width: 1000, height: 880 });
  await expect.poll(offset).toBeLessThan(1);
  await p.locator(".more").focus();
  await p.keyboard.press("Enter");
  await expect(p.locator(".menu a").first()).toBeFocused();
  await p.keyboard.press("Escape");
  await expect(p.locator(".more")).toBeFocused();
  await expect(p.locator(".menu")).toHaveCount(0);
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.locator("nav [href='#thi']").click();
  await expect(p.locator("main")).toHaveCSS("animation-name", "none");
  await expect.poll(offset).toBeLessThan(1);
  await p.setViewportSize({ width: 360, height: 820 });
  await p.locator("button.mobile").click();
  await p.locator(".menu a[href='#on']").click();
  await expect(p.locator(".flash")).toBeVisible();
  await expect(p.locator(".menu")).toHaveCount(0);
});
test("worksheet, chapter paper and alternate Python test inputs", async ({
  page: p,
}) => {
  const sheet = [
    { label: "One", accept: ["1"] },
    { label: "Explain", rubric: "I verified the result" },
  ];
  const code = {
    ...fixture.tasks[0],
    id: "KT-test",
    fn: undefined,
    starter: "print(4 + 1)",
    solution: "print(4 + 1)",
    tests: [{ expected: "5" }, { expected: "6", substitute: [4, 5] }],
  };
  await load(
    p,
    pack([
      {
        ...fixture,
        tasks: [{ ...fixture.tasks[0], tests: [], sheet }],
        final: { minutes: 12, code, sheet },
      },
    ]),
  );
  await p.goto("/#tap/T-1");
  const fill = async () => {
    await p.locator(".fields textarea").nth(0).fill("1");
    await p.locator(".fields textarea").nth(1).fill("Explanation");
    await p.locator(".fields input").check();
  };
  await fill();
  await p.getByText("Nộp bài", { exact: true }).click();
  await expect(p.locator(".answer-check")).toContainText("Đạt 2 / 2");
  await p.goto("/#thi");
  await p.getByText("Kiểm tra chương", { exact: true }).click();
  await fill();
  await p.locator(".cm-content").fill("print(5)");
  await p.getByText("Nộp bài", { exact: true }).click();
  await expect(p.locator(".output")).toContainText("Đạt 1 / 2");
  await p.locator(".cm-content").fill(code.solution);
  await p.getByText("Nộp bài", { exact: true }).click();
  await expect(p.locator(".output")).toContainText("Đạt 2 / 2");
  await p.getByText("Hoàn tất", { exact: true }).click();
  await expect(p.locator(".assessment h2")).toContainText("100%");
});

test("nested Python values, identity and repeated calls", async ({
  page: p,
}) => {
  const task = {
    ...fixture.tasks[0],
    pure: true,
    tests: [
      {
        expected: {
          calls: ["A", "B"].map((x) => ({
            inputs: "[('" + x + "', 2)]",
            output: "{'" + x + "': 2}",
            rules: "keep",
          })),
        },
      },
    ],
  };
  await load(p, pack([{ ...fixture, tasks: [task] }]));
  await p.goto("/#tap/T-1");
  for (const [body, ok] of [
    ["v = dict(a)\n    a.clear()\n    return v", false],
    ["return {'A':2}", false],
    ["return dict(a)", true],
  ] as const) {
    await p.locator(".cm-content").fill("def f(a):\n    " + body);
    await p.getByText("Nộp bài", { exact: true }).click();
    await expect(p.locator(".output")).toContainText(
      ok ? "Đạt 1 / 1" : "Đạt 0 / 1",
    );
  }
});
