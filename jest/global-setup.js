// Tests run in New York time, as on a phone outside India: code that uses the phone's own date where it should
// use the Indian date (the server's, Asia/Kolkata) then fails. New York also has summer time, which catches
// date sums that assume every day is 24 hours long.
module.exports = () => {
  process.env.TZ = 'America/New_York';
};
