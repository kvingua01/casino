// Each of the 100 equally likely stops covers 3.6 degrees of the wheel.
const prizeSectors = [
  {multiplier:0.2, weight:35, color:'#28599a'},
  {multiplier:2, weight:10, color:'#aa3669'},
  {multiplier:0.5, weight:30, color:'#176d68'},
  {multiplier:3, weight:7, color:'#993b16'},
  {multiplier:1.5, weight:18, color:'#6942a0'}
];
function prizeAt(stop) {
  for (const sector of prizeSectors) {
    if (stop < sector.weight) return sector.multiplier;
    stop -= sector.weight;
  }
}
if (typeof module !== 'undefined') module.exports = prizeAt;
