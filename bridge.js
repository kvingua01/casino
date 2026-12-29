// Multipliers in tenths, including the original stake.
const bridgeRates = [10,18,36,72,144,288];
function bridgeMove(hand, body, drawSide, nextId) {
  const {action,choice} = body;
  const invalid = () => { throw Object.assign(new Error('Invalid or expired bridge move.'), {status:409}); };
  let delta = 0;
  if (!hand) {
    if (action !== 'start') invalid();
    hand = {game:'bridge',wager:body.amount,path:[],offer:body.amount};
    delta = -body.amount;
  } else {
    if (body.id !== hand.id) invalid();
    if (action === 'collect') {
      return {delta:hand.offer,result:{...hand,id:null,paid:hand.offer}};
    }
    if (action !== 'step' || ![0,1].includes(choice)) invalid();
    if (choice !== drawSide()) {
      return {delta:0,result:{...hand,id:null,broken:choice,paid:0}};
    }
    const path = [...hand.path,choice];
    const offer = hand.wager * bridgeRates[path.length] / 10;
    hand = {...hand,path,offer};
    if (path.length === bridgeRates.length-1) {
      return {delta:offer,result:{...hand,id:null,paid:offer}};
    }
  }
  hand.id = nextId();
  return {delta,hand,result:hand};
}
if (typeof module !== 'undefined') module.exports = {bridgeMove,bridgeRates};
