"use strict";

/* ===== ДАННЫЕ: редактируй вопросы и оружие здесь ===== */
/* Данные WEAPONS и QUESTIONS — в weapons-data.js (подключается раньше этого файла) */

/* ===== ЛОГИКА ===== */
const $ = id => document.getElementById(id);
const screens = { start:$("screen-start"), quiz:$("screen-quiz"), forge:$("screen-forge"), result:$("screen-result") };
let answers = [];          // выбранный индекс варианта на каждый вопрос
let current = 0;
let playerName = "";
let lastResult = null;

const LETTERS = ["А","Б","В","Г","Д"];

function showScreen(name){
  Object.values(screens).forEach(s=>s.classList.remove("is-active"));
  screens[name].classList.add("is-active");
  window.scrollTo({top:0,behavior:"smooth"});
}

function photoImg(key, cls, alt){
  return `<img class="${cls}" src="img/${key}.jpg" alt="${alt||""}" loading="lazy" onerror="if(!this.dataset.retry){this.dataset.retry=1;this.src='img/${key}.png'}else{this.remove()}">`;
}

function weaponCards(el){
  el.innerHTML = Object.entries(WEAPONS).map(([key,w])=>
    `<div class="weapon-card"><div class="photo-wrap"><span class="icon">${w.icon}</span>${photoImg(key,"weapon-photo",w.name)}</div><b>${w.name}</b><span>${w.tag}</span></div>`
  ).join("");
}
weaponCards($("weapon-grid"));
weaponCards($("weapon-grid-2"));

function selectedGun(){ return answers[current] || []; }

function updateNextState(){
  const n = selectedGun().length;
  const label = $("q-selected");
  label.textContent = n===0 ? "Ничего не выбрано" : n===1 ? "Выбран 1 вариант" : `Выбрано вариантов: ${n}`;
  $("btn-next").textContent = current === QUESTIONS.length-1 ? "Показать результат 🔥" : "Дальше →";
  $("btn-next").classList.toggle("is-ready", n>0);
}

function renderQuestion(){
  const q = QUESTIONS[current];
  $("q-counter").textContent = `Вопрос ${current+1} из ${QUESTIONS.length}`;
  $("q-percent").textContent = `${Math.round(current/QUESTIONS.length*100)}%`;
  $("progress-bar").style.width = `${current/QUESTIONS.length*100}%`;
  $("q-tag").textContent = `Вопрос ${current+1} · ${QUESTIONS.length-current} осталось`;
  $("q-text").textContent = q.text;
  $("q-hint").innerHTML = "☑️ Можно выбрать <b>несколько вариантов</b> — все, которые про тебя. Потом нажми «Дальше».";
  const box = $("q-options");
  box.innerHTML = "";
  q.options.forEach((opt,i)=>{
    const on = selectedGun().includes(i);
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-pressed", on ? "true" : "false");
    b.className = "option" + (on ? " selected" : "");
    b.innerHTML = `<span class="letter">${LETTERS[i]}</span><span class="emoji">${opt[1]}</span><span class="opt-text">${opt[0]}</span><span class="check" aria-hidden="true">✓</span>`;
    b.addEventListener("click",()=>toggleOption(i,b));
    box.appendChild(b);
  });
  $("btn-back").style.visibility = current===0 ? "hidden" : "visible";
  updateNextState();
  const card = $("quiz-card");
  card.classList.remove("is-leaving","is-shake"); void card.offsetWidth;
  card.style.animation = "in .35s cubic-bezier(.2,.9,.3,1.2)";
}

/* Множественный выбор: клик добавляет/убирает вариант, вопрос не закрывается сам */
function toggleOption(i, btn){
  if(!Array.isArray(answers[current])) answers[current] = [];
  const list = answers[current];
  const at = list.indexOf(i);
  if(at >= 0){ list.splice(at,1); btn.classList.remove("selected"); btn.setAttribute("aria-pressed","false"); }
  else { list.push(i); btn.classList.add("selected"); btn.setAttribute("aria-pressed","true"); }
  updateNextState();
}

function goNext(){
  if(selectedGun().length === 0){
    const card = $("quiz-card");
    $("q-hint").innerHTML = "⚠️ Сначала выбери хотя бы один вариант — можно несколько.";
    card.classList.remove("is-shake"); void card.offsetWidth; card.classList.add("is-shake");
    return;
  }
  const card = $("quiz-card");
  card.classList.add("is-leaving");
  setTimeout(()=>{
    if(current < QUESTIONS.length-1){ current++; renderQuestion(); }
    else { $("progress-bar").style.width = "100%"; $("q-percent").textContent = "100%"; forge(); }
  }, 230);
}

function computeScores(){
  const scores = {}; Object.keys(WEAPONS).forEach(k=>scores[k]=0);
  const maxPossible = {}; Object.keys(WEAPONS).forEach(k=>maxPossible[k]=0);
  QUESTIONS.forEach((q,qi)=>{
    // максимум для оружия: все его очки во всех вариантах вопроса
    // (игрок может отметить несколько вариантов, поэтому суммируем выбранные)
    for(const k in WEAPONS){
      q.options.forEach(o=>{ maxPossible[k] += (o[2][k]||0); });
    }
    const pickedList = Array.isArray(answers[qi]) ? answers[qi] : [];
    pickedList.forEach(idx=>{
      const picked = q.options[idx];
      if(picked) for(const k in picked[2]) scores[k] += picked[2][k];
    });
  });
  return Object.entries(scores)
    .map(([key,score])=>({key,score,share:maxPossible[key]? score/maxPossible[key] : 0}))
    .sort((a,b)=> b.share - a.share || b.score - a.score);
}

function forge(){
  showScreen("forge");
  const lines = [
    ["Куём твоё оружие…","Горн горячий, металл звенит. Сейчас посмотрим, что ты заслужил."],
    ["Закаливаем клинок…","Один добрый огонь — и характер уже виден в металле."],
    ["Проверяем баланс…","Хм. Интересный у тебя стиль. Осталось чуть-чуть."],
  ];
  let step = 0;
  const tick = ()=>{
    if(step < lines.length){ $("forge-title").textContent = lines[step][0]; $("forge-text").textContent = lines[step][1]; step++; setTimeout(tick, 650); }
    else showResult();
  };
  tick();
}

function showResult(){
  const ranked = computeScores();
  const top = ranked[0], second = ranked[1];
  const w = WEAPONS[top.key], w2 = WEAPONS[second.key];
  const match = Math.min(99, Math.round(top.share*100)) || 50;
  lastResult = { weapon:w, match, secondary:w2, name:playerName };

  /* Сохраняем результат на сервере — владелец увидит его на /moi-rezultaty */
  fetch("/api/results", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: playerName || "Без имени", weaponKey: top.key, weapon: w.name, icon: w.icon, match, secondary: w2.name })
  }).catch(() => {});

  $("result-for").textContent = playerName ? `${playerName}, твоё оружие:` : "Твоё оружие:";
  $("result-emblem").innerHTML = `<span class="emblem-emoji">${w.icon}</span>` + photoImg(top.key,"emblem-photo",w.name);
  $("result-name").textContent = w.name;
  $("result-desc").textContent = w.desc;
  $("result-weakness").textContent = w.weakness;
  $("result-secondary").textContent = `${w2.icon} ${w2.name}`;
  $("result-strengths").innerHTML = w.strengths.map(s=>`<li>${s}</li>`).join("");
  $("share-status").textContent = "";

  showScreen("result");
  // счётчик процентов
  const el = $("result-match"); const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(reduced){ el.textContent = match + "%"; return; }
  let n = 0; el.textContent = "0%";
  const timer = setInterval(()=>{ n += 2; if(n>=match){ n=match; clearInterval(timer);} el.textContent = n + "%"; }, 24);
}

$("btn-start").addEventListener("click",()=>{
  playerName = $("player-name").value.trim().slice(0,20);
  answers = QUESTIONS.map(()=>[]); current = 0;
  showScreen("quiz"); renderQuestion();
});
$("player-name").addEventListener("keydown",e=>{ if(e.key==="Enter") $("btn-start").click(); });

$("btn-back").addEventListener("click",()=>{
  if(current>0){ current--; renderQuestion(); }
});

$("btn-next").addEventListener("click", goNext);

$("btn-retry").addEventListener("click",()=>{
  answers = QUESTIONS.map(()=>[]); current = 0;
  showScreen("quiz"); renderQuestion();
});

$("btn-share").addEventListener("click",async()=>{
  if(!lastResult) return;
  const text = `Мне подходит ${lastResult.weapon.name} ${lastResult.weapon.icon} (${lastResult.match}%)! А какое оружие подходит тебе? ⚔️ ${location.href}`;
  const status = $("share-status");
  try{
    if(navigator.share){ await navigator.share({title:"Какое оружие тебе подходит?", text}); status.textContent = "Спасибо, что поделился! 🎉"; return; }
    throw new Error("no-share");
  }catch(e){
    if(e && e.name==="AbortError") return;
    try{
      await navigator.clipboard.writeText(text);
      status.textContent = "Текст скопирован! Вставь его друзьям 📋";
    }catch(_){
      status.textContent = text;
    }
  }
});
