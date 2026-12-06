const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const context = vm.createContext({assert, exists: file => fs.existsSync(path.join(__dirname, file))});
for (const file of ["heroes.js", "logic.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, file), "utf8"), context);
}
vm.runInContext(`
  assert.equal(byKey.size, HEROES.length);
  assert.ok(eligible("quote").some(hero => hero.quoteRu));
  assert.ok(eligible("quote").some(hero => !hero.quoteRu));
  for (const hero of HEROES) {
    assert.ok(attributes[hero.attr] && genders[hero.gender] && difficulties[hero.complexity]
      && hero.species && hero.positions.length && hero.positions.every(position => positions[position])
      && Number.isInteger(hero.year));
    assert.ok(exists("assets/heroes/" + hero.key + ".png"));
    if (hero.ability) assert.ok(exists("assets/abilities/" + hero.key + ".png"));
    if (hero.quoteRu !== undefined) assert.ok(hero.quote && /[а-яё]/iu.test(hero.quoteRu));
    assert.ok(compare(hero, hero).every(cell => cell[1] === "yes"));
  }
  for (const mode of Object.keys(modes)) {
    const round = freshRound(mode);
    assert.equal(round.target, dailyTarget(mode));
    assert.ok(eligible(mode).some(h => h.key === round.target));
    for (const hero of HEROES.filter(h => h.key !== round.target)) {
      assert.ok(submitGuess(round, hero.key));
      assert.equal(submitGuess(round, hero.key), false);
    }
    assert.ok(submitGuess(round, round.target));
    assert.equal(round.guesses.length, HEROES.length);
    assert.equal(submitGuess(round, round.target), false);
    assert.notEqual(freshRound(mode, round.target).target, round.target);
  }
  const guess = {...HEROES[0], species:"Человек, дух", positions:[1, 2], year:2011};
  const target = {...guess, species:"Дух", positions:[2, 3], year:2012};
  assert.equal(compare(guess, target).length, classicHeadings.length);
  assert.equal(compare(guess, target)[1][1], "some");
  assert.equal(compare(guess, target)[2][1], "some");
  assert.equal(compare(guess, target)[6][2], "↑");
  assert.equal(compare(target, guess)[6][2], "↓");
`, context);
console.log("OK: assets, daily rounds, all guesses, comparisons and replay.");
