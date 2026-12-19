import type messages from '../../messages/en.json';

export type RuleAlertKey = Exclude<keyof typeof messages.RuleAlerts, 'title' | 'spyTitle'>;

export interface RuleAlert {
  key: RuleAlertKey;
  params?: Record<string, string>;
  spyCopies?: number;
}

export function ruleAlert(key: RuleAlertKey, params?: RuleAlert['params']): RuleAlert {
  return params ? { key, params } : { key };
}

export const ALERTS = {
  roleblocked: ruleAlert('roleblocked'),
  roleblockImmune: ruleAlert('roleblockImmune'),
  escortSuccess: ruleAlert('escortSuccess'),
  escortImmune: ruleAlert('escortImmune'),
  consortImmune: ruleAlert('consortImmune'),
  jailorJailed: ruleAlert('roleblocked'),
  jailorPrisonerAttacked: ruleAlert('jailorPrisonerAttacked'),
  vigilanteSuccess: ruleAlert('vigilanteSuccess'),
  vigilanteFail: ruleAlert('vigilanteFail'),
  vigilanteVictim: ruleAlert('vigilanteVictim'),
  veteranSuccess: ruleAlert('veteranSuccess'),
  veteranFail: ruleAlert('veteranFail'),
  veteranVictim: ruleAlert('veteranVictim'),
  attacked: ruleAlert('attacked'),
  doctorSaved: ruleAlert('doctorSaved'),
  bodyguardSuccess: ruleAlert('vigilanteSuccess'),
  bodyguardFail: ruleAlert('vigilanteFail'),
  bodyguardVictim: ruleAlert('bodyguardVictim'),
  sheriffSuspicious: ruleAlert('sheriffSuspicious'),
  sheriffInnocent: ruleAlert('sheriffInnocent'),
  retributionistChannel: ruleAlert('retributionistChannel'),
  retributionistInterrupted: ruleAlert('retributionistInterrupted'),
  retributionistTargetInterrupted: ruleAlert('retributionistTargetInterrupted'),
  mediumChanneled: ruleAlert('mediumChanneled'),
  godfatherChosen: (player: string) => ruleAlert('godfatherChosen', { player }),
  godfatherSuccess: ruleAlert('godfatherSuccess'),
  godfatherFail: ruleAlert('godfatherFail'),
  godfatherVictim: ruleAlert('godfatherVictim'),
  framerImmune: ruleAlert('consortImmune'),
  disguiserNewDisguise: ruleAlert('disguiserNewDisguise'),
  poisonVictim: ruleAlert('poisonVictim'),
  poisonerSuccess: ruleAlert('vigilanteSuccess'),
  poisonerFail: ruleAlert('vigilanteFail'),
  trapperTriggered: ruleAlert('trapperTriggered'),
  jesterHauntVictim: ruleAlert('jesterHauntVictim'),
  executionerTarget: (player: string) => ruleAlert('executionerTarget', { player }),
  executionerTargetDied: ruleAlert('executionerTargetDied'),
  witchMindControlled: ruleAlert('witchMindControlled'),
  noVisitors: ruleAlert('noVisitors'),
} as const;

export const HYPNOTIZER_ALERTS: RuleAlert[] = [
  ALERTS.roleblocked,
  ALERTS.roleblockImmune,
  ALERTS.escortSuccess,
  ALERTS.escortImmune,
  ALERTS.consortImmune,
  ALERTS.jailorJailed,
  ALERTS.jailorPrisonerAttacked,
  ALERTS.vigilanteSuccess,
  ALERTS.vigilanteFail,
  ALERTS.vigilanteVictim,
  ALERTS.veteranSuccess,
  ALERTS.veteranFail,
  ALERTS.veteranVictim,
  ALERTS.attacked,
  ALERTS.doctorSaved,
  ALERTS.bodyguardSuccess,
  ALERTS.bodyguardFail,
  ALERTS.bodyguardVictim,
  ALERTS.sheriffSuspicious,
  ALERTS.sheriffInnocent,
  ALERTS.retributionistChannel,
  ALERTS.retributionistInterrupted,
  ALERTS.retributionistTargetInterrupted,
  ALERTS.mediumChanneled,
  ALERTS.godfatherSuccess,
  ALERTS.godfatherFail,
  ALERTS.godfatherVictim,
  ALERTS.framerImmune,
  ALERTS.disguiserNewDisguise,
  ALERTS.poisonVictim,
  ALERTS.poisonerSuccess,
  ALERTS.poisonerFail,
  ALERTS.trapperTriggered,
  ALERTS.jesterHauntVictim,
  ALERTS.executionerTargetDied,
  ALERTS.witchMindControlled,
  ALERTS.noVisitors,
];

export function spyCopy(alert: RuleAlert): RuleAlert {
  return { ...alert, spyCopies: (alert.spyCopies ?? 0) + 1 };
}
