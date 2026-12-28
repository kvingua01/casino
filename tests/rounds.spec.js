const {test,expect} = require('@playwright/test');

test('signed-in games settle against the same saved points',async ({page,request}) => {
  const name = 'rounds_'+Date.now(), password = 'local-player-only';
  async function post(action,data,token) {
    return request.post('/api/points/'+action,{data,headers:{Authorization:'Bearer '+token}});
  }
  const player = (await (await post('register',{name,password})).json()).token;
  const admin = (await (await post('admin',{password:'local-test-only'})).json()).token;
  expect((await post('grant',{name,amount:500},admin)).ok()).toBeTruthy();
  const balance = async () => (await post('balance',{},player)).json();
  for (const amount of [0,-10,1.5,501]) {
    expect((await post('round',{game:'slots',amount},player)).status()).toBe(409);
  }
  expect((await post('round',{game:'slots',amount:1},admin)).status()).toBe(401);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
  async function login() {
    await page.click('#account');
    await page.fill('#username',name);
    await page.fill('#pass',password);
    await page.click('#signin button:first-of-type');
    await expect(page.locator('#points')).toContainText('account points');
    await page.click('#dismiss');
  }
  await login();
  let points = 500;
  async function action(selector) {
    const response = page.waitForResponse(r => r.url().endsWith('/round'));
    await page.click(selector);
    return (await response).json();
  }
  async function verify(delta) {
    points = Math.round((points+delta)*10)/10;
    await expect(page.locator('#balance')).toHaveText(String(points));
    expect((await balance()).points).toBe(points);
  }
  await page.click('.red[aria-pressed]');
  await page.fill('#roulette input','5');
  const spin = await action('#spin');
  await verify(spin.color === 0 ? 5 : -5);
  await page.click('[data-game=slots]');
  const {stops} = await action('#pull');
  const kinds = new Set(stops).size;
  await verify(kinds === 3 ? -5 : kinds === 2 ? 5 : stops[0] === 6 ? 145 : 25);
  await page.click('[data-game=plinko]');
  const {steps} = await action('#plinko button[type=submit]');
  await verify(5*([12,4.5,2,.2,0,.2,2,4.5,12][steps.filter(Boolean).length]-1));
  await page.click('[data-game=prize]');
  const {stop} = await action('#prize button');
  await verify(5*(require('../prize-wheel')(stop)-1));
  await page.click('[data-game=racing]');
  await page.fill('#racing input','5');
  const {winner} = await action('#racing button');
  await verify(winner === 0 ? 15 : -5);
  await page.click('[data-game=blackjack]');
  let hand = await action('#deal');
  if (hand.playing) {
    expect(hand.dealer[1]).toBeNull();
    expect((await balance()).points).toBeCloseTo(points-10);
    await page.reload();
    await expect(page.locator('#account')).toContainText(name);
    const id = hand.id;
    hand = await action('#stand');
    expect((await post('round',{game:'blackjack',action:'stand',id},player)).status()).toBe(409);
  }
  await verify(hand.change);
});
