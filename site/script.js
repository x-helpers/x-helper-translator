"use strict";

const EXAMPLES = [
  { lang: "fa", dir: "rtl", text: "سلام! جلسه فردا ساعت چند شروع می‌شود؟", english: "Hi! What time does the meeting start tomorrow?" },
  { lang: "de", dir: "ltr", text: "Danke, das Paket ist heute angekommen.", english: "Thanks, the package arrived today." },
  { lang: "es", dir: "ltr", text: "¿Puedes enviarme la última versión?", english: "Can you send me the latest version?" },
  { lang: "ja", dir: "ltr", text: "ご返信ありがとうございます。", english: "Thank you for your reply." },
];

const text = document.getElementById("demoText");
const dot = document.getElementById("demoDot");
const label = document.getElementById("demoLabel");
let current = 0;

function show(value, lang, dir) {
  text.textContent = value;
  text.lang = lang;
  text.dir = dir;
  text.parentElement.dataset.dir = dir;
}

dot.addEventListener("click", () => {
  const example = EXAMPLES[current];
  dot.classList.add("busy");
  dot.disabled = true;
  setTimeout(() => {
    show(example.english, "en", "ltr");
    dot.classList.remove("busy");
    label.textContent = "Done. That's all there is to it.";
  }, 450);
});

document.getElementById("demoNext").addEventListener("click", () => {
  if (dot.classList.contains("busy")) return;
  current = (current + 1) % EXAMPLES.length;
  const example = EXAMPLES[current];
  show(example.text, example.lang, example.dir);
  dot.disabled = false;
  label.textContent = "Try it: click the red dot";
});
