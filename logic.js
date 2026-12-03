"use strict";

const modes = {
  classic: "Кто загадан?",
  quote: "Кто произносит эту фразу?",
  ability: "Чья это способность?",
  portrait: "Кто на портрете?"
};
const attributes = { str: "Сила", agi: "Ловкость", int: "Интеллект", all: "Универсал" };
const genders = { m: "Мужской", f: "Женский", x: "Без пола" };
const positions = ["", "Керри", "Мид", "Оффлейн", "Саппорт", "Хард-саппорт"];
const difficulties = ["", "Лёгкая (1)", "Средняя (2)", "Высокая (3)"];
const classicHeadings = ["Пол", "Раса", "Позиция", "Основной атрибут", "Тип атаки", "Сложность", "Год релиза"];
const byKey = new Map(HEROES.map(hero => [hero.key, hero]));
const today = new Date().toLocaleDateString("sv-SE");
const storageKey = "dotadle-v1";

function eligible(mode) {
  return HEROES.filter(hero => mode === "quote" ? hero.quote : mode === "ability" ? hero.ability : true);
}

function dailyTarget(mode) {
  let hash = 2166136261;
  for (const ch of today + mode) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  const pool = eligible(mode);
  return pool[(hash >>> 0) % pool.length].key;
}

function freshRound(mode, previous) {
  if (!previous) return { target: dailyTarget(mode), guesses: [], daily: true };
  const pool = eligible(mode).filter(hero => hero.key !== previous);
  return { target: pool[Math.floor(Math.random() * pool.length)].key, guesses: [], daily: false };
}

function submitGuess(round, key) {
  if (!byKey.has(key) || round.guesses.includes(round.target)) return false;
  if (round.guesses.includes(key)) return false;
  round.guesses.push(key);
  return true;
}

function compare(guess, answer) {
  function exact(label, left, right) {
    return [label, left === right ? "yes" : "no"];
  }

  function overlap(label, left, right) {
    const shared = left.filter(value => right.includes(value)).length;
    const match = shared === left.length && shared === right.length ? "yes" : shared > 0 ? "some" : "no";
    return [label, match];
  }

  const year = exact(guess.year, guess.year, answer.year);
  if (guess.year !== answer.year) year.push(guess.year < answer.year ? "↑" : "↓");

  return [
    exact(genders[guess.gender], guess.gender, answer.gender),
    overlap(guess.species, guess.species.toLowerCase().split(", "), answer.species.toLowerCase().split(", ")),
    overlap(guess.positions.map(position => positions[position]).join(", "), guess.positions, answer.positions),
    exact(attributes[guess.attr], guess.attr, answer.attr),
    exact(guess.attack === "Melee" ? "Ближний бой" : "Дальний бой", guess.attack, answer.attack),
    exact(difficulties[guess.complexity], guess.complexity, answer.complexity),
    year
  ];
}
