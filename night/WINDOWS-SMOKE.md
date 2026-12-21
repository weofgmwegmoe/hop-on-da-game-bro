# Game Night on Windows

Open **night\Start-Local.cmd** in File Explorer from a fully extracted local checkout. Use Node.js 24 LTS with npm. The first run downloads locked dependencies. No Cloudflare sign-in, Steam key or Gemini key is needed. This launcher runs only on your PC.

## Quick review

With Start-Local.cmd running, open a second terminal in the extracted night folder and run `npm run smoke`. This checks the local page, catalog bytes, health and keyless status. It does not test private credentials. Run `npm test` there for the local automated tests.

1. Search Games for Action + Horror + Comedy. Try Next, Previous and Shuffle. Comedy uses Funny.
2. Open **Ask** in a fresh browser profile. Try **horror**, go to the next page, then **Edit question** and try **scary co-op for 4 under $15**. Look for **Local search** and per-copy US snapshot prices. No library, account, host connection or AI service is required.
3. Ask “What do we all own?” and check that you can add games or browse. To try the example group, choose **Try sample crew** explicitly. Ask “four-player horror under $15 that we can play tonight” and check the estimated group cost. Choose **Use full catalog** to return.

## My library

1. Open **My library** with the keyless launcher. Enter a nickname. **Pick Manually** should come first and **Steam Profile** should explain why it is unavailable.
2. Search for Portal 2, add it and check **Review selected games only**. Switch to **Installed Games**. Choose one or more `appmanifest_*.acf` files from a Steam library’s `steamapps` folder if available. Your earlier pick should remain.
3. Leave the list partial. Save, reload and check your selections in **My library**. Saving replaces the sample crew. Use a fresh browser profile to avoid changing an existing local crew.

## Check copies with two browser profiles

1. In a fresh profile start a room. Enter a nickname, add Deep Rock Galactic (548430), check **Review selected games only** and choose **Own independent copy** for this synthetic test.
2. Open its invite in a separate browser profile on the same PC. Use another nickname, select the same game and choose **Families / shared access**. Join. Close the host invite panel and allow a refresh.
3. Open the game on each side. Expect unknown copies and an unavailable total. Vote, then edit the guest’s room entry and change the test selection to **Own independent copy**. Both views should retain the vote and show **Ready by declaration** with $0 extra. The title stays outside **Ready now** and the random ready pool. Close the test room.

Older lists keep their picks. Review the source and copy declaration for each relevant title. Only reconfirm a complete list if absent paid games really are missing. Sources are self-reported in rooms and files. No account visibility is inferred from a fetch.

## Room result and Discord preview

1. In two different browser profiles on the same PC, create and join a temporary room. For this synthetic check both players select Deep Rock Galactic (548430) and Stardew Valley (413150). Clear the search field, check **Review selected games only** and declare an independent copy for Deep Rock Galactic only.
2. Vote for different games. **View result** should show a tie at three points with no final copy button. Ranked votes use 3, 2 and 1 points. Every player must rank at least one title and vetoed titles cannot win.
3. Switch both votes to Deep Rock Galactic. Expect two players, six points, the declaration label and the Steam page for 548430. Use **Copy for Discord** and paste into Notepad. Compare with the preview. If clipboard access fails, press **Ctrl+C** with the preview selected. No Discord message is sent.
4. Change one vote. Copy checks the room again and a tie blocks copying. Switch both to Stardew Valley. Expect a vote winner with an unavailable total, without a ready claim. Close the temporary room. The result reflects current votes and does not lock the room.

## Ready Now and pricing checks on Windows

Use two fresh profiles on one PC and a temporary room. Use only **Start-Local.cmd**. Use synthetic declarations for this test.

1. Add Left 4 Dead 2 (550) and Half-Life 2 (220) on both sides. Declare independent copies. Vote together for each title. The result can show $0 additional cost while the estimated or unknown player limit still prevents a ready claim. Neither title should appear in **Ready now** or the random ready pool.
2. Add Stardew Valley (413150) for one player. Leave the other list partial. The result should show an unavailable total. For the synthetic test only, confirm the second list as complete with Stardew Valley absent. Expect an estimated $14.99 from the 2026-12-02 US snapshot and an unavailable current total.
3. Compare the Discord preview with text pasted into Notepad. Confirm the date and uncertainty survive copying. Check **Ctrl+C** when clipboard access is blocked. Close the temporary room.

The build contains no live price feed. A future current total requires a verified package mapping, matching title and edition, a US Steam offer in USD and a valid observation less than one hour old. Any earlier offer expiration wins. At the cutoff the offer is already invalid.

## Smoke test

1. Use a clean copy in a local path containing spaces. Double-click the launcher once. Expect the install message on first use, followed by startup. The launcher checks the homepage, catalog and keyless API for up to 60 seconds after installation. Keep the console open.
2. Confirm the default browser opens [Game Night](http://localhost:8787/) automatically. If browser launch is blocked, use that address manually and record that automatic launch failed. Check the solo catalog. Crew opens the group board. Under **Connections**, confirm Steam shows Off and Gemini shows Off for this browser.
3. Open the launcher again while the first server is running. Expect a port 8787 error without another app window. Dismiss only the second console. If port 9230 is occupied instead, close the conflicting development tool before retrying.
4. In the first browser choose **Crew → Start room**. Enter Host, search for AppID 548430, add Deep Rock Galactic, leave the 12-hour invite selected and click **Start crew**. Copy the invite privately. Close the invite dialog so the host can receive updates.
5. Open the invite in a new InPrivate or Incognito window on the same PC. Enter Guest, add the same game and click **Share & join**. Confirm two players. Open Deep Rock Galactic and choose **Vote for this**. Bring the host tab to the foreground with dialogs closed. Within two 15-second polling intervals, expect two players and one vote without refreshing.
6. Close the room as host. Close the private window and clear the invitation from the clipboard. Press Ctrl+C in the launcher console and confirm termination if Windows asks. Reopen the launcher. Expect startup without another installation or a port conflict. Stop it again.

If prerequisites are missing, install Node.js 24 LTS with npm and reopen the launcher. If installation fails, check connectivity and write access to the extracted folder. For a timeout, check the full checkout and both ports. Report the failed step and short launcher message only. Keep invitations, recovery codes and credentials private.

## Optional private connections on Windows

**Start-Local.cmd** always ignores saved keys. It supports manual picks, manifest imports and local Ask. Use a trusted personal PC and a trusted build. Other programs running as you can access Windows user-protected data, and other local users may reach localhost. Never tunnel or forward the port.

### Gemini without Steam

1. Run **Start-Local.cmd** once with Node 24 and npm to install the locked tools. In the browser profile you want to approve, open **Connections → Gemini setup on Windows → Copy browser ID**. Keep that identifier separate from any recovery code. Stop the server with **Ctrl+C**.
2. Open **Start-Private.cmd**. Choose **N** for Steam. Press **Enter** for Gemini. Supply the browser ID at the Approved tester ID prompt, then your Gemini API key, only at their masked prompts. Never enter a key into a menu, command, browser, project file or chat. Cancel if input is visible. Avoid clipboard history and sync.
3. At **Remember or replace**, press **Enter** for one session or explicitly choose **Y** to save this key and approved tester together for your Windows account. Use only an eligible developer account with an unbilled free-tier project. Skip Gemini if payment or an upgrade is required.
4. At **Share Gemini**, choose **Y** only for the same-PC room pilot below. Press **Enter** for host-only mode. Sharing starts off on every launch. After **Private local server ready**, open [localhost:8787](http://localhost:8787/) manually in that same browser profile. Check **Connections**. Outside a shared room only the approved host should see Gemini enabled. In Ask, the Gemini checkbox starts off after each page load. Opt in only for nonpersonal questions. Configuration status does not test authentication.
5. Stop with **Ctrl+C**. Next private launch choose **N** for Steam and **S** for Gemini to reuse a saved entry. If your browser identity changes, repeat setup with the new tester ID.

### Shared Ask on this PC

1. The host sets up Gemini once as above, or loads it with **S**, and selects **Y** at **Share Gemini**. Steam can remain off. The approved host browser must create the room while sharing is enabled. Existing rooms created without sharing stay local. Previously shared rooms can regain access when the same host enables sharing again.
2. Select **Start room**, add a nickname and games, and create a temporary invite. Open the invite in two other browser profiles on this PC. Join with distinct nicknames and games. Each current member can use **Ask → Use Gemini** without an account, provider key or tester ID. Keep invites private. Anyone who joins can see shared lists and use this allowance. Localhost cannot reach another PC.
3. Consent starts off. Ask can send sanitized game-search wording to Google. The free tier may use prompts for improvement. Avoid personal information. For a synthetic walkthrough, run the provided shared Ask browser test against a disposable copy. For a Windows UI check without contacting Google, leave the box unchecked and ask “What do we all own?”.
4. Leaving or closing ends room access. Stop private mode and relaunch without sharing to disable guests. The local app limits Ask to two requests per minute per IP, five provider attempts per session per UTC day and twenty across this local server per UTC day. Profiles can reset, so these are session limits. Valid cached filters can avoid a provider request. A provider rate limit pauses new requests for five minutes. Local search continues. These are application limits within this installation, independent of provider terms and billing.

### Steam, replacement and removal

- To enable Steam Profile, press **Enter** at the Steam menu, then supply your Steam Web API key at the masked prompt. Choose **Y** only if you want to save it. Choose **N** for Gemini to run Steam alone. Both providers can also be selected together.
- **S** loads only the chosen provider. **N** skips it without deleting anything. **Enter** accepts new session input. Saving with **Y** replaces that provider’s entry. A session-only choice leaves any earlier saved entry intact.
- To forget, stop the server, open **Start-Private.cmd**, choose **F** for the provider and confirm with **Y**. Skip the other provider or forget it too. This removes the local saved entry. It does not revoke a key with its issuer. Removing the extracted app or clearing browser data does not forget entries.
- Windows PowerShell uses DPAPI CurrentUser in the local application data folder under `%LOCALAPPDATA%\HopOnDaGameBro\Private`. A missing or unreadable saved entry leads to masked session-only input. A failed save keeps this run session-only and an earlier entry may remain. If Windows policy blocks the launcher, keep using **Start-Local.cmd** and respect local policy. Never save keys in app files.

### Windows verification still required

Use synthetic inputs in a separate Windows test account. Check a session-only run, a saved run, reuse from another extraction, replacement and forgetting. Confirm a different Windows account cannot reuse the entry. Check only configuration and the unchecked consent box. Do not submit provider requests with synthetic credentials. Close private mode and verify both providers are off with **Start-Local.cmd**.
