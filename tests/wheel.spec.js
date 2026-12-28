const {test,expect} = require('@playwright/test');
const prizeAt = require('../prize-wheel');

test('wheel odds match the five sectors and partial losses',async ({page})=>{
  const stops = Array.from({length:100},(_,i)=>prizeAt(i));
  expect(stops.reduce((sum, multiplier) => sum + multiplier * 10, 0)).toBe(850);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.setViewportSize({width:360,height:780});
  await page.goto('/?game=prize');
  await expect(page.locator('#prize')).not.toContainText('%');
  const labels = ['0.2×','2.0×','0.5×','3.0×','1.5×'];
  await expect(page.locator('#rotor text')).toHaveText(labels);
  let points = 100;
  for (const [multiplier,weight] of [[.2,35],[.5,32],[1.5,18],[2,10],[3,5]]) {
    expect(stops.filter(m=>m===multiplier)).toHaveLength(weight);
    const index = stops.indexOf(multiplier);
    await page.evaluate(i=> Math.random=()=> (i+.5)/100,index);
    await page.click('#prize button');
    points += 5*(multiplier-1);
    await expect(page.locator('#balance')).toHaveText(String(points));
    await expect(page.locator('#prize p')).toHaveText(multiplier.toFixed(1)+'× · '+(multiplier<1?'Lost ':'Won ')+Math.abs(5*(multiplier-1)));
    const angle = await page.locator('#rotor').evaluate(g=>g.transform.baseVal.getItem(0).angle);
    const sector = labels.indexOf(multiplier.toFixed(1)+'×');
    expect(angle%360).toBeCloseTo(360-(sector+0.5)*72);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(360);
});

test('horses round the bends and finish at the starting line',async ({page})=>{
  await page.clock.install();
  await page.goto('/?game=racing');
  await page.clock.pauseAt(new Date(Date.now()+2000));
  await page.evaluate(()=>Math.random=()=>0);
  await page.evaluate(()=>document.querySelector('#racing').requestSubmit());
  const position = () => page.locator('.runner').first().evaluate(g=>{
    const {e,f} = g.transform.baseVal.getItem(0).matrix;
    return [Math.round(e),Math.round(f)];
  });
  expect(await position()).toEqual([320,29]);
  await page.clock.runFor(1200);
  expect((await position())[0]).toBeGreaterThan(550);
  await page.clock.runFor(1200);
  expect((await position())[1]).toBeGreaterThan(360);
  await page.clock.runFor(1200);
  expect((await position())[0]).toBeLessThan(90);
  await page.clock.runFor(1300);
  expect(await position()).toEqual([320,29]);
  await expect(page.locator('.champion')).toContainText('Copper');
});

test('each lane wins one equal quarter of draws and pays the same return', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/?game=racing');
  let balance = 100;
  for (let lane = 0; lane < 4; lane++) {
    await page.selectOption('#pick',String(lane));
    for (const draw of [lane/4, (lane+1)/4 - Number.EPSILON]) {
      await page.evaluate(value => { Math.random = () => value; },draw);
      await page.click('#racing button');
      await expect(page.locator('.lane').nth(lane)).toHaveClass(/champion/);
      const finishers = await page.locator('.runner').evaluateAll(runners =>
        runners.map(horse => Math.round(horse.transform.baseVal.getItem(0).matrix.e) === 320));
      expect(finishers).toEqual([0,1,2,3].map(i => i === lane));
      balance += 15;
      await expect(page.locator('#balance')).toHaveText(String(balance));
    }
  }
});
