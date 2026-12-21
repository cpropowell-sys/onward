const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=p=>fs.readFileSync(p,'utf8');
for(const file of ['wwwroot/js/onward-floor.js','wwwroot/js/onward-texts.js']){
  new vm.Script(read(file));
  assert(!read(file).includes('innerHTML'),file+': shop data and messages must be written as text');
}
const controller=read('Controllers/OnwardFloorController.cs');
for(const action of ['SetWaiting','Claim','AddNote','AddPhotos','ToggleReminder'])
  assert.match(controller,new RegExp('IActionResult '+action+'\\([^)]*\\) => Change'),action+' must go through the permission check');
assert.match(read('Controllers/Vehicle/PlanController.cs'),/This job is already finished/);
assert.match(read('Views/Home/Index.cshtml'),/href="\/OnwardFloor"/);

// Texting: every staff action needs a real sign-in, every change needs the anti-forgery token,
// and every webhook checks Twilio's signature.
const texts=read('Controllers/OnwardTextController.cs');
for(const action of ['Inbox','ForVehicle','Thread','SaveContact','RemoveContact','OptOut','Send','MarkRead'])
  assert.match(texts,new RegExp('IActionResult>? '+action+'\\([^)]*\\)\\s*\\{\\s*if \\(!SignedIn\\)'),action+' must require sign-in');
assert.equal((texts.match(/\[HttpPost\]\s*\[ValidateAntiForgeryToken\]/g)||[]).length,(texts.match(/\[HttpPost\]/g)||[]).length);
assert.match(texts,/User\.IsInRole\("CookieAuth"\)/);
const hooks=read('Controllers/OnwardTextHookController.cs');
assert.equal((hooks.match(/await Verified\(\)/g)||[]).length,(hooks.match(/\[HttpPost\]/g)||[]).length);
const service=read('Logic/OnwardTexting.cs');
assert(service.indexOf('store.TryAdd(Messages, id, message)')<service.indexOf('await Request(settings, message)'),'record the text before asking the provider');
assert.match(read('Logic/VehicleLogic.cs'),/_onwardStore\.Delete\("contact"/);
console.log('Shop floor and texting checks passed');
