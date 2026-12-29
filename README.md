# Casino

Run with Node.js 22.13 or newer. Install with `npm ci` and start with `npm start`. The server listens on port 8080 unless PORT is set. Railway can use `/health` for readiness.

| Game | Route |
| --- | --- |
| Roulette | `/` |
| Blackjack | `/?game=blackjack` |
| Slots | `/?game=slots` |
| Plinko | `/?game=plinko` |
| Prize Wheel | `/?game=prize` |
| Tower Climb | `/?game=bridge` |
| Horse Racing | `/?game=racing` |

Prize Wheel returns include the stake. The odds are 35% for 0.2×, 32% for 0.5×, 18% for 1.5×, 10% for 2× and 5% for 3×. The expected return is 85%. Horse Racing runs one lap with four equally likely winners.

The alternative path `/color-bet` accepts the same parameters. Default roulette and `/?mode=zero` give 47.5% red, 47.5% black and 5% green. Use `/?mode=even` for equal red and black chances without green.

Use the game buttons to switch games without resetting your play credits. Guests start with 100 credits. Test with `npm test` using system Chromium, CHROMIUM_EXECUTABLE, or a browser installed via `npx playwright install chromium`. Tests use a separate server with an in-memory database.

## Casino accounts

Use Node 22.13 or newer, a single Railway replica, and a persistent volume mounted at `/data`. Railway supplies `RAILWAY_VOLUME_MOUNT_PATH`. Set a strong, private `ADMIN_PASSWORD` in service variables and redeploy. For local use, set `POINTS_DB` to a writable SQLite file outside the checkout. Without storage and the admin secret, account requests are disabled. Use HTTPS in production. Back up the volume before changing storage.

Create a nickname and unique password under Account. New accounts start at zero. Select Plinko, then click the P in the page heading to open admin sign-in. Select a player and add whole points. Close the panel to end admin access. Admin sessions expire after five minutes and player sessions after one hour. Reopen Account to refresh the balance.

Signed-in players bet whole account points directly. The server settles each round against the saved balance, including fractional Plinko returns. Blackjack reserves the stake at deal time. Refreshing the same tab restores your active player session and unfinished hand. Sign out on shared devices. Server restarts and session expiry require signing in again. Guest play stays separate. Points have no cash value.

## Gift Store

Sign in and open Gift Store to buy one Dolphin Dollar for 100 saved account points. Signed-in winnings count toward gifts. Guest credits cannot be redeemed. Confirming a purchase deducts the points and records a pending order together in SQLite. Players can refresh My purchases to see their own receipts.

For fulfillment, open Plinko and click the P in its heading. Sign in as admin and look under Gift purchases. Pending orders appear first. Check the username and order number, give the player their gift, then select Mark delivered. Refresh gifts to check for new purchases. Delivery is manual. The store uses the existing points database and adds the gifts table on startup.

## Tower Climb

Choose a stake and start the climb. Before stepping, cancel to recover the stake. One panel per row holds, with an independent 50% chance of success. Collect after a safe step or continue to the next row. Total returns including the stake are 1.8×, 3.6×, 7.2×, 14.4× and 28.8×. The summit automatically pays. A fall forfeits the stake and any uncollected return. Signed-in climbs resume on refresh. Guests use temporary credits.
