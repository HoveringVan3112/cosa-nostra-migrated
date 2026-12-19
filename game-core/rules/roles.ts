import { RoleDefinition, RoleId } from './types';

export const ROLE_REGISTRY: Record<RoleId, RoleDefinition> = {
  VIGILANTE: {
    id: 'VIGILANTE', name: 'Vigilante', faction: 'TOWN', subFaction: 'KILLING', unique: false, difficult: false,
    description: 'A well-meaning citizen that decided to take the law into their own hands. They have a gun, but only three bullets remaining. From the second night onwards, the vigilante can attack players at night. But if a town member dies due to a vigilante\'s bullet, they will turn the gun on themselves the following night out of grief. Provided they have any bullets left...',
    tips: 'In the beginning of the game, lay low. You have the power to eliminate enemies of the town all by yourself, so you will be a prime target for mafia. A witch can even force you to shoot an innocent person, which would be very bad. So, try to figure out who you can trust, and more importantly, who is acting strange. If you shoot someone, and they survive, there\'s a high chance they had attack immunity (but there are other explanations), and a lot of evil roles happen to have attack immunity... always worth bringing up during the day.',
    targetScreen: 'Choose 1 living player you want to attack tonight. When the night timer runs out, the vigilante attacks the last selected player.',
    immunitiesText: 'None',
    abilities: [{
      id: 'shoot', name: 'Shoot', targetType: 'PLAYER', charges: 3, nightAbility: true,
      description: 'Choose another living player, attack them. This ability can be used up to three times per game.',
    }],
  },
  VETERAN: {
    id: 'VETERAN', name: 'Veteran', faction: 'TOWN', subFaction: 'KILLING', unique: true, difficult: true,
    description: 'An ex-soldier, paranoid as hell ever since the mafia arrived. Can go on "high alert" three times per game, which grants attack and roleblock immunity, and also forces the veteran to attack anyone that visits them that night.',
    tips: 'Veteran is a difficult role to play, because you can do a lot of damage, but most of it will be collateral. If you\'re bold, you can try to bait mafia into visiting you by pretending to be an important role. But be careful, try not to lure innocents as well. A well placed "whisper" can avert a lot of damage if used correctly.',
    targetScreen: 'Go on High Alert tonight? Yes / No. The counter is reduced by 1 when you choose Yes.',
    immunitiesText: 'Attack and Roleblock immunity on the night the Veteran uses high alert.',
    abilities: [{
      id: 'alert', name: 'Go on Alert', targetType: 'YES_NO', charges: 3, nightAbility: true,
      description: 'Go on high alert tonight. You gain attack and roleblock immunity and attack everyone who visits you.',
    }],
  },
  DOCTOR: {
    id: 'DOCTOR', name: 'Doctor', faction: 'TOWN', subFaction: 'PROTECTIVE', unique: false, difficult: false,
    description: 'The town doctor, specialized in patching bullet holes. Can grant anyone they visit attack immunity, and even cures any poison they have as a bonus. Can\'t protect themselves.',
    tips: 'As a doctor, you are very useful to town. You can delay the mafia as much as possible by trying to predict who will be targeted. But try to fly under the radar, as you are a prime target for mafia.',
    targetScreen: 'Who do you want to heal tonight? Choose another living player. The selected player gets attack immunity this night.',
    immunitiesText: 'None',
    abilities: [{
      id: 'heal', name: 'Heal', targetType: 'PLAYER', nightAbility: true,
      description: 'Choose another living player. They gain attack immunity tonight and any poison is cured.',
    }],
  },
  BODYGUARD: {
    id: 'BODYGUARD', name: 'Bodyguard', faction: 'TOWN', subFaction: 'PROTECTIVE', unique: false, difficult: true,
    description: 'Very specific protection for hire, the bodyguard can shield one person from exactly one other person. If they can predict an attack successfully, they will even neutralize the attacker.',
    tips: 'It may look like you are a worse doctor, and while that may be true, if you can do a good prediction, you can swing the game massively in towns favor. Don\'t forget, you can also protect yourself.',
    targetScreen: 'Which 2 people should you protect from each other? Choose exactly two living players. You may include yourself.',
    immunitiesText: 'Attack immunity when protecting self.',
    abilities: [{
      id: 'protect', name: 'Protect', targetType: 'TWO_PLAYERS', nightAbility: true,
      description: 'Choose exactly two living players. If one attacks the other tonight, you attack the attacker and the other target gains attack immunity.',
    }],
  },
  JAILOR: {
    id: 'JAILOR', name: 'Jailor', faction: 'TOWN', subFaction: 'PROTECTIVE', unique: true, difficult: false,
    description: 'Guardian of the law with a barely disguised fetish. Puts players in "protective custody" each night, whether they like it or not.',
    tips: 'You are protection and roleblocking at once. You can use this to protect people who are likely to be attacked, or to try and roleblock the mafia. It\'s not harmful to jail a random person in the beginning, you might learn something, you might confirm yourself as jailor.',
    targetScreen: 'Which person should you jail tonight? Choose another living player. You cannot choose yourself.',
    immunitiesText: 'None',
    abilities: [{
      id: 'jail', name: 'Jail', targetType: 'PLAYER', nightAbility: true,
      description: 'Choose another living player to jail. They are roleblocked, and all actions against them fail.',
    }],
  },
  LOOKOUT: {
    id: 'LOOKOUT', name: 'Lookout', faction: 'TOWN', subFaction: 'INFORMATIVE', unique: false, difficult: false,
    description: 'Sharp-eyed, and a bit too nosy for their own good. Can observe players at night and see who visits them.',
    tips: 'Try to be mindful for people that are likely targets, if you can see their killer visiting them, you have very good information. You are not a high priority role for mafia to kill, so it\'s best to be very open with any useful info that you gather.',
    targetScreen: 'Which person should you spy on tonight? Choose another living player.',
    immunitiesText: 'None',
    abilities: [{
      id: 'watch', name: 'Watch', targetType: 'PLAYER', nightAbility: true,
      description: 'Choose another living player. Next morning you learn who, if anyone, visited them.',
    }],
  },
  SHERIFF: {
    id: 'SHERIFF', name: 'Sheriff', faction: 'TOWN', subFaction: 'INFORMATIVE', unique: false, difficult: false,
    description: 'Agent of the law, with a good nose for mafia members. Can learn which town members are involved with the mafia.',
    tips: 'Try to narrow down people, and lay low in the beginning. You can gather some very valuable information, so try to be open with your team and communicate your information. Do keep in mind, if you suspect that a player is involved with the mafia, it is always possible that a Framer made the result unreliable, or maybe a transporter swapped the targets. You\'re never 100% certain.',
    targetScreen: 'Which duo should you interrogate tonight? Choose exactly two living players, yourself excluded.',
    immunitiesText: 'None',
    abilities: [{
      id: 'interrogate', name: 'Interrogate', targetType: 'TWO_PLAYERS_EXCLUDING_SELF', nightAbility: true,
      description: 'Choose exactly two living players. Learn whether at least one of them is mafia or framed.',
    }],
  },
  SPY: {
    id: 'SPY', name: 'Spy', faction: 'TOWN', subFaction: 'INFORMATIVE', unique: false, difficult: true,
    description: 'An infiltrator that has taps on the mafia. They can bug houses to learn what happens to their inhabitants.',
    tips: 'You\'re gonna get a lot of info, but most of it will not be helpful. It\'s your job to look closely to what you get and see if it contradicts any of the stories the other players are telling. Keep in mind that a framer can influence who you think is mafia.',
    targetScreen: 'Which person should you spy on tonight? Choose another living player. You receive copies of their personal alerts and learn who the mafia visited.',
    immunitiesText: 'None',
    abilities: [{
      id: 'bug', name: 'Bug', targetType: 'PLAYER', nightAbility: true,
      description: 'Choose another living player. Next morning you receive copies of their personal alerts and learn which players the mafia visited.',
    }],
  },
  PRIVATE_EYE: {
    id: 'PRIVATE_EYE', name: 'Private Eye', faction: 'TOWN', subFaction: 'INFORMATIVE', unique: false, difficult: true,
    description: 'A private detective with no clientele. Can investigate other players.',
    tips: 'You can easily poke holes in stories that people are spinning. So, pay attention to who you find suspicious. Communicate well with the group, town relies heavily on the informative subfaction to understand what\'s going on in the game. Also good to know, your "investigate" ability will always return two good roles and one evil role.',
    targetScreen: 'What should you do tonight? Investigate or Stalk. Then choose another living player.',
    immunitiesText: 'None',
    abilities: [
      {
        id: 'investigate', name: 'Investigate', targetType: 'PLAYER', nightAbility: true,
        description: 'Choose another living player. Receive three roles: two good roles and one evil role, with the correct role included.',
      },
      {
        id: 'stalk', name: 'Stalk', targetType: 'PLAYER', nightAbility: true,
        description: 'Choose another living player. Learn who they visit tonight.',
      },
    ],
  },
  ESCORT: {
    id: 'ESCORT', name: 'Escort', faction: 'TOWN', subFaction: 'SUPPORT', unique: false, difficult: false, roleblockImmune: true,
    description: 'Distracts hard working town and mafia members alike, as long as they pay upfront.',
    tips: 'Don\'t be afraid of sleeping around. If you distract someone, and the mafia doesn\'t murder that night, that gives you a likely suspect for free.',
    targetScreen: 'Who should I distract tonight? Choose one living player other than yourself. You cannot choose the same player two nights in a row.',
    immunitiesText: 'Always has Roleblock immunity.',
    abilities: [{
      id: 'distract', name: 'Distract', targetType: 'PLAYER', nightAbility: true,
      description: 'Choose one living player. Roleblock them tonight. You cannot choose the same player two nights in a row.',
    }],
  },
  MAYOR: {
    id: 'MAYOR', name: 'Mayor', faction: 'TOWN', subFaction: 'SUPPORT', unique: true, difficult: true, roleblockImmune: true,
    description: 'The official, unelected mayor. But nobody knows it yet.',
    tips: 'Timing is key. If you reveal too soon, you won\'t have much impact. Too late and you might be dead. Try to make sure you can be protected after you reveal, because you will be an important target for the mafia.',
    targetScreen: 'Do you want to reveal yourself as the mayor? Yes / Wait a bit longer.',
    immunitiesText: 'Always has Roleblock immunity.',
    abilities: [{
      id: 'reveal', name: 'Reveal', targetType: 'YES_NO', charges: 1, nightAbility: false,
      description: 'Reveal yourself as Mayor. Your votes count as three, but you can no longer whisper or be whispered to.',
    }],
  },
  TRANSPORTER: {
    id: 'TRANSPORTER', name: 'Transporter', faction: 'TOWN', subFaction: 'SUPPORT', unique: false, difficult: true,
    description: 'Swaps players from their homes, which swaps all effects targeting them.',
    tips: 'Swapping can cause chaos, which usually isn\'t what town wants. You can mitigate this by clarifying if you can tell that people are confused because of a swap. I wouldn\'t be shy of doing random swaps in the early game. Who knows, maybe you get lucky and make the mafia target themselves.',
    targetScreen: 'Who should I swap tonight? Choose exactly two living players. You may include yourself.',
    immunitiesText: 'None',
    abilities: [{
      id: 'transport', name: 'Transport', targetType: 'TWO_PLAYERS', nightAbility: true,
      description: 'Choose two living players. All abilities targeting one are redirected to the other, and vice versa.',
    }],
  },
  RETRIBUTIONIST: {
    id: 'RETRIBUTIONIST', name: 'Retributionist', faction: 'TOWN', subFaction: 'SUPPORT', unique: false, difficult: true,
    description: 'Can make the dead rise. Very temporarily.',
    tips: 'You don\'t have much to do in the early game, but can be a menace in the late game. Try to lay low, you are a good mafia target.',
    targetScreen: 'Who deserves to rise again tonight? Choose a dead player with a night ability.',
    immunitiesText: 'Has attack immunity while no one is dead.',
    abilities: [{
      id: 'revive', name: 'Raise Dead', targetType: 'PLAYER', nightAbility: false,
      description: 'Choose a dead player. The following night that player can use their night ability as if they were alive.',
    }],
  },
  MEDIUM: {
    id: 'MEDIUM', name: 'Medium', faction: 'TOWN', subFaction: 'SUPPORT', unique: false, difficult: false, roleblockImmune: true,
    description: 'Channels the spirits of the dead, giving them a second voice.',
    tips: 'Try to get important info from the realm of the dead, but be careful to not get tricked by a Disguiser.',
    targetScreen: 'Which souls can cast a vote? Choose up to two dead players.',
    immunitiesText: 'Has Roleblock immunity. Has attack immunity while no one is dead.',
    abilities: [{
      id: 'channel', name: 'Channel Souls', targetType: 'DEAD_UP_TO_TWO', nightAbility: false,
      description: 'Choose up to two dead players. They can vote in the upcoming voting phase as if they were alive.',
    }],
  },
  GODFATHER: {
    id: 'GODFATHER', name: 'Godfather', faction: 'MAFIA', subFaction: 'KILLING', unique: true, difficult: true,
    description: 'Leader of the mafia, sends members to kill townspeople without remorse.',
    tips: 'You are the de facto leader of the mafia. Act like it. Hold your team together, try to help your members by giving them suggestions through whispers. Make smart decisions. Sow chaos. Win the game.',
    targetScreen: 'Which member should go? Choose a living mafia member, including yourself. Then choose a living target.',
    immunitiesText: 'Has attack and roleblock immunity while he isn\'t attacking.',
    abilities: [{
      id: 'order', name: 'Order Kill', targetType: 'MAFIA_MEMBER_AND_TARGET', nightAbility: true,
      description: 'Choose a living mafia member (including yourself) and a target. That member attacks the target on top of their regular night ability.',
    }],
  },
  CONSORT: {
    id: 'CONSORT', name: 'Consort', faction: 'MAFIA', subFaction: 'SUPPORT', unique: true, difficult: false, roleblockImmune: true,
    description: 'Distracts hard working town and mafia members alike, as long as they pay upfront.',
    tips: 'Unlike an escort, you can roleblock the same target twice. Don\'t do that if you\'re pretending to be an escort, it might be suspicious.',
    targetScreen: 'Who should I distract tonight? Choose one living player other than yourself.',
    immunitiesText: 'Always has Roleblock immunity.',
    abilities: [{
      id: 'distract', name: 'Distract', targetType: 'PLAYER', nightAbility: true,
      description: 'Choose one living player. Roleblock them tonight.',
    }],
  },
  FRAMER: {
    id: 'FRAMER', name: 'Framer', faction: 'MAFIA', subFaction: 'SUPPORT', unique: true, difficult: false,
    description: 'Can make innocent people look guilty, and vice versa.',
    tips: 'You can make people lose suspicions, or create them. Of course, if there are no Investigative roles, you\'re pretty useless. Try to think for the team then. Be the right hand man of the godfather.',
    targetScreen: 'Who should I frame tonight? Choose one living player. Mafia appear as town, town appear as mafia, and neutrals are unaffected.',
    immunitiesText: 'None',
    abilities: [{
      id: 'frame', name: 'Frame', targetType: 'PLAYER', nightAbility: true,
      description: 'Choose one living player. If they are mafia they appear as town, and vice versa. Neutral roles are unaffected.',
    }],
  },
  HYPNOTIZER: {
    id: 'HYPNOTIZER', name: 'Hypnotizer', faction: 'MAFIA', subFaction: 'SUPPORT', unique: true, difficult: true,
    description: 'An illusionist that can give players fake memories.',
    tips: 'Your job is to create chaos. Make townspeople unsure about which alerts they can trust. Try not to be too obvious, and maybe check for spies first. Good luck!',
    targetScreen: 'Who should I hypnotize tonight? Choose up to two living players other than yourself. Then choose one alert to give them.',
    immunitiesText: 'None',
    abilities: [{
      id: 'hypnotize', name: 'Hypnotize', targetType: 'ALERT_CHOICE', nightAbility: true,
      description: 'Choose up to two living players. They receive the same false alert, which looks like a real alert.',
    }],
  },
  DISGUISER: {
    id: 'DISGUISER', name: 'Disguiser', faction: 'MAFIA', subFaction: 'SUPPORT', unique: true, difficult: false,
    description: 'Disguises themselves to confuse townspeople at their funeral. Bit strange.',
    tips: 'You need to convince people that you really were the innocent role you were disguised as, so try to avoid disguising as a unique role. If you are successful, you can create a lot of confusion with the townspeople.',
    targetScreen: 'Who should I disguise myself as tonight? Choose one living player. You will look like their role when investigated or when you die.',
    immunitiesText: 'Gains the innate immunities of the role they are disguised as.',
    abilities: [{
      id: 'disguise', name: 'Disguise', targetType: 'PLAYER', nightAbility: true,
      description: 'Choose one living player. Disguise yourself as their role until you use this ability again.',
    }],
  },
  POISONER: {
    id: 'POISONER', name: 'Poisoner', faction: 'MAFIA', subFaction: 'KILLING', unique: true, difficult: false,
    description: 'Can poison people, slowly killing them.',
    tips: 'Just kill people and try to not get caught. Have a cover story ready! Try to make the townspeople confused about who is telling the truth.',
    targetScreen: 'Who should I poison tonight? Choose one living player.',
    immunitiesText: 'None',
    abilities: [{
      id: 'poison', name: 'Poison', targetType: 'PLAYER', nightAbility: true,
      description: 'Choose one living player. Poison them. Poison counts as an attack and kills the following night unless cured.',
    }],
  },
  TRAPPER: {
    id: 'TRAPPER', name: 'Trapper', faction: 'MAFIA', subFaction: 'KILLING', unique: true, difficult: true,
    description: 'Places traps to lure innocent townspeople to their death.',
    tips: 'Place your trap where you expect a non-mafia visitor. Move it if the target becomes too obvious. A triggered trap can remove a dangerous town role.',
    targetScreen: 'Where should I place my trap tonight? Choose one living player. The currently trapped player is excluded.',
    immunitiesText: 'None',
    abilities: [{
      id: 'trap', name: 'Place Trap', targetType: 'PLAYER', nightAbility: true,
      description: 'Place or move a trap. The first non-mafia visitor is attacked. The trap is inactive the night it is placed or moved.',
    }],
  },
  JESTER: {
    id: 'JESTER', name: 'Jester', faction: 'NEUTRAL', subFaction: 'NONE', unique: true, difficult: false, attackImmuneFirst: true,
    description: 'Wins by being executed during the day. If this happens, the Jester\'s ghost may attack one person the following night with an unstoppable attack. The target must be someone who voted "Guilty" during the execution.',
    tips: 'Honestly, if you don\'t know how to play this role, you can always just be quiet. Good chance you\'ll be lynched.',
    targetScreen: 'Who should I haunt tonight? Choose a living player who voted Guilty on your execution.',
    immunitiesText: 'Attack Immunity when attacked for the first time.',
    abilities: [{
      id: 'haunt', name: 'Haunt', targetType: 'PLAYER', charges: 1, nightAbility: true,
      description: 'Choose one living player who voted Guilty on your execution. They die tonight, guaranteed.',
    }],
  },
  EXECUTIONER: {
    id: 'EXECUTIONER', name: 'Executioner', faction: 'NEUTRAL', subFaction: 'NONE', unique: true, difficult: true, attackImmuneFirst: true,
    description: 'Wins by having their target, an innocent town faction role chosen at random, executed during the day. If their target dies by another means, they become a Jester.',
    tips: 'Fake an investigating role, find evidence on day 3. Hope target doesn\'t die before then. Ezpz.',
    targetScreen: 'None',
    immunitiesText: 'Attack Immunity when attacked for the first time.',
    abilities: [],
  },
  WITCH: {
    id: 'WITCH', name: 'Witch', faction: 'NEUTRAL', subFaction: 'NONE', unique: true, difficult: true, roleblockImmune: true, attackImmuneFirst: true,
    description: 'Wins like the Mafia, when all Town roles have been eliminated. At night, the Witch can force someone to use their ability on a chosen target. In the morning, the Witch learns the role of the person they controlled.',
    tips: 'Mafia is your friend. Try to form a coalition.',
    targetScreen: 'Choose a spell during the day. Mind Control: choose a living actor. Necromancy: choose a dead player and up to three living targets. Rejuvenation Ritual: no targets.',
    immunitiesText: 'Always has Roleblock immunity. Attack Immunity when attacked for the first time.',
    abilities: [
      {
        id: 'prepare', name: 'Prepare Spell', targetType: 'WITCH_SPELL', nightAbility: false,
        description: 'Choose Mind Control, Necromancy, or Rejuvenation Ritual for tonight.',
      },
      {
        id: 'cast', name: 'Cast Spell', targetType: 'WITCH_SPELL', nightAbility: true,
        description: 'Complete the spell you prepared during the day.',
      },
    ],
  },
};

export const ALL_ROLE_IDS = Object.keys(ROLE_REGISTRY) as RoleId[];

export function getRoleFaction(roleId: RoleId): string {
  return ROLE_REGISTRY[roleId].faction;
}

export function isTownRole(roleId: RoleId): boolean {
  return ROLE_REGISTRY[roleId].faction === 'TOWN';
}

export function isMafiaRole(roleId: RoleId): boolean {
  return ROLE_REGISTRY[roleId].faction === 'MAFIA';
}

export function getFactionColor(faction: string): string {
  switch (faction) {
    case 'TOWN': return '#4caf50';
    case 'MAFIA': return '#f44336';
    case 'NEUTRAL': return '#ff9800';
    default: return '#9e9e9e';
  }
}
