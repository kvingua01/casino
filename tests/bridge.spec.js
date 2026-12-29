const {test,expect} = require('@playwright/test');

test('climb, collect, fall and reach the summit with guest credits', async ({page}) => {
  await page.setViewportSize({width:360,height:780});
  await page.goto('/?game=bridge');
  await page.evaluate(()=>Math.random=()=>0);
  const start = page.locator('#bridgeSetup button');
  const left = page.getByRole('button',{name:/Left panel/}).and(page.locator(':enabled'));
  const balance = page.locator('#balance');
  await start.click();
  await expect(balance).toHaveText('95');
  await left.click();
  await expect(page.locator('#bank')).toHaveText('Collect 9 credits');
  await page.click('#bank');
  await expect(balance).toHaveText('104');
  await start.click();
  await left.click();
  await page.click('#panes button[aria-label="Right panel, row 2"]');
  await expect(balance).toHaveText('99');
  await expect(page.locator('.broken')).toHaveCount(1);
  await page.fill('#bridgeSetup input','99');
  await start.click();
  await expect(page.locator('#restart')).toBeHidden();
  for (let i=0;i<5;i++) await left.click();
  await expect(balance).toHaveText('2851.2');
  await expect(page.locator('#bridgeStatus')).toContainText('Summit');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(360);
});

test('account climb survives refresh and a move can settle only once', async ({page,request})=>{
  const name = 'climb_'+Date.now(), password = 'test-only-bridge';
  const post = async (action,data,token) => request.post('/api/points/'+action,{
    data, headers:{Authorization:'Bearer '+token}
  });
  const admin = (await (await post('admin',{password:'local-test-only'})).json()).token;
  const player = (await (await post('register',{name,password})).json()).token;
  expect((await post('grant',{name,amount:5},admin)).ok()).toBeTruthy();
  await page.goto('/?game=bridge');
  await page.click('#account');
  await page.fill('#username',name);
  await page.fill('#pass',password);
  await page.click('#signin button:first-of-type');
  await expect(page.locator('#points')).toHaveText('5 account points');
  await page.click('#dismiss');
  await page.click('#bridgeSetup button');
  await expect(page.locator('#balance')).toHaveText('0');
  const {hand} = await (await post('balance',{},player)).json();
  await page.goto('/');
  await expect(page.locator('#bank')).toBeVisible();
  await page.click('#bank');
  await expect(page.locator('#balance')).toHaveText('5');
  const stale = await post('round',{game:'bridge',action:'collect',id:hand.id,amount:5},player);
  expect(stale.status()).toBe(409);
  await page.click('#bridgeSetup button');
  await expect(page.locator("#bank")).toBeVisible();
  const result = page.waitForResponse(r=>r.url().endsWith('/round') && r.request().postDataJSON().action === 'step');
  await page.click('#panes button[aria-label="Left panel, row 1"]');
  const step = await (await result).json();
  if (step.id) await page.click('#bank');
  await expect(page.locator('#balance')).toHaveText(step.id?'9':'0');
  expect(await (await post('balance',{},player)).json()).toEqual({points:step.id?9:0});
});
