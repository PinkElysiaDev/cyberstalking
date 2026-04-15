export interface DestinationConfig {
  type: 'guild' | 'private'
  id: string
}

export interface TargetPairConfig {
  groupIds: string
  userIds: string
}

export interface RegexFilterConfig {
  enabled: boolean
  pattern: string
}

export interface CyberstalkingRule {
  enabled: boolean
  name: string
  targets: TargetPairConfig[]
  regexFilters: RegexFilterConfig[]
  destinations: DestinationConfig[]
  template: string
}

export interface BotRuleConfig {
  platform: string
  botId: string
  enabled: boolean
  rules: CyberstalkingRule[]
}

export interface AntiBanConfig {
  baseDelaySeconds: number
  jitterPercent: number
}

export interface Config {
  antiBan: AntiBanConfig
  debug: boolean
  verboseLogging: boolean
  bots: BotRuleConfig[]
}

export interface TemplateContext {
  content: string
  time: string
  target_user: string
  target_user_id: string
  target_group: string
  target_group_id: string
  bot_id: string
  bot_platform: string
  bot_self_id: string
}
