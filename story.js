// Cloudberry Halt: people, repairs and story. Original to this game.
const WHO = {
  tansy: ['Tansy Brook', 'Stationmaster'], corrin: ['Corrin Petch', 'Retired engine driver'], ilse: ['Ilse Varden', 'Keeps the bakery'],
  dov: ['Dov Amari', 'Botanist'], mabli: ['Mabli Rook', 'Postwoman'], vane: ['Edmund Vane', 'Railway auditor'],
};
// Each line is [who, words]. A line of ['?', [answer, who, reply], [answer, who, reply]] is a choice.
const INTRO = [
  ['tansy', 'My mother bought a ticket for the last train out of Cloudberry Halt. Thirty years ago tonight. It left on time, and it never arrived anywhere.'],
  ['corrin', 'You’ve Rosalind’s eyes. I’d hoped you wouldn’t. It would have made lying to you a good deal easier.'],
  ['tansy', 'Then don’t lie to me.'],
  ['corrin', 'Open the station, Miss Brook. The toolbox is in pieces, and so is the range. Put two of a thing together and you’ll have something better. Do that for long enough, and people here may start to talk.'],
];
// name, cost, description, story, generator unlocked
const TASKS = [
  ['Clear the platform', 30, 'Thirty winters of snow, and one set of fresh footprints.', [
    ['tansy', 'These prints were here before I was. Somebody stood on this platform last night.'],
    ['corrin', 'Somebody does, every year on this date. I bring a lantern. It’s a foolish habit.'],
    ['tansy', 'You were waiting for her.'],
    ['corrin', 'I was apologising to her. It isn’t the same thing.']]],
  ['Mend the roof', 60, 'The storm got in above the ticket office, and so did somebody else.', [
    ['ilse', 'You’ve been up on that roof since dawn. Eat. Grief is bad enough without an empty stomach.'],
    ['tansy', 'The slates weren’t blown off, Ilse. They were lifted, from the outside. Someone has been searching the office.'],
    ['ilse', 'Then they’ll have heard you’re here. Bolt your door tonight. And if a man in a good suit asks after your mother, you never met me.']]],
  ['Light the lamps', 100, 'Let the valley see that somebody is home.', [
    ['vane', 'A light at Cloudberry Halt. I nearly drove off the road. Edmund Vane, from the railway. I’m here to close you down in the spring.'],
    ['tansy', 'You have a pleasant way of saying it.'],
    ['vane', 'I’ve had practice. You have your mother’s temper, I’m told.'],
    ['?', ['“Who told you that?”', 'vane', 'My father. He spoke about her exactly once. I’ve wondered ever since what frightened him so much.'],
          ['“Get off my platform.”', 'vane', 'There it is. My father said that she once threw him off this same platform. Good evening, Miss Brook.']],
    ['dov', 'Has he gone? Good. I’ve brought you a potting trough. A place looks far harder to close with flowers on it.']], 'plant'],
  ['Plant the window boxes', 150, 'Dov says that something is already buried in one of them.', [
    ['dov', 'I was turning over the old soil and my trowel struck tin. It’s a tobacco box. I haven’t opened it. I wanted to very much.'],
    ['tansy', 'It’s a wedding ring. And half of a train ticket, a single to Cloudberry Halt.'],
    ['dov', 'To here, not from here?'],
    ['tansy', 'My mother never left on that train, Dov. Somebody came in on it.']]],
  ['Mend the clock', 220, 'Stopped at a quarter past six. The spring is perfectly sound.', [
    ['tansy', 'There was a key wedged in the works. Somebody stopped this clock on purpose, to fix the time in everyone’s memory.'],
    ['mabli', 'A quarter past six. Every witness swore to it at the inquiry. My gran swore to it too, and she was in bed with a fever.'],
    ['tansy', 'You think they all lied?'],
    ['mabli', 'I think they all told the same lie. That takes a good deal of love, or a good deal of fear. Here, take the dead letters. She kept every one.']], 'post'],
  ['Reopen the postbox', 300, 'Thirty years of letters that nobody would deliver.', [
    ['mabli', 'There are eleven letters in the same hand, one each winter until they stopped. All addressed to you, and all marked “do not forward”.'],
    ['tansy', '“My darling girl, I am alive, and I cannot come home while Aldous Vane is looking for his ledger.”'],
    ['mabli', 'Vane. As in the man with the nice coat, who bought two stamps from me this morning and asked what time you lock up?']]],
  ['Hang the bunting', 400, 'A party is a fine way to get every suspect into one room.', [
    ['vane', 'You invited me. I assumed that it was a trap.'],
    ['tansy', 'It is. Your father was looking for a ledger. So are you. What’s in it?'],
    ['vane', 'The pensions of four hundred railwaymen, and where the money went. I’m not here to bury it, Tansy. I’m here because he died last month, and I would like to know what I’ve inherited.'],
    ['?', ['Dance with him.', 'vane', 'You’re leading. Of course you are. I should warn you that I’ve begun to look forward to losing arguments with you.'],
          ['Walk away.', 'vane', 'That’s fair. I’ll be by the door if you change your mind. I’ve been standing by doors all my life.']],
    ['ilse', 'I saw that. Take this urn, love. You’ll want something hot, and your wits about you.']], 'tea'],
  ['Open the tea stand', 520, 'People will tell anything to whoever is pouring.', [
    ['ilse', 'I was nineteen. Your mother ran into the bakery with flour sacks under her coat, only they weren’t flour. She had taken the ledger from Aldous Vane’s own desk.'],
    ['tansy', 'And he came after her on the night train.'],
    ['ilse', 'With two men, and a pistol. So Corrin made certain that the train arrived early. And then he made certain that it was never seen again.']]],
  ['Raise the signal', 660, 'It didn’t fall in a gale. The bolts were cut.', [
    ['corrin', 'I cut them. With no signal, no engine could follow us up the line. I put Marigold where nobody would look, and I told the inquiry that I’d been drinking.'],
    ['tansy', 'They took your pension. They took your name.'],
    ['corrin', 'They took a job. Your mother got away over the pass with a head start. I’ve never once thought it a poor bargain.'],
    ['tansy', 'You loved her.'],
    ['corrin', 'Mind the kettle, Miss Brook.']]],
  ['Relay the rails', 820, 'Thirty yards are missing, and they all lead to the hillside.', [
    ['dov', 'I’ve walked this ridge for years, and it has always bothered me. Those firs above the tunnel are thirty years old, every one. Somebody planted them.'],
    ['vane', 'The company’s map shows no tunnel here at all. My father had it redrawn. He must have guessed, and never been able to prove it.'],
    ['tansy', 'You’ve brought me the company’s own maps. They’ll dismiss you for that.'],
    ['vane', 'They did, at noon. I find that I’m sleeping much better.']]],
  ['Dig out the tunnel', 1000, 'The snowdrift has a door behind it.', [
    ['mabli', 'Painted canvas and timber, made up to look like rock. That’s my gran’s brushwork. She did all the scenery for the village plays.'],
    ['tansy', 'And behind it, one steam engine. The ledger is in the firebox, wrapped in a baker’s apron.'],
    ['vane', 'Four hundred names. My father’s signature is on every page. Take it to the magistrate, Tansy. Don’t let me be the one to carry it. I’d never be certain that I wouldn’t stop.'],
    ['?', ['“Come with me, then.”', 'vane', 'Yes. All right. I think that’s the first easy question anyone has asked me in years.'],
          ['“I’ll take it alone.”', 'vane', 'Good. That’s what she would have done. I’ll keep the lamps lit until you’re back.']]]],
  ['Bring Marigold home', 1400, 'Coal, water, polish, and one last run on the night train.', [
    ['corrin', 'The magistrate read out my name today. Then he stood up and shook my hand. I’ve nothing clever to say about it.'],
    ['ilse', 'The pensions are being paid. Half the valley is in my bakery, crying into the pastry.'],
    ['mabli', 'Tansy, there’s a passenger. One, off the first train through in thirty years. She’s holding the other half of a ticket.'],
    ['tansy', 'A quarter past six. You’re exactly on time.'],
    ['corrin', 'Hello, Rosalind.']]],
];
const CHAPTERS = [
  ['Lights on the line', 'The lamps are lit and the whole valley has noticed. So has a man in a very good coat.'],
  ['Dead letters', 'Eleven letters, one ledger and a village full of people who all told the same lie. They have started to look you in the eye.'],
  ['The quarter past six', 'Rosalind Brook is home, the pensions are paid and the night train runs again.'],
];
// Experience needed, then the gift: coins, or an item as [chain, level].
const STOPS = [[15, 20], [35, ['bake', 4]], [60, 60], [90, ['tool', 5]], [130, 80], [175, ['plant', 5]], [225, 120], [285, ['post', 5]], [350, 200], [420, ['tea', 6]], [500, 300], [600, 600]];
const RUMOURS = [
  'Corrin buys two tickets to the winter dance every year. Nobody has ever seen who the second one is for.',
  'That auditor asked Ilse for tea and got it cold. She has never served a cold cup in her life.',
  'Dov says he only comes for the primroses. He has shaved twice this week.',
  'Somebody has been paying to keep flowers on an empty grave.',
  'Mabli steams letters open. She says the glue is just weak.',
  'Old Aldous Vane had three wives and left his money to a horse.',
  'Ilse was engaged once. He went to buy the ring and sent a postcard.',
  'The magistrate has not spoken to Corrin in thirty years, and they live next door.',
  'Edmund Vane has kept his room at the inn for another month. For work, he says.',
  'There was a second passenger on that train. My aunt saw the hat.',
  'The new stationmaster talks to her mother’s photograph. It is winning the argument.',
  'Someone left a dance card in the ticket office with only one name on it.',
];
// What each item is, shown when it is tapped.
const ABOUT = {
  tool: ['Holds most of the railway together.', 'Turns, if somebody asks it nicely.', 'Fits every nut but the one you need.', 'Cures squeaks and stains cuffs.', 'Burns all night on a cupful of oil.', 'Rung for arrivals, and for scandals.', 'They can hear it across two valleys.'],
  bake: ['Plain, honest and gone by noon.', 'Best torn, never sliced.', 'Goes with beer and bad news.', 'Berries from the sunny side of the pass.', 'Ilse’s apology, in pastry.', 'Ordered for weddings and grudges.', 'Everything in the window, on one stand.'],
  plant: ['Dov knows each of them by name.', 'Give it light, and leave it alone.', 'They push up through the snow.', 'Good company for a bare windowsill.', 'Says what the sender couldn’t.', 'Enough to forgive nearly anything.', 'It fruits once a year, and everyone comes.'],
  post: ['Still good, after thirty years.', 'Wish you were here. Really.', 'Sealed by someone in a hurry.', 'Tied with ribbon, so love or debts.', 'It rattles. Don’t ask.', 'Packed for a longer trip than planned.', 'Heavy, locked, and not on any list.'],
  tea: ['Picked high up, dried slowly.', 'Keeps out damp and children.', 'Opens most conversations.', 'From the hives above the tunnel.', 'Holds six cups or one long secret.', 'For guests you wish to impress.', 'Has heard every confession in town.'],
};
