// Only a status response is needed here. Never accept provider credentials in the page.
export function capabilities(status){
 if(typeof status?.steam!=='boolean'||typeof status.gemini!=='boolean')return null
 return {steam:status.steam,gemini:status.gemini}
}
export function connections(status,{room=false,disk=false}={}){
 const flags=disk?null:capabilities(status)
 const id=!room&&flags&&typeof status.tester==='string'&&/^[a-f0-9]{64}$/.test(status.tester)?status.tester:''
 const label=(service,scope)=>disk?'Off · offline edition':!flags?'Status unavailable':
  flags[service]?'Configured · unverified':'Off'+scope
 const approval=id?
  '<p>Copy this browser ID. It tells the launcher which browser may use Gemini. Keep it separate from your account recovery code.</p>'+
  '<label>Browser ID<input id="secret" aria-label="Browser ID" readonly value="'+id+'"></label>'+
  '<button class="soft" data-act="copy">Copy browser ID</button>':
  '<p>Open Connections outside a room in the browser profile you want to approve, using Start-Local.cmd. Expand Gemini setup to copy its browser ID.</p>'
 const remember='<b>Remember or replace</b> defaults to one session. Choose <b>Y</b> only to save for this Windows account.'
 const reopen='After <b>Private local server ready</b>, open <b>http://localhost:8787/</b> in the same browser profile.'
 return '<div class="connections">'+
  '<p><strong>No keys required.</strong> Browse games, use local Ask, blend genres and build a manual library with Start-Local.cmd.</p>'+
  '<p class="sm">Both connections are optional. This page checks local settings only. It never tests a key or contacts a provider.</p>'+
  '<section><h3>Gemini · Optional AI</h3><span class="state">'+label('gemini',room?' for this room':' for this browser')+'</span>'+
  '<p>In Ask, enable “Use Gemini” to send eligible question wording to Google for live AI interpretation. Your libraries stay here. Skip personal details. Limits apply.</p>'+
  '<p class="sm">Leave it unchecked for local search. If Gemini is unavailable, Ask falls back locally.</p>'+
  (room?'<p class="sm">Members of an eligible shared room can opt in without their own key. The host controls sharing on this PC.</p>':'')+
  (room?'<details><summary>Host setup on Windows</summary><p>On the host PC, open Connections outside the room for private launcher instructions. Sharing is optional each time you start the server.</p></details>':
  '<details><summary>Gemini setup on Windows</summary>'+
  '<a target="_blank" rel="noreferrer" href="https://aistudio.google.com/apikey">Google AI Studio · API keys ↗</a>'+
  '<p>Use an eligible unbilled project. Skip setup if payment is required. Start with <b>night&#92;Start-Local.cmd</b> and Node 24 on this PC.</p>'+approval+
  '<ol><li>Stop the server with <b>Ctrl+C</b>. Open <b>night&#92;Start-Private.cmd</b>. For Gemini alone, choose <b>N</b> at Steam.</li>'+
  '<li>Press <b>Enter</b> at Gemini. At the masked prompts, enter the browser ID at “Approved tester ID”, then the Gemini API key.</li>'+
  '<li>'+remember+'</li>'+
  '<li>At <b>Share Gemini</b>, press Enter for this browser only. Choose Y only to share your quota with members of eligible rooms created by this browser on this PC. Sharing starts off each launch.</li>'+
  '<li>'+reopen+' Open Ask and check “Use Gemini” to opt in.</li></ol></details>')+'</section>'+
  '<section><h3>Steam Web API · Optional import</h3><span class="state">'+label('steam','')+'</span>'+
  '<p>Fetch the visible games on your own Steam profile. Hidden or unavailable games stay unknown.</p>'+
  '<p class="sm">Without a key, use My library → Pick Manually or Installed Games. Installation alone does not prove ownership.</p>'+
  '<details><summary>Steam setup on Windows</summary>'+
  '<a target="_blank" rel="noreferrer" href="https://steamcommunity.com/dev/apikey">Steam · Web API key ↗</a>'+
  '<ol><li>Run <b>night&#92;Start-Local.cmd</b> once with Node 24 to install the tools. Stop it with <b>Ctrl+C</b>, then open <b>night&#92;Start-Private.cmd</b>.</li>'+
  '<li>Press <b>Enter</b> at Steam. Enter the Steam Web API key at the masked prompt. '+remember+'</li>'+
  '<li>Choose <b>N</b> at Gemini for Steam alone, or follow Gemini setup above if you already copied your browser ID.</li>'+
  '<li>'+reopen+' Choose My library → Steam Profile. Enter your profile URL or SteamID, confirm it’s yours, then select Fetch my games. Review before saving.</li></ol></details></section>'+
  '<p class="sm">Only enter keys at masked API key prompts in the private Windows launcher. Keep them out of this page, chat and files.</p>'+
  '<details><summary>Saved keys and removal</summary><p>Start-Local.cmd ignores saved keys. Windows protects optional saves with DPAPI for this account. The saved entry stays on this PC outside the app folder. If storage fails, a session-only key can still work. An older save may remain.</p>'+
  '<p>Stop the server and reopen Start-Private.cmd. At each provider choose S to load, N to skip, Enter then Y after new input to replace, or F then Y to forget. Forgetting removes the local save only. Revoke keys with their providers.</p></details>'+
  '<div class="actions"><button class="primary" data-act="browse">Browse games</button><button class="soft" data-act="profile">My library</button></div></div>'
}
