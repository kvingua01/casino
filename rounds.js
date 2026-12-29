const {bridgeMove,bridgeRates} = require('./bridge');
const prizeAt = require('./prize-wheel');
const { randomInt, randomUUID } = require('node:crypto');

function check(condition, message = 'Invalid bet.') {
  if (!condition) throw Object.assign(new Error(message), {status:409});
}

function total(cards) {
  const low = cards.reduce((sum,c) => sum + Math.min(c % 13 + 1,10),0);
  return low <= 11 && cards.some(c => c % 13 === 0) ? low + 10 : low;
}

function visible(hand) {
  if (hand.game === 'bridge') return hand;
  const {player,dealer,wager,id} = hand;
  return {player,dealer:[dealer[0],null],wager,id,playing:true};
}

function blackjack(body, hand, points) {
  let debit = 0;
  const draw = () => hand.deck.splice(randomInt(hand.deck.length),1)[0];
  if (!hand) {
    check(body.action === 'deal');
    debit = body.amount;
    hand = {deck:Array.from({length:52},(_,i)=>i),wager:debit};
    hand.player = [draw()];
    hand.dealer = [draw()];
    hand.player.push(draw());
    hand.dealer.push(draw());
  } else {
    check(body.id === hand.id && ['hit','stand','double'].includes(body.action),
      'Hand changed. Reload and sign in to resume.');
    if (body.action === 'double') {
      check(hand.player.length === 2 && points >= hand.wager,'Cannot double this hand.');
      debit = hand.wager;
      hand.wager *= 2;
    }
    if (body.action !== 'stand') hand.player.push(draw());
  }
  const {player,dealer,wager} = hand;
  const score = total(player);
  if (score < 21 && total(dealer) !== 21 && ['deal','hit'].includes(body.action)) {
    hand.id = randomUUID();
    return {delta:-debit,hand,result:visible(hand)};
  }
  if (score <= 21 && !(score === 21 && player.length === 2)) {
    while (total(dealer) < 17) dealer.push(draw());
  }
  const house = total(dealer);
  const change = score > 21 ? -wager : house > 21 || score > house ? wager : score === house ? 0 : -wager;
  return {delta:wager+change-debit,result:{player,dealer,wager,playing:false,change}};
}

function resolve(body, points, hand) {
  const {game,amount,choice,mode} = body;
  if (hand?.game === 'bridge') {
    check(game === 'bridge','Finish your saved climb first.');
    return bridgeMove(hand,body,()=>randomInt(2),randomUUID);
  }
  if (hand) {
    check(game === 'blackjack','Finish your saved blackjack hand first.');
    return blackjack(body,hand,points);
  }
  check(Number.isSafeInteger(amount) && amount > 0 && amount <= points,'Check your bet and available points.');
  const maxReturn = new Map([['bridge',bridgeRates.at(-1)/10],['roulette',2],['slots',30],['prize',3],['racing',4],['plinko',12],['blackjack',4]]);
  check(maxReturn.has(game));
  check(points + amount * (maxReturn.get(game)-1) <= 1e9,'Lower your bet to fit the account limit.');
  const pay = (multiplier,result) => ({delta:amount*(multiplier-1),result});
  switch (game) {
    case 'bridge': return bridgeMove(null,body,()=>randomInt(2),randomUUID);
    case 'blackjack': return blackjack(body,null,points);
    case 'roulette': {
      check([0,1].includes(choice) || (mode !== 'even' && choice === 2));
      const n = randomInt(200);
      const color = mode !== 'even' ? (n < 95 ? 0 : n < 190 ? 1 : 2)
        : n < 100 ? choice : 1-choice;
      return pay(color === choice ? 2 : 0,{color,index:color === 2 ? 36 : randomInt(18)*2+color});
    }
    case 'slots': {
      const stops = Array.from({length:3},()=>randomInt(7));
      const distinct = new Set(stops).size;
      return pay(distinct === 1 ? (stops[0] === 6 ? 30 : 6) : distinct === 2 ? 2 : 0,{stops});
    }
    case 'prize': {
      const stop = randomInt(100);
      return pay(prizeAt(stop),{stop});
    }
    case 'racing': {
      check([0,1,2,3].includes(choice));
      const winner = randomInt(4);
      return pay(choice === winner ? 4 : 0,{winner});
    }
    case 'plinko': {
      const steps = Array.from({length:8},()=>randomInt(2));
      return pay([12,4.5,2,0.2,0,0.2,2,4.5,12][steps.filter(Boolean).length],{steps});
    }
  }
}

module.exports = function rounds(api,db,denied) {
  db.exec('CREATE TABLE IF NOT EXISTS hands (name TEXT PRIMARY KEY, state TEXT NOT NULL)');
  const getHand = name => JSON.parse(db.prepare('SELECT state FROM hands WHERE name=?').get(name)?.state || 'null');
  const balance = name => db.prepare('SELECT points FROM players WHERE name=?').get(name).points;
  api.post('/balance',(req,res) => {
    if (!req.player) return denied(res);
    const hand = getHand(req.player);
    res.json({points:balance(req.player),hand:hand ? visible(hand) : undefined});
  });
  api.post('/round',(req,res) => {
    const name = req.player;
    if (!name) return denied(res);
    db.exec('BEGIN IMMEDIATE');
    let response;
    try {
      const start = balance(name);
      const {delta,hand,result} = resolve(req.body,start,getHand(name));
      const points = Math.round((start + delta)*10)/10;
      db.prepare('UPDATE players SET points=? WHERE name=?').run(points,name);
      if (hand) db.prepare('INSERT OR REPLACE INTO hands VALUES(?,?)').run(name,JSON.stringify(hand));
      else if (['blackjack','bridge'].includes(req.body.game)) db.prepare('DELETE FROM hands WHERE name=?').run(name);
      response = {...result,points};
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      if (err.status) return res.status(err.status).json({error:err.message});
      throw err;
    }
    res.json(response);
  });
};
