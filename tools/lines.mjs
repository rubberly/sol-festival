// The commentary script. {me} = the player, {n} = another driver, {p} = a place ("second place").
// Lines are recorded in pieces around those slots, so names can be dropped in. node tools/lines.mjs writes docs/vo/lines.json
import fs from 'node:fs';
const ray = t => ['ray', t], dani = t => ['dani', t];
export const LINES = {
  hello_sol: [ray('Welcome to Sol Valley, everybody! Two laps, one winner, and a crowd that has been here since sunrise.'), ray("Good evening from Sol Valley! I'm Ray, she's Dani, and we are about to go racing.")],
  hello_frost: [ray('Welcome to Frost Peak! It is cold, it is icy, and these cars do not care.'), ray("Good morning from Frost Peak! I'm Ray, she's Dani, and there is snow on the racing line.")],
  hello_canyon: [ray('Welcome to Red Canyon! Two laps between the rocks, and nowhere to hide.'), ray("Hello from Red Canyon! I'm Ray, she's Dani, and it is hot down there today.")],
  fav: [dani("Here come the drivers. Watch Marisol today. She looks like she's already won it."), dani("Look at Diego, so relaxed. That's what makes him dangerous."), dani("Kenji hasn't said a word all morning. I think he's got something planned."), dani('I love this walk. Everybody looks calm. Nobody is calm.')],
  meet: [ray('And here comes {me}. Helmet on. Time to go to work.'), ray('All eyes on {me}. This is a big one.'), ray("Into the car goes {me}. You can feel the nerves from up here.")],
  last: [dani('Belts tight, visors down. I love this part.'), dani('This is it. No more talking. Well, for them.'), dani('Listen to those engines! Here we go.')],
  go: [ray('Lights out, and away we go!'), ray('Green, green, green! They are racing!'), ray('And they are off! Listen to that noise!')],
  crash: [ray('Oh! Big hit for {me}!'), ray("That's a heavy one! Hard contact for {me}!"), ray('Oh no! Straight into it!')],
  crash2: [dani('Too much speed, not enough road.'), dani('You can get away with that once. Maybe.'), dani('Shake it off. Get back on the throttle.')],
  flip: [ray("It's upside down! I do not believe it!"), ray('Over she goes! On the roof!')],
  air: [ray('Look at that air! All four wheels off the ground!'), ray('Is this a race car or an airplane?')],
  drift: [dani('Oh, that is gorgeous. Dancing with this car!'), dani('Sideways, and still in control. The crowd loves that.')],
  off: [dani("And that's off the track. A little tour of the countryside."), dani("Off the road, and losing time. Get it back, get it back.")],
  wide: [dani("{n} has run wide! That's a gift for everyone behind."), dani('Small mistake there from {n}.')],
  p1: [ray('{me} takes the lead!'), ray("We have a new leader! It's {me}!"), ray('Into first place! Brilliant driving from {me}!')],
  up: [ray('{me} goes through! Down goes {n}!'), ray("What a move! That's a place gained from {n}!"), ray('Past {n}! And there was no answer to that one!'), ray('Up into {p}! Keep it coming!')],
  down: [ray('{n} goes by! That one is going to sting.'), ray('Down to {p}. There is work to do.')],
  lead: [ray('{n} takes over at the front!'), ray('New leader! {n} is out in front!')],
  close: [ray("Right on the back of {n}! This is close!"), ray('Here comes {me}! The gap is nothing now!')],
  fast: [dani('Absolutely flat out. Over three hundred!'), dani('Look at that speed. Seriously quick.')],
  final1: [ray('Final lap! And {me} leads!')], final: [ray('Final lap! {n} leads the way!')],
  final1b: [dani('Just stay clean now. Nothing silly.')], finalb: [dani("It's now or never."), dani('One lap to find something special.')],
  win: [ray('{me} wins it! What a drive!'), ray('There it is! Checkered flag! Victory for {me}!')],
  win2: [dani('Calm, quick and ruthless. That is how you win a race.'), dani("I've run out of nice things to say. Just brilliant."), dani('Somebody get that driver a trophy.')],
  fin: [ray('Across the line in {p}!'), ray('{me} brings it home in {p}.')],
  fin2: [dani('So close. One more lap, and that could have been different.')], fin3: [dani("There's real speed there. It just needs a cleaner run."), dani("Not the result they wanted, but they'll be back.")],
  rwin: [ray('{n} takes the win!'), ray("And it's {n} who gets the checkered flag!")],
  chat_Marisol: [dani("Marisol brakes later than anyone out here. It's brave, and it usually works."), dani('You do not pass Marisol easily. She will cover that inside line all day.')],
  chat_Diego: [dani('Diego is so tidy on the wheel. No drama, just lap time.'), dani("Watch Diego. He waits for one mistake, and then he's gone.")],
  chat_Kenji: [dani('Kenji is always gentle on the first lap. The second lap is a different story.'), dani('Kenji brakes early, but look how clean those exits are.')],
  chat_sol: [dani('Desert to jungle in one lap, with a smoking volcano over your shoulder. What a place.'), dani("That sunset is right in their eyes on the way back. Not easy.")],
  chat_frost: [dani("It's slippery everywhere off the racing line. One wide moment and you're a passenger."), dani('Frozen lakes, falling snow, cold tires. This is a day for soft hands.')],
  chat_canyon: [dani('The canyon walls make you feel twice as fast. And they were already fast.'), dani('Red dust everywhere. If you go wide here, everybody sees it.')],
  chat_ahead: [dani('{me} is checking out. This is turning into a masterclass.'), dani("Clean air, open road. That's the best view in racing.")],
  chat_led: [dani("{me} leads, but it's not safe. Not even close to safe.")],
  chat_behind: [dani("The leader is getting away. Somebody has to push."), dani('Everything is still possible here. Keep them honest.'), dani('{n} is setting the pace right now.')],
};
export const PLACES = ['', 'first place', 'second place', 'third place', 'fourth place', 'fifth place', 'sixth place', 'seventh place', 'eighth place', 'ninth place', 'tenth place', 'eleventh place'];
// first names both commentators have recorded; anyone else is "number seven" (you) or "the challenger" (friends)
export const NAMES = `Marisol Diego Kenji Lucas Sam Alex Max Leo Ben Jack Liam Noah Oliver Ethan Mason Logan James William Henry Daniel Michael Matthew Jacob Luke Owen Ryan Nathan Isaac Caleb Dylan Tyler Connor Evan Aiden Jayden Carter Hunter Austin Jordan Cameron Adam David Joseph John Joe Josh Joshua Andrew Anthony Chris Nick Tom Thomas Charlie George Harry Oscar Eli Gabriel Julian Mateo Carlos Jose Juan Luis Miguel Antonio Marco Mario Kevin Brian Eric Jason Justin Brandon Kyle Sean Aaron Peter Paul Mark Steve Rob Robert Bill Bob Mike Matt Dan Will Theo Finn Jake Zach Omar Ali Mohammed Arjun Wei Kai Emma Olivia Ava Sophia Isabella Mia Charlotte Amelia Emily Ella Grace Chloe Lily Zoe Hannah Sarah Anna Maya Lucy Ruby Kate Katie Jessica Ashley Rachel Megan Nicole Lauren Julia Maria Elena Sofia Jane Mary Laura Lisa Amy Dad Mom Bear`.split(/\s+/);
if (process.argv[1]?.endsWith('lines.mjs')) { fs.writeFileSync(new URL('../docs/vo/lines.json', import.meta.url), JSON.stringify({ lines: LINES, places: PLACES })); console.log(Object.values(LINES).flat().length, 'lines', NAMES.length, 'names'); }
